#define main merge_main
#include "test_merge.c"
#undef main

static PressHistory history;
static int delivered;
static void packet(unsigned seq,unsigned keys,int drop){
 uint8_t p[112]={85,78,BATCH_TAG,0,seq,0,0,seq*32,seq>>3};
 p[24]=1;
 for(int j=0;j<8;j++){
    uint8_t *v=p+32+6*j;
    v[0]=keys;v[1]=keys>>8;v[2]=v[3]=128;
 }
 history=sealRadio(p,history,seq/4,seq/4);
 assert(shortValid(p)&&wantsAck(p)==(!(seq&3)));
 if(!drop)PadReceive(p);
 for(int j=0;j<8;j++){
    tick=10+scanClock/5;ReceiverPoll();
    if(UploadPoint_Busy){
       if(USBHS_EP2_Tx_Buf[2]||USBHS_EP2_Tx_Buf[3])delivered++;
       UploadPoint_Busy=0;GameComplete();
    }
    scanClock++;
 }
}
static void dual(void){
 PressHistory h[2]={{0}};
 uint32_t start=usbCount;
 uint32_t previous[2]={inputCount[0],inputCount[1]};
 for(unsigned n=0;n<80000;n++){
    tick=10+scanClock/5;
    if(!(n%4)){
       unsigned i=(n>>2)&1,b=n>>3;
       uint8_t p[112]={85,78,BATCH_TAG,i,b,0,0,b*32,b>>3};
       p[24]=1;
       for(unsigned j=0;j<8;j++){
          uint8_t *v=p+32+j*6;
          v[0]=(b%50==0);v[2]=b;v[3]=128;v[4]=j;
       }
       h[i]=sealRadio(p,h[i],b/4,b/4);
       assert(wantsAck(p)==((b&3)==i*2));
       PadReceive(p);
    }
    ReceiverPoll();assert(UploadPoint_Busy);
    UploadPoint_Busy=0;GameComplete();scanClock++;
 }
 assert(usbCount-start==80000);
 for(int i=0;i<2;i++){
    assert(!seqLoss[i]&&!discarded[i]&&!queueFull[i]&&!recovered[i]);
    assert(inputCount[i]-previous[i]>=79996);
 }
 puts("PASS dual V1.09 staggered bursts, 80000 USB completions in 10 simulated seconds");
}
int main(void){
 PadInit();opMode=1;db.global[31]=75;db.peer[0][0]=1;
 packet(252,0,0);packet(253,1,1);packet(254,0,0);
 assert(delivered==7&&recovered[0]==1&&seqLoss[0]==1);
 packet(255,1,1);packet(256,0,1);packet(257,0,0);
 assert(delivered==14&&recovered[0]==2&&seqLoss[0]==3&&peakLoss[0]==2);
 packet(258,1,1);packet(259,1,0);packet(260,0,0);
 assert(delivered==22&&recovered[0]==2);
 packet(261,1,1);packet(262,0,1);packet(263,0,1);packet(264,0,0);
 assert(delivered==22&&peakLoss[0]==3);
 uint8_t foreign[96]={85,78,BATCH_TAG,0,40};foreign[24]=2;PadReceive(foreign);
 assert(seqLoss[0]==7&&rxPackets[0]==6);
 RadioError(0);RadioError(1);RadioSignal(0,-58);
 uint8_t diag[48],clear[48]={4,80,1,177};PadGetFeature(10,diag);
 assert(diag[3]==0xa9&&diag[47]==24&&counter(diag+4)==1&&counter(diag+8)==1);
 assert(counter(diag+12)==3&&counter(diag+20)==2&&(int8_t)diag[44]==-58);
 assert(ackSent[0]==3&&ackOK[0]==3);
 PadSetFeature(clear);packet(268,0,0);
 assert(!seqLoss[0]&&!peakLoss[0]&&!recovered[0]&&!crcErrors&&!ackSent[0]);
 for(unsigned n=6;n<=12;n++){
   uint8_t p[112]={85,30+6*n,BATCH_TAG,1,2};
   sealRadio(p,(PressHistory){1,2,0},0,0);
   assert(historyBytes(p)==4);
   assert(n==8?(shortValid(p)&&wantsAck(p)):fullRadio(p));
   p[1]--;assert(!shortValid(p)&&!fullRadio(p));
 }
 assert(!discarded[0]&&!queueFull[0]);
 PadSetFeature(clear);dual();
 puts("PASS V1.09 lost taps, held key, sequence wrap, ACK, filtering, telemetry, reset and frame bounds");
}
