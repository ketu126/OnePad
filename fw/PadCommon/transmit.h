#include "port.h"
#include "radio.h"
#include "../PadCommon/frame.h"
#include "imu.h"
static int deltaAbs(int v){return v<0?-v:v;}
static PadFrame pad={.tag=PAD_TAG,.side=SIDE,.x=128,.y=128};
static uint32_t lastProbe,lastSensor;
static int present;
int WiredReady(void);
void WiredLost(uint32_t);
void SubmitWired(const PadFrame *frame);
void PadInit(void);
void PadPoll(void);
int PadFastScan(void);

void PairTick(uint32_t now,int active,int dark);
uint8_t PairFlag(void);
static uint8_t powerState;
static uint32_t activity,connectedSince;
void handInit(void){
    boardUid(pad.uid);
    activity=padTicks();
    spiInit();
    lastProbe=activity-MS1_TO_SYSTEM_TIME(900);
}
static uint32_t localRead,radioRead;
static PressHistory presses;
#include "scan.h"
#include "motion.h"
PAD_RAM void handPoll(void){
    uint32_t now=padTicks();
    if(sampling)touchPoll();
    static uint32_t previousActivity;
    if(activityScan!=previousActivity){previousActivity=activityScan;activity=now;powerState=0;}
    static int16_t lastX,lastY,lastT;
    // Send a ready burst before doing SPI work. Never defer an active DMA.
    int radioDue=!txBusy && acquired-radioRead>=(unsigned)((GROUP)+adjust);
    if(!powerState&&!USBHS_DevEnumStatus&&(!radioDue||burstBusy))sensor(now);
    uint16_t times=PowerSettings();
    if(powerStep(now,times,boardWakePins())){localRead=radioRead=acquired;presses=(PressHistory){0};}
    if(powerState){
       if(sampling){sampling=0;boardSensors(0);touchReady=0;touchSample(0,0);touchSample(1,0);}
       if(present){cancelBurst();wr(0x16,0);wr(0x4e,0);present=pad.imuOK=0;}
       connectedSince=now;PairTick(now,0,1);PadPoll();
       if(!USBHS_DevEnumStatus&&!txBusy)boardIdle();
       return;
    }
    if(!sampling){boardSensors(1);sampling=1;now=padTicks();activity=now;}
    uint32_t head=acquired;
    static uint8_t radioSeq;
    int wired=USBHS_DevEnumStatus;
    if(wired&&head-localRead>32){
       WiredLost(head-localRead-16);localRead=head-16;
    }else if(!wired&&head-localRead>96)localRead=head-1;

    unsigned budget=wired?8:1;
    int serviced=0;
    while(localRead!=head&&budget--){
       if(wired&&!WiredReady())break;
       Point v=samples[localRead&127];localRead++;
       if(deltaAbs(v.x-lastX)>12||deltaAbs(v.y-lastY)>12||deltaAbs(v.analog-lastT)>12){
          activity=now;lastX=v.x;lastY=v.y;lastT=v.analog;
       }
       if(wired){
           unpackPoint(&pad,&v);pad.seq=localRead;
           pad.imuOK=touchByte(pad.imuOK);SubmitWired(&pad);pad.imuOK&=1;PadPoll();serviced=1;
       }
    }
    static uint32_t lastTxPoint,lastPair;
    if(!serviced&&(wired||now!=lastPair))PadPoll();
    if(wired)sensor(now);
    if(now!=lastPair){lastPair=now;PairTick(now,now-connectedSince>3200,0);pad.pair=PairFlag();}
    int base=GROUP;
    // Sample phase feedback only after the ACK callback has released TX.
    int count=base;
    if(USBHS_DevEnumStatus){radioRead=head;presses=(PressHistory){0};return;}
    // Use the current producer position after IMU and maintenance work.
    else head=acquired;
    if(head-radioRead>96){radioRead=head-base;presses=(PressHistory){0};}
    // Two nominal packet periods without a completion. Never overwrite
    // an outstanding DMA buffer unless the radio has acknowledged stop.
    if(txBusy && head-lastTxPoint>=16){
       if(radioAbort())txBusy=0;
       else lastTxPoint=head;
    }
    if(txBusy)return;
    count+=adjust;
    if(head-radioRead>=(unsigned)count){
       // Absorb a late poll in this packet without changing the next slot for
       // ordinary one-point jitter. Never build an unbounded TX backlog.
       uint32_t begin=radioRead;
       uint8_t edges[TX_LIMIT];unsigned edgeCount=0;
       unsigned pending=head-radioRead;
       if(pending>(unsigned)count+2){
          count=pending>TX_LIMIT?TX_LIMIT:pending;
          if(pending>TX_LIMIT)radioRead=selectTail(samples,begin,head,edges,&edgeCount);
       }
       lastTxPoint=head;adjust=0;
       TxBuf[0]=0x55;TxBuf[1]=30+6*count;memcpy(TxBuf+2,&pad,29);
       TxBuf[9]=touchByte(pad.imuOK);TxBuf[2]=BATCH_TAG;TxBuf[4]=++radioSeq;TxBuf[31]=pad.imuSeq;TxBuf[5]=spiSamples;TxBuf[6]=spiSamples>>8;
       uint32_t scans=adcScans;TxBuf[7]=scans;TxBuf[8]=scans>>8;TxBuf[22]=imuId;TxBuf[30]=0xa0|imuPath;
       for(int j=0;j<count;j++){
          Point v=samples[(unsigned)j<edgeCount?edges[j]:((radioRead++)&127)];
          uint8_t *p=TxBuf+32+6*j; p[0]=v.buttons;p[1]=v.extra;p[2]=v.x;p[3]=v.y;p[4]=v.fine;p[5]=v.analog;
       }
       PressHistory next=sealRadio(TxBuf,presses,ackAttempts,ackReplies);
       txBusy=1;
       if(!rf_tx_start(TxBuf)){txBusy=0;radioRead=begin;radioSeq--;adjust=count>base+2?0:count-base;}
       else presses=next;
    }
    
}
