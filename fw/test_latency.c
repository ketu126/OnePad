#define main oldmain
#include "test_merge.c"
#undef main
static void roundtrip(void){
 unsigned compact=0,plain=0;
 for(unsigned k=0;k<128;k++)for(unsigned t=0;t<128;t++){
    uint8_t p[80]={85,78,BATCH_TAG,1,4},original[80],dst[80];
    for(int j=0;j<8;j++){
      uint8_t *v=p+32+6*j;
      if(j)memcpy(v,v-6,6);
      if(j&&k&(1u<<(j-1))){v[0]^=2;v[1]^=16;}
      if(j&&t&(1u<<(j-1)))v[5]++;
      v[2]=k+j;v[3]=t+j;v[4]=j*31;
    }
    memcpy(original,p,80);packBurst(p);
    if(shortValid(p)){
      compact++;expandBurst(dst,p);assert(!memcmp(dst,original,80));
      assert(wantsAck(p)==(p[1]<=66));
      if(!k&&!t)assert(p[1]+2==61);
      p[1]--;assert(!shortValid(p));
    }else{plain++;assert(!memcmp(p,original,80)&&!wantsAck(p));}
 }
 assert(compact&&plain);printf("PASS %u compact and %u fallback packets\n",compact,plain);
}
int main(void){
 roundtrip();
 PadInit();opMode=1;db.global[31]=0x4b;
 uint8_t pkt[32+6*GROUP]={0x55,30+6*GROUP,BATCH_TAG,1},info[48];
 for(unsigned n=0;n<48000;n++){
   scanClock=n;tick=1+n/5;
   if(!(n%GROUP)){
     pkt[4]++;
     for(unsigned j=0;j<GROUP;j++){
       unsigned v=(n+j)&4095;
       pkt[34+6*j]=v>>4;pkt[35+6*j]=128;pkt[36+6*j]=v&15;
     }
     uint8_t tx[96];memcpy(tx,pkt,sizeof pkt);packBurst(tx);assert(shortValid(tx));PadReceive(tx);
   }
   ReceiverPoll();
   int v=n&4095,want=v<2048?(v-2048)*16:(v-2048)*32767/2047;
   assert(UploadPoint_Busy&&R16_U2EP2_T_LEN==20);
   assert((int16_t)(USBHS_EP2_Tx_Buf[10]|USBHS_EP2_Tx_Buf[11]<<8)==want);
   UploadPoint_Busy=0;GameComplete();
 }
 assert(usbCount==48000&&!discarded[1]);
 PadGetFeature(9,info);
 assert(counter(info+8)==8&&counter(info+12)==1&&info[36]==8&&counter(info+36)>>16==6000);
 scanClock+=352;pkt[4]+=3;PadReceive(pkt);
 PadGetFeature(9,info);assert(counter(info+20)==2&&counter(info+8)==359&&info[37]==1);
 scanClock+=1760;pkt[4]++;PadReceive(pkt);PadGetFeature(9,info);
 assert(counter(info+8)==1760);
 uint8_t reset[48]={4,80,1,177};PadSetFeature(reset);PadGetFeature(9,info);
 assert(counter(info+8)==0&&counter(info+12)==0&&counter(info+20)==0);
 assert(recoveryStep(0,1)==0&&recoveryStep(1,1)==0);
 for(int phase=0;phase<GROUP;phase++){
   int p=phase;
   for(int loss=2;loss<=12&&p!=GROUP/2;loss++){
     int a=recoveryStep(0,loss),b=recoveryStep(1,loss);
     assert(GROUP+a>0&&GROUP+b<=TX_LIMIT);
     p=(p+b-a+GROUP)%GROUP;
   }
   assert(p==GROUP/2);
 }
 puts("PASS 1k bursts 48000 ordered real points, gap counters, phase search");
}
