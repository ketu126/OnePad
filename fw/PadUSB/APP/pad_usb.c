#ifndef PAD_HOST_TEST
#include "port.h"
#endif
#include "../../PadCommon/frame.h"
#ifndef PAD_HOST_TEST
#include "usb_desc.h"
#else
static uint8_t opMode;
#define padTicks TMOS_GetSystemClock
#endif
#include "include/processing.inc"
#include "include/native.inc"
#include "include/power.inc"
uint8_t HID_Report_Buffer[DEF_USBD_HS_PACK_SIZE] __attribute__((aligned(4)));
volatile uint16_t Data_Pack_Max_Len,Head_Pack_Len,USB_RecLen;
volatile uint8_t UploadPoint_Busy,HID_Set_Report_Flag;
// The foreground owns the inactive page. Only copy to USB DMA when idle.
static uint8_t wire[8][64] __attribute__((aligned(4)));
static volatile uint8_t wirePage,wireLength,wireRate,packetLength[8];
static volatile uint32_t produced,consumed;
static unsigned rateDivisor(unsigned rate){
 return rate>=4&&rate<=9?1u<<(9-rate):0;
}
PAD_RAM static void armGame(void){
 unsigned page=wireRate==9?(consumed+1)&7:wirePage;
 uint8_t len=wireRate==9?packetLength[page]:wireLength;
 if(produced==consumed||!len||UploadPoint_Busy||!USBHS_DevEnumStatus)return;
 if(wireRate==9)consumed++;else consumed=produced;
 UploadPoint_Busy=1;
#ifdef PAD_HOST_TEST
 memcpy(USBHS_EP2_Tx_Buf,wire[page],len);
#else
 // Both buffers are 4-byte aligned, and a partial last word fits the DMA page.
 typedef uint32_t AliasWord __attribute__((may_alias));
 AliasWord *dst=(AliasWord*)USBHS_EP2_Tx_Buf;
 const AliasWord *src=(const AliasWord*)wire[page];
 for(unsigned j=0;j<(len+3u)/4;j++)dst[j]=src[j];
 __asm__ volatile("":::"memory");
#endif
#ifdef PAD_HOST_TEST
 R16_U2EP2_T_LEN=len;
 R8_U2EP2_TX_CTRL=(R8_U2EP2_TX_CTRL&~USBHS_UEP_T_RES_MASK)|USBHS_UEP_T_RES_ACK;
#else
 usbSubmitGame(len);
#endif
}
PAD_RAM void GameComplete(void){
 eventTime(2,scanClock);usbCount++;
 // At bInterval=1 let the host pace the next transfer.
 if(wireRate==9){if(consumed==produced)underRuns++;else armGame();}
}
static void rateTick(void){
 static uint8_t phase;
 unsigned div=rateDivisor(wireRate);
 if(div>1&&!(++phase&(div-1)))armGame();
}
int PadFastScan(void){return USBHS_DevEnumStatus&&wireRate>=4;}
// Publish an entire RF packet with one index write. Never expand all
// points in the radio callback. The foreground owns the current offset.
typedef union {uint32_t words[62];uint8_t bytes[248];PadFrame frame;} Message;
typedef struct {
 Message data[8];
 volatile uint8_t wr,rd;
 uint8_t offset,seq,prev,valid,feedback;
 uint16_t repair[8];
 uint16_t scans,imu;
 uint32_t stamp;
} Queue;
static Queue slots[2];
static uint32_t last[2],lastTick;
static PadFrame state[2];
static uint8_t live[2];
static inline void publish(Queue *q,uint8_t w){
 __asm__ volatile("":::"memory");
 q->wr=w+1;
}
#ifdef PAD_TX
PAD_RAM int WiredReady(void){
 Queue *q=&slots[OP_ROLE-1];
 return q->wr==q->rd && (db.global[29]!=9||produced-consumed<7);
}
PAD_RAM void WiredLost(uint32_t count){discarded[OP_ROLE-1]+=count;}
PAD_RAM void SubmitWired(const PadFrame *frame){
 unsigned i=OP_ROLE-1;
 Queue *q=&slots[i];uint8_t w=q->wr;
 arrivals[i]++;
 if((uint8_t)(w-q->rd)>=8){discarded[i]++;return;}
 q->data[w&7].frame=*frame;
 publish(q,w);
}
#endif
PAD_RAM void PadReceive(const uint8_t *raw){
 unsigned i=raw[3];
 if(i>1)return;
 Queue *q=&slots[i];uint8_t w=q->wr;
 Message *dst=&q->data[w&7];
 int compact=shortValid(raw);
 if(compact||fullRadio(raw)){
    const uint8_t zero[6]={0};
    if(!OP_ROLE&&memcmp(db.peer[i],zero,6)&&memcmp(db.peer[i],raw+24,6)){
       if(!pairing||!(raw[23]&1))return;
       q->valid=0;
    }
    unsigned body=raw[1]-historyBytes(raw),n=compact?8:(body-30)/6;
    unsigned lost=0;
#if !defined(PAD_HOST_TEST) && !defined(PAD_TX)
    extern int8_t gRssi;
    RadioSignal(i,gRssi);
#endif
    uint32_t now=scanClock,age=now-q->stamp;
    uint16_t imu=raw[5]|(raw[6]<<8),scans=raw[7]|(raw[8]<<8);
    if(resetBaseline[i]){resetBaseline[i]=0;q->valid=0;}
    if(q->valid&&now-q->stamp<800){
       if(q->prev==raw[4]&&scans==q->scans)return;
       unsigned delta=(uint8_t)(raw[4]-q->prev);
       // A restart or stale frame must not become 255 missing packets.
       if(delta&&delta<=128&&(!radio109(raw)||delta<=age/4+3)){
          lost=delta-1;
          seqLoss[i]+=lost;
          if(lost>peakLoss[i])peakLoss[i]=lost;
          if(radio109(raw)&&delta<=16){
             unsigned sent=((raw[23]>>1)-(q->feedback>>1))&15;
             unsigned ok=((raw[23]>>5)-(q->feedback>>5))&7;
             if(ok<=sent){ackSent[i]+=sent;ackOK[i]+=ok;}
          }
       }
       uint16_t ds=scans-q->scans,di=imu-q->imu;
       if(ds<=3400)rawScans[i]+=ds;
       if(di<=3400)imuReads[i]+=di;
    }
    if((raw[30]&0xf0)==0xa0){imuDiag[2*i]=raw[22];imuDiag[2*i+1]=raw[30]&15;}
    q->scans=scans;q->imu=imu;q->feedback=raw[23];
    q->valid=1;q->prev=raw[4];q->stamp=now;
    eventTime(i,now);burstSize[i]=n;arrivals[i]+=n;
    if((uint8_t)(w-q->rd)>=8){queueFull[i]+=n;discarded[i]+=n;return;}
    uint16_t repair=0;
    if(historyBytes(raw)&&lost&&lost<=2&&age<80&&!pairing){
       const uint8_t *tail=raw+body+2;
       repair=tail[0]|(tail[1]<<8);
       if(lost==2)repair|=tail[2]|(tail[3]<<8);
    }
    q->repair[w&7]=repair&0x3fff;
    unsigned len=body+2;
    // RX DMA is word-aligned. Leave a byte-safe path for host test vectors.
    if(!((uintptr_t)raw&3)){
       typedef uint32_t RxWord __attribute__((may_alias));
       const RxWord *src=(const RxWord*)raw;
       for(unsigned j=0;j<len/4;j++)dst->words[j]=src[j];
       for(unsigned j=len&~3u;j<len;j++)dst->bytes[j]=raw[j];
    }else memcpy(dst->bytes,raw,len);
    dst->bytes[0]=0x55;dst->bytes[1]=body;
    dst->bytes[2]=compact?SHORT_TAG:BATCH_TAG;dst->bytes[23]&=1;
 }else if(raw[2]==PAD_TAG&&(raw[1]==sizeof(PadFrame)||raw[1]==28||raw[1]==29)){
    arrivals[i]++;
    if((uint8_t)(w-q->rd)>=8){discarded[i]++;return;}
    dst->frame=(PadFrame){0};
    memcpy(&dst->frame,raw+2,raw[1]);if(raw[1]>=29)dst->frame.extra|=64;
 }else return;
 publish(q,w);
}
static inline void advance(Queue *q){
 q->offset=0;
 __asm__ volatile("":::"memory");
 q->rd++;
}
// A sample already in the EP2 DMA buffer is in addition to these slots.
#define USB_PENDING (OP_ROLE?7u:2u)
PAD_RAM static int takePoint(unsigned i){
 Queue *q=&slots[i];
 Message *m=&q->data[q->rd&7];
 __asm__ volatile("":::"memory");
 uint8_t *raw=m->bytes;
 int batch=raw[0]!=PAD_TAG;
 PadFrame *frame=state+i;
 if(!q->offset){
    const uint8_t *uid=batch?raw+24:m->frame.uid;
    uint8_t zero[6]={0};
    if(!OP_ROLE&&pairing&&(batch?raw[23]:m->frame.pair)&&memcmp(uid,zero,6)){
       memcpy(db.peer[i],uid,6);pairing=0;requestSave=saveState=1;
    }
    if(!OP_ROLE&&memcmp(db.peer[i],zero,6)&&memcmp(db.peer[i],uid,6)){
       advance(q);return 0;
    }
    if(!batch){*frame=m->frame;advance(q);return 1;}
    // Expansion happens once, outside the RF interrupt.
    if(raw[2]==SHORT_TAG){
       // The queue owns 248 bytes; compact packets end before byte 80.
       // Keep the header in place and copy only the overlapping payload.
       for(unsigned j=8;j<((unsigned)raw[1]+5)/4;j++)m->words[20+j]=m->words[j];
       expandPoints(raw,raw+80);
    }
    uint16_t mask=q->repair[q->rd&7];
    if(mask&&live[i]&&ticks-last[i]<MS1_TO_SYSTEM_TIME(10)){
       // Never repeat a held key or a press already present in this burst.
       mask&=~(frame->buttons|(frame->trigger?128:0)|((frame->extra&63)<<8));
       for(unsigned j=32;j<raw[1]+2u;j+=6)mask&=~(raw[j]|(raw[j+1]<<8));
       // A bitmap cannot tell a sequence of different taps from a chord.
       // Avoid synthesizing combinations (including layer shortcuts).
       if(mask&&!(mask&(mask-1))&&raw[1]>=42){
          // Preserve a release point and never extend into the next packet.
          unsigned hold=(raw[1]-30)/6-1;
          for(unsigned j=0;j<hold&&j<7;j++){
             raw[32+6*j]|=mask;raw[33+6*j]|=mask>>8;
          }
          recovered[i]++;
       }
    }
    memcpy(frame,raw+2,29);frame->tag=PAD_TAG;frame->imuSeq=raw[31];
 }
 // Only compact stale samples when a replacement packet is waiting.
 // Keep digital edges and analog trigger half-travel transitions.
 unsigned depth=(uint8_t)(q->wr-q->rd);
 if(depth>1 && (depth>2 || (raw[1]-30)/6-q->offset>4)){
    unsigned count=(raw[1]-30)/6;
    // A new burst can precede the old tail by a few USB microframes.
    // Absorb small phase errors; compact sustained backlog, retaining edges.
    // Drop only the excess, not the entire tail, on small overruns.
    unsigned keep=depth==2?4:1;
    while(q->offset+keep<count){
       const uint8_t *v=raw+32+6*q->offset;
       if(v[0]!=v[6]||v[1]!=v[7]||((v[5]^v[11])&128))break;
       q->offset++;discarded[i]++;
    }
 }
 const uint8_t *p=raw+32+6*q->offset;
 Point v={p[0],p[1],p[2],p[3],p[4],p[5]};
 unpackPoint(frame,&v);frame->seq=++q->seq;
 ++q->offset;
 if(6*q->offset+30==raw[1])advance(q);
 return 1;
}
void PadInit(void){
#ifdef PAD_HOST_TEST
    defaults();
#else
    restore();
    for(unsigned i=0;i<8;i++)curvePlan(i);
    delay_ms(2);
    if(pairPressed()||db.global[22]>2)db.global[22]=0;
    pendingMode=db.global[22];opDescriptors(pendingMode);
#endif
#ifndef PAD_HOST_TEST
    usbAttach();
#endif
}
// logical time is 1600 ticks/s. Pace fresh game reports, never queue a backlog.
static int reportDue(uint32_t now,uint8_t rate){
 static uint32_t prev,credit;
 static uint8_t old;
 static const uint16_t hz[]={0,50,100,125};
 uint32_t dt=now-prev;prev=now;
 if(!rate||rate>3){old=0;return 1;}
 if(old!=rate||dt>32){old=rate;credit=0;return 1;}
 credit+=dt*hz[rate];
 if(credit<1600)return 0;
 credit%=1600;return 1;
}
PAD_RAM void PadPoll(void){
    uint32_t now=padTicks();
    static uint8_t dirty;
    uint8_t rate=db.global[29];
    int fast=rate==9&&USBHS_DevEnumStatus;
    int available=slots[0].wr!=slots[0].rd||slots[1].wr!=slots[1].rd;
    // A slow or missing hand must never gate a new point from the other.
    int defer=fast&&produced-consumed>=USB_PENDING;
    int maintenance=now!=lastTick;
    if(!rateDivisor(rate))wireRate=0;
    if(!maintenance&&(!available||defer))return;
    lastTick=now;ticks=now;
#ifndef PAD_HOST_TEST
    if(maintenance){
       if(!OP_ROLE)PairTick(now,live[0]||live[1],0);
       if(requestSave){
          uint32_t t=cycleNow();unsigned key=core_interrupt_disable();flush();core_restore_interrupt(key);recordSave(cycleNow()-t);
       }
       serviceMode(now);
       if(!USBHS_DevEnumStatus){wireLength=0;consumed=produced;}
    }
    if(OP_ROLE&&!USBHS_DevEnumStatus)return;
#endif
    if(defer)return;
    if(!available&&!dirty&&(!live[0]||now-last[0]<MS1_TO_SYSTEM_TIME(100))&&
                           (!live[1]||now-last[1]<MS1_TO_SYSTEM_TIME(100))){
#ifndef PAD_HOST_TEST
        if(maintenance){mouse[2]=mouse[3]=mouse[4]=0;sendAux(0);}
#endif
        return;
    }
    uint32_t started=cycleNow();
    uint8_t page=published^1;
    static uint8_t cfg[32];
    // Host settings change slowly. Sample atomically once per logical tick.
    static uint32_t cfgTick;
    if(cfgTick!=now||!cfg[8]){
        cfgTick=now;
#ifndef PAD_HOST_TEST
    unsigned int savedIRQ=core_interrupt_disable();
#endif
        for(int k=0;k<32;k++)cfg[k]=config[k];
#ifndef PAD_HOST_TEST
    core_restore_interrupt(savedIRQ);
#endif
    }
    memset(kb,0,sizeof kb);kb[0]=5;
    memset(mouse,0,sizeof mouse);mouse[0]=6;
    uint8_t report[8]={0,0,128,128,128,128,0,0};
    for(int i=0;i<2;i++){
#ifdef PAD_TX
        if(i!=OP_ROLE-1){
            axes[2*i]=axes[2*i+1]=2048;axisRef[2*i]=axisRef[2*i+1]=128;
            continue;
        }
#endif
        Queue *q=slots+i;
        if(q->wr!=q->rd&&takePoint(i)){
            inputCount[i]++;last[i]=now;live[i]=1;dirty=1;
        }
        if(live[i]&&now-last[i]>=MS1_TO_SYSTEM_TIME(100)){live[i]=0;dirty=1;}
        axes[2*i]=axes[2*i+1]=2048;axisRef[2*i]=axisRef[2*i+1]=128;
        PadFrame input=state[i];
        touchDown[i]=live[i]&&!cal[i]?touchMask(input.imuOK,db.layer[8*i+2*db.global[i]]):0;
        if(cfg[16*i+14]&2)input.trigger=(input.extra&64)?input.analogTrigger:cfg[16*i+12];
        for(int j=0;j<20;j++) telemetry[page][20*i+j]=live[i]?((uint8_t*)&input)[j]:0;
        adcLive[i*2]=((uint16_t)input.x<<4)|(input.fine&15);
        adcLive[i*2+1]=((uint16_t)input.y<<4)|(input.fine>>4);
        if(touchDown[i]&1)telemetry[page][20*i+3]|=128;
        extraKeys[i]=live[i]?(state[i].extra&127)|((touchDown[i]&2)<<6):0;
        if(!live[i]){if(wheels[i].page||wheels[i].prev||wheels[i].until)wheelCancel(i);cursorStop(i);confirmStep[i]=0;held[i]=fnActive[i]=prevMask[i]=prevShoulder[i]=0;}
        if(!live[i]||cal[i])gyroStats[i][5]=0;
        if(live[i]){
          const uint8_t *p=cfg+16*i;
          // Observe real samples rather than maintenance ticks. A full USB
          // queue can defer processing on the exact tick boundary.
          if(lastActivity!=now&&(touchDown[i]||input.buttons||(input.extra&63)||
             (unsigned)(input.x-p[10]+12)>24||(unsigned)(input.y-p[11]+12)>24||
             (unsigned)(input.trigger-p[12]+12)>24)){
             lastActivity=now;activitySeen=1;
          }
          apply(i,&input,report,p);
        }
    }
    routeMotion(report);
    published=page;
#ifndef PAD_HOST_TEST
    sendAux(1);
#endif
    if(dirty&&USBHS_DevEnumStatus && (rateDivisor(rate)||(!UploadPoint_Busy&&reportDue(now,rate)))){
        HID_Report_Buffer[0]=1;memcpy(HID_Report_Buffer+1,report,8);
        const PadFrame *imu=live[1]&&(state[1].imuOK&1)?state+1:live[0]&&(state[0].imuOK&1)?state:0;
        uint8_t next=rate==9?(produced+1)&7:wirePage^1;
        uint8_t len=encodeHeader(opMode,wire[next],report,imu,now);
        if(opMode!=2)len=encodeAxes(opMode,wire[next],report,axes,axisRef,(db.global[31]>>4)&7);
        dirty=0;
#ifndef PAD_HOST_TEST
        // At 8 kHz only the USB completion ISR consumes the ring.
        unsigned int savedIRQ=core_interrupt_disable();
#endif
        if(wireRate!=rate)consumed=produced;
        packetLength[next]=len;wirePage=next;wireLength=len;wireRate=rate;produced++;
        if(rate==9||!rateDivisor(rate))armGame();
#ifndef PAD_HOST_TEST
        core_restore_interrupt(savedIRQ);
#endif
        recordTime(cycleNow()-started);
    }
}

#ifndef PAD_TX
// Refill available USB slots in a single logical turn after a radio burst.
PAD_RAM void ReceiverPoll(void){
    for(unsigned k=0;k<8;k++){
       PadPoll();
       if(!USBHS_DevEnumStatus||db.global[29]!=9||produced-consumed>=USB_PENDING||
          (slots[0].wr==slots[0].rd&&slots[1].wr==slots[1].rd))break;
    }
}
#endif

#ifndef PAD_HOST_TEST
void usbResetQueues(void){
    UploadPoint_Busy=opAuxBusy=0;
    wireLength=0;
    consumed=produced;
}
#endif
