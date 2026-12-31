#include <stdio.h>
#include <assert.h>
#include <stdint.h>
#define PAD_HOST_TEST
#define DEF_USBD_HS_PACK_SIZE 64
#define USBHS_Device_Init(x) ((void)0)
#define PFIC_EnableIRQ(x) ((void)0)
#define PRINT printf
#define MS1_TO_SYSTEM_TIME(x) ((x)*1000/625)
#define USBHS_UEP_T_RES_MASK 3
#define USBHS_UEP_T_RES_ACK 0
static uint32_t tick;
static uint32_t TMOS_GetSystemClock(void){return tick;}
static uint8_t USBHS_DevEnumStatus=1,USBHS_EP2_Tx_Buf[64],R8_U2EP2_TX_CTRL;
static uint16_t R16_U2EP2_T_LEN;
#include "PadUSB/APP/pad_usb.c"
static void check(int t,const uint8_t *expected){
    tick=t; UploadPoint_Busy=0; PadPoll();
    assert(USBHS_EP2_Tx_Buf[0]==1 && !memcmp(HID_Report_Buffer+1,expected,8));
}
static uint32_t counter(const uint8_t *p){
 uint32_t v;memcpy(&v,p,4);return v;
}
static void latencyTest(void){
 for(unsigned side=0;side<2;side++)for(int pos=0;pos<GROUP;pos++){
    int phase=pos;
    for(int k=0;k<GROUP;k++)phase=(phase+GROUP+phaseStep(side,phase))%GROUP;
    assert(phaseStep(side,phase)==0);
 }
 Point ring[128]={0};uint8_t edges[TX_LIMIT];unsigned used;
 ring[127].buttons=1;
 unsigned next=selectTail(ring,120,160,edges,&used);
 assert(used==2&&edges[0]==126&&edges[1]==127&&next==160-TX_LIMIT+2);
 memset(slots,0,sizeof slots);defaults();
 uint8_t pkt[32+6*12]={0x55,30+6*12,BATCH_TAG};
 pkt[32+6*3]=1; // single-point tap buried in an old packet
 PadReceive(pkt);pkt[4]++;pkt[32+6*3]=0;pkt[34]=212;PadReceive(pkt);
 assert(takePoint(0)&&!state[0].buttons);
 assert(takePoint(0)&&state[0].buttons==1);
 assert(takePoint(0)&&!state[0].buttons);
 // With two queued packets V1.09 retains four tail points, including release.
 for(int j=0;j<3;j++)assert(takePoint(0)&&!state[0].buttons&&state[0].x==0);
 assert(takePoint(0)&&state[0].x==212);
 assert(discarded[0]>=GROUP-4);
 puts("PASS: TX wrap, slot convergence, queued tap and release, four retained tail samples before fresh axis");
}
static void staggered(void){
 uint8_t pkt[32+6*GROUP]={0x55,30+6*GROUP,BATCH_TAG},diag[48];
 memset(slots,0,sizeof slots);memset(live,0,sizeof live);
 defaults();opMode=1;db.global[31]=0x4b;
 UploadPoint_Busy=0;produced=consumed=0;usbCount=0;
 for(int i=0;i<2;i++)arrivals[i]=rawScans[i]=imuReads[i]=discarded[i]=inputCount[i]=0;
 for(unsigned n=0;n<48000;n++){
    scanClock=n;tick=10000+n/5;
    if(n%(GROUP/2)==0){
       unsigned i=n/(GROUP/2)%2,b=n/GROUP;
       if(!i||n<24000||b%4){
          pkt[3]=i;pkt[4]=b;
          unsigned scans=n*4+65500;
          pkt[5]=pkt[7]=scans;pkt[6]=pkt[8]=scans>>8;
          for(int j=0;j<GROUP;j++){
            unsigned v=(n+j)&4095;
            pkt[32+6*j+2]=v>>4;pkt[32+6*j+3]=128;pkt[32+6*j+4]=v&15;
          }
          uint8_t air[32+6*GROUP];
          memcpy(air,pkt,sizeof air);packBurst(air);
          assert(shortValid(air));PadReceive(air);PadReceive(air);
       }
    }
    ReceiverPoll();
    assert(UploadPoint_Busy&&R16_U2EP2_T_LEN==20);
    assert(!USBHS_EP2_Tx_Buf[0]&&USBHS_EP2_Tx_Buf[1]==20);
    UploadPoint_Busy=0;GameComplete();
    if(n==23999){
       assert(usbCount==24000&&inputCount[0]==24000&&inputCount[1]>=23988);
       puts("PASS: staggered XInput, 24000 USB completions / 3s, both sides active");
    }
 }
 PadGetFeature(8,diag);
 assert(diag[0]==8&&diag[47]==24);
 assert(counter(diag+24)==48000&&counter(diag+28)==42000);
 assert(rxPackets[0]>=6000&&rxPackets[1]>=5250);
 assert(counter(diag+8)==4*(48000-GROUP)&&counter(diag+12)==4*(48000-GROUP)&&counter(diag+16)==4*(48000-GROUP));
 // The last right batch arrived 6 samples later. Its tail is still pending.
 assert(inputCount[0]==48000&&inputCount[1]==42000-GROUP/2);
 assert(usbCount==48000&&!discarded[0]&&!discarded[1]);
 unsigned tail=GROUP/2+produced-consumed+UploadPoint_Busy;
 for(unsigned j=0;j<tail;j++){
   ReceiverPoll();assert(UploadPoint_Busy);
   UploadPoint_Busy=0;GameComplete();
 }
 ReceiverPoll();assert(!UploadPoint_Busy&&inputCount[1]==42000);
 puts("PASS: 25% right batch loss for 3s, left unaffected, RF/SPI counters wrap");
 for(int j=0;j<100;j++){
    if(j%GROUP==0){pkt[3]=0;pkt[4]++;PadReceive(pkt);}
    if(j%GROUP==GROUP/2){pkt[3]=1;pkt[4]++;PadReceive(pkt);}
    ReceiverPoll();
 }
 assert(produced-consumed<=USB_PENDING);UploadPoint_Busy=0;GameComplete();ReceiverPoll();assert(discarded[0]>0);
 puts("PASS: stalled host bounded backlog and drops accounted");
}
int main(void){
    uint8_t neutral[]={0,0,128,128,128,128,0,0};
    uint8_t both[]={3,4,12,34,56,78,90,91};
    uint8_t right[]={0,4,128,128,56,78,0,91};
    uint8_t a[30]={0x55,28,0xA2,0,1,3,12,34,90};
    uint8_t b[30]={0x55,28,0xA2,1,1,4,56,78,91};
    PadInit();assert(db.global[29]==9&&db.global[31]==11&&db.layer[8][125]==11);db.global[29]=0;tick=1;PadPoll();assert(!UploadPoint_Busy);
    PadReceive(a); PadReceive(b); check(2,both);
    a[5]=6; a[1]=19; PadReceive(a);
    a[1]=28; a[2]=0; PadReceive(a);
    a[2]=0xA2; a[3]=2; PadReceive(a);
    check(3,both);
    PadReceive(b);check(120,both);
    check(161,both);check(162,right);check(280,neutral);
    a[3]=0; a[5]=3; PadReceive(a);PadReceive(b);check(281,both);
    uint8_t feature[48];
    PadGetFeature(2,feature);
    assert(feature[46]==OP_ROLE && feature[47]==24);
    feature[3]=8; PadSetFeature(feature);
    PadGetFeature(2,feature); assert(feature[3]==8);
    uint8_t mapped[]={130,4,12,34,56,78,90,91};
    PadReceive(a);check(282,mapped);
    PadGetFeature(3,feature);
    assert(feature[3]==0xa2 && feature[23]==0xa2 && feature[24]==1);
    uint8_t r[8]={0};
    PadFrame f={.buttons=1,.x=128,.y=128};
    uint8_t *m=db.layer[0];
    m[0]=2;m[1]=36;m[2]=160;m[3]=10;
    prevMask[0]=0;ticks=400;
    apply(0,&f,r,(const uint8_t*)config);
    assert(r[0]==2&&kb[2]==4&&mouse[1]==1);
    ticks=480;r[0]=0;apply(0,&f,r,(const uint8_t*)config);assert(!r[0]);
    m[98]=2;db.layer[1][0]=7;f.buttons=3;
    apply(0,&f,r,(const uint8_t*)config);assert(r[0]==64);
    m[99]=1;f.buttons=1;apply(0,&f,r,(const uint8_t*)config);assert(!fnActive[0]);
    m[96]=2;m[60]=3;m[88]=1;f.buttons=0;f.x=255;f.y=0;r[0]=0;
    apply(0,&f,r,(const uint8_t*)config);assert(r[0]==5);
    cal[0]=5;f.imuOK=1;f.buttons=32;f.imu[7]=40;
    for(int n=0;n<129;n++){f.imuSeq=f.seq=n;calibrate(0,&f,db.global+2);}
    assert(!cal[0]&&db.global[7]==40);
    cal[0]=1;prevShoulder[0]=0;f.x=f.y=128;f.buttons=32;
    calibrate(0,&f,db.global+2);f.buttons=0;calibrate(0,&f,db.global+2);
    uint8_t xx[]={230,128,25,128},yy[]={128,230,128,25};
    for(int k=0;k<=12;k++){f.x=xx[k%4];f.y=yy[k%4];calibrate(0,&f,db.global+2);}
    assert(cal[0]==4);f.x=f.y=128;f.buttons=32;calibrate(0,&f,db.global+2);
    assert(cal[0]==0&&db.global[2]==25&&db.global[5]==230);
    uint8_t cmd[48]={4,80,1,4,1,0,1};
    uint8_t *c=db.global+12;
    f.x=f.y=128;f.buttons=0;
    PadSetFeature(cmd);cmd[3]=7;cmd[6]=4;PadSetFeature(cmd);
    calibrate(1,&f,c);assert(cal[1]==1&&!confirmStep[0]);
    cmd[6]=1;PadSetFeature(cmd);calibrate(1,&f,c);calibrate(1,&f,c);assert(cal[1]==3);
    for(int k=0;k<=12;k++){f.x=xx[k%4];f.y=yy[k%4];calibrate(1,&f,c);}
    assert(progressCal[1]==3&&cal[1]==4);
    cmd[6]=4;PadSetFeature(cmd);calibrate(1,&f,c);assert(cal[1]==4);
    f.x=f.y=128;PadSetFeature(cmd);calibrate(1,&f,c);assert(!cal[1]&&c[0]==25);
    cmd[3]=5;PadSetFeature(cmd);cmd[3]=7;cmd[6]=5;PadSetFeature(cmd);
    for(int n=0;n<129;n++){f.imuSeq=f.seq=n;calibrate(1,&f,c);}
    assert(!cal[1]&&c[5]==40&&progressCal[1]==128);
    puts("PASS: WebHID calibration without shoulder, stale and off-center rejection");
    uint8_t analog[31]={0x55,29,0xA2,0,1,0,128,128,0};
    defaults();db.global[29]=0;config[14]=2;config[12]=220;config[13]=20;analog[30]=120;
    PadReceive(analog);tick=500;UploadPoint_Busy=0;PadPoll();
    assert(USBHS_EP2_Tx_Buf[11]==127);
    analog[30]=20;PadReceive(analog);tick++;UploadPoint_Busy=0;PadPoll();
    assert(USBHS_EP2_Tx_Buf[11]==255);
    puts("PASS: analog trigger");
    uint8_t preset[]={92,1,10,30,10,50,5,20,0,0,100,2,0};
    memcpy(db.layer[0]+104,preset,sizeof preset);
    PadFrame motion={.imuOK=1};int u=128,v=128;
    motion.imu[11]=13;gyroMap(0,&motion,db.global+2,(const uint8_t*)config,&u,&v);assert(u==128);
    motion.imu[10]=3;motion.imu[11]=216;
    gyroMap(0,&motion,db.global+2,(const uint8_t*)config,&u,&v);
    assert(gyroStats[0][2]==20&&u==158&&v==128);
    db.layer[0][115]=5;gyroMap(0,&motion,db.global+2,(const uint8_t*)config,&u,&v);assert(u==128);
    uint8_t *g=db.layer[0]+104;g[11]=2;g[13]=2;g[14]=1;
    motion.x=motion.y=128;motion.trigger=220;memcpy(r,neutral,8);
    apply(0,&motion,r,(const uint8_t*)config);routeMotion(r);assert(r[4]==128);
    motion.trigger=20;apply(0,&motion,r,(const uint8_t*)config);routeMotion(r);
    assert(r[2]==128&&r[4]==158);
    g[13]=3;g[15]=12;ticks+=10;mouse[2]=0;routeMotion(r);assert(mouse[2]==1);
    g[13]=4;g[16]=20;g[20]=36;memset(kb,0,sizeof kb);routeMotion(r);assert(kb[2]==4);
    puts("PASS: gyro gate, opposite stick, mouse and keys");
    puts("PASS: gyro cutoff, interpolation, axis inversion");
    puts("PASS: 3 full turns and center");
    puts("PASS: triple, turbo, FN, diagonal and ring, gyro");
    puts("PASS: neutral, merge, invalid frames, timeout boundary, independent release, reconnect");
    for(int i=1;i<=3;i++){
      int count=0;reportDue(0,i);
      for(int t=1;t<=1600;t++)count+=reportDue(t,i);
      assert(count==(i==1?50:i==2?100:125));
    }
    for(int rate=4;rate<=9;rate++){
       wireRate=rate;UploadPoint_Busy=0;usbCount=0;
       consumed=produced;
       for(int n=0;n<8000;n++){
          produced++;packetLength[produced&7]=wireLength;if(rate==9)armGame();rateTick();
          if(UploadPoint_Busy){UploadPoint_Busy=0;GameComplete();}
       }
       assert(usbCount==(250u<<(rate-4)));
    }
    db.global[29]=3;tick++;PadPoll();UploadPoint_Busy=0;GameComplete();
    assert(!UploadPoint_Busy&&wireRate==0);
    memset(slots,0,sizeof slots);memset(live,0,sizeof live);defaults();
    db.global[29]=9;db.global[31]=64;
    uint8_t burst[32+6*GROUP]={0x55,30+6*GROUP,BATCH_TAG};
    uint32_t l=inputCount[0],rr=inputCount[1];usbCount=0;
    memset((void*)config,0,32);
    for(int j=0;j<2;j++){config[16*j+8]=100;config[16*j+10]=config[16*j+11]=128;config[16*j+13]=255;}
    for(int n=0;n<24000;n++){
       scanClock=n;tick=900+n/5;
       if(!(n%GROUP)){
         burst[4]=n/GROUP;
         for(int k=0;k<GROUP;k++){
            int v=(n+k)%4096;
            burst[32+6*k+2]=v>>4;burst[32+6*k+3]=128;burst[32+6*k+4]=v&15;
         }
         for(int j=0;j<2;j++){burst[3]=j;PadReceive(burst);PadReceive(burst);}
       }
       PadPoll();assert(UploadPoint_Busy&&R16_U2EP2_T_LEN==13);
       assert((USBHS_EP2_Tx_Buf[3]+256*USBHS_EP2_Tx_Buf[4])==n%4096);
       UploadPoint_Busy=0;GameComplete();assert(!UploadPoint_Busy);
    }
    assert(usbCount==24000&&inputCount[0]-l==24000&&inputCount[1]-rr==24000);
    for(int n=0;n<20;n++){tick++;PadPoll();assert(!UploadPoint_Busy);}
    // Delay completions by several microframes and verify ordering on drain.
    burst[4]++;burst[5]=24;
    for(int j=0;j<2;j++){burst[3]=j;PadReceive(burst);}
    for(int k=0;k<8;k++)PadPoll();
    assert(produced-consumed==USB_PENDING);
    for(int k=0;k<=USB_PENDING;k++){
       assert(UploadPoint_Busy);
       assert(USBHS_EP2_Tx_Buf[3]+256*USBHS_EP2_Tx_Buf[4]==(24000-GROUP+k)%4096);
       UploadPoint_Busy=0;GameComplete();
    }
    assert(!UploadPoint_Busy);
    puts("PASS: 3 in-flight game reports, ordered drain");
    for(int bits=0;bits<=4;bits++){
       int count=0,previous=-1;
       for(int v=0;v<4096;v++){
         uint16_t ab[4]={v};uint8_t zero[4]={128},buf[20]={0};
         zero[0]=neutral[2]=v>>4;encodeAxes(0,buf,neutral,ab,zero,bits);int result=buf[3]+256*buf[4];
         if(result!=previous)count++;previous=result;
       }
       assert(count==(256<<bits));
    }
    puts("PASS: dual RF queue, 24000 unique reports, no forced repeats, 8-12 bit resolution");
    puts("PASS: 250 to 8000 USB transfers/s with simulated host");
    latencyTest();staggered();
    defaults();uint8_t *shape=db.layer[0];shape[101]=11;shape[102]=10;shape[103]=50;
    uint8_t params[16]={[8]=100,[10]=128,[11]=128};
    PadFrame vec={.x=136,.y=128};
    radial(0,&vec,params,db.global+2,shape);assert(axes[0]==2048);
    vec.x=245;radial(0,&vec,params,db.global+2,shape);assert(axes[0]==4095);
    vec.x=vec.y=255;radial(0,&vec,params,db.global+2,shape);assert(axes[0]>3490&&axes[0]<3505);
    shape[103]=178;radial(0,&vec,params,db.global+2,shape);assert(axes[0]==4080 && axes[1]==4080);
    shape[101]=1;shape[102]=0;
    for(int x=0;x<4096;x+=17){
       for(int y=0;y<4096;y+=31){
          vec.x=x>>4;vec.y=y>>4;vec.fine=(x&15)|((y&15)<<4);
          radial(0,&vec,params,db.global+2,shape);
          assert(axes[0]==x&&axes[1]==y);
       }
    }
    underRuns=0xabcdu;imuDiag[1]=1;imuDiag[3]=5;
    uint8_t info[48];PadGetFeature(8,info);
    assert(info[41]==0xd1 && info[43]==0xc5 && info[44]==0x99 && info[45]==0xab);
    puts("PASS radial dead zones, circle and native travel");return 0;
}






