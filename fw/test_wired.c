#define PAD_TX
#define ReceiverPoll PadPoll
#define OP_ROLE 2
#define main oldmain
#include "test_merge.c"
#undef main
volatile uint32_t adcScans;
uint32_t spiSamples;
uint8_t imuId,imuPath;
int main(void){
 PadInit();db.global[31]=75;opMode=1;
 PadFrame f={.tag=PAD_TAG,.side=1,.y=128};
 for(int n=0;n<8000;n++){
   tick=1+n/5;
   if(n%5==0)for(int j=0;j<5;j++){
     int v=(n+j)&4095;f.x=v>>4;f.fine=v&15;
     assert(WiredReady());SubmitWired(&f);PadPoll();
   }
   assert(UploadPoint_Busy&&R16_U2EP2_T_LEN==20);
   int v=n&4095,expected=v<2048?(v-2048)*16:(v-2048)*32767/2047;
   assert((int16_t)(USBHS_EP2_Tx_Buf[10]|USBHS_EP2_Tx_Buf[11]<<8)==expected);
   UploadPoint_Busy=0;GameComplete();
 }
 assert(!UploadPoint_Busy&&usbCount==8000&&!discarded[1]);puts("PASS wired XInput");
 return 0;
}

