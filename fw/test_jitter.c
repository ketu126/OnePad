#define main merge_main
#include "test_merge.c"
#undef main
int main(void){
 uint8_t p[32+6*GROUP]={0x55,30+6*GROUP,BATCH_TAG,1};
 defaults();opMode=1;db.global[31]=75;
 unsigned next=0,b=0;
 // Alternate 8, 5, 11, 8 microframe arrival intervals, no RF loss.
 for(unsigned n=0;n<48000;n++){
   tick=100+n/5;scanClock=n;
   if(n==next){
     p[4]=b++;
     next=b*GROUP-(b%4==2?3:0);
     for(int j=0;j<GROUP;j++){
       unsigned v=((b-1)*GROUP+j)&4095;
       p[34+j*6]=v>>4;p[35+j*6]=128;p[36+j*6]=v&15;
     }
     PadReceive(p);
   }
   ReceiverPoll();
   if(UploadPoint_Busy){
     UploadPoint_Busy=0;GameComplete();
   }
 }
 printf("arrived=%u processed=%u discarded=%u usb=%u\n",arrivals[1],inputCount[1],discarded[1],usbCount);
 return discarded[1]||usbCount!=48000;
}
