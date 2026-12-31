#define PAD_HOST_TEST
#include <assert.h>
#include <stdio.h>
#include "PadCommon/frame.h"
#include "PadUSB/APP/usb_desc.c"
#include "PadUSB/APP/include/native.inc"

static void descriptor(int mode){
 opDescriptors(mode);
 assert(opMode==mode && opDev[0]==18 && opCfg[4]==2);
 assert(opOther[1]==7 && !memcmp(opOther+2,opCfg+2,opCfg[2]-2));
 int i=9,endpoints=0,interfaces=0;
 while(i<opCfg[2]){
   const uint8_t *p=opCfg+i;
   assert(p[0]>=2 && i+p[0]<=opCfg[2]);
   if(p[1]==4){assert(p[2]==interfaces);interfaces++;}
   if(p[1]==5){assert(p[2]==(endpoints==0?130:endpoints==1?1:131));endpoints++;}
   if(p[1]==33 && p[0]==9){
     uint16_t len;const uint8_t *r=opReport(interfaces-1,&len);
     assert(opDev[12]==0x10);assert(len==p[7] && r[len-1]==192);
     int size=0,count=0,id=0,bits[256]={0},features[256]={0};
     for(int j=0;j<len;){
       uint8_t tag=r[j++],n=tag&3;if(n==3)n=4;
       assert(j+n<=len);int v=n?r[j]:0;j+=n;
       if(tag==117)size=v;
       if(tag==149)count=v;
       if(tag==133)id=v;
       if(tag==129)bits[id]+=size*count;
       if(tag==177)features[id]+=size*count;
     }
     if(interfaces==1)assert(bits[1]==(mode==2?504:96));
     else assert(bits[5]==56&&bits[6]==32&&features[2]==376&&features[3]==376&&features[4]==376&&features[7]==376&&features[8]==376&&features[9]==376&&features[10]==376&&features[11]==376);
   }
   i+=p[0];
 }
 assert(endpoints==3&&interfaces==2&&i==opCfg[2]);
 if(mode==1)assert(!memcmp(opCompat+18,"XUSB10",6)&&opCfg[14]==255&&opCfg[15]==93);
}
static int encodePad(int mode,uint8_t *d,uint8_t *r,PadFrame *imu,unsigned now){
 uint16_t fine[4]={0};uint8_t ref[4]={0};
 int len=encodeHeader(mode,d,r,imu,now);
 return mode==2?len:encodeAxes(mode,d,r,fine,ref,0);
}
int main(void){
 uint8_t d[64],r[]={0,0,128,128,128,128,0,0};
 for(int i=0;i<3;i++)descriptor(i);
 assert(encodePad(0,d,r,0,0)==13&&d[0]==1&&d[1]==0&&d[2]==0&&d[3]==0&&d[4]==8);
 assert(encodePad(1,d,r,0,0)==20&&d[1]==20&&!d[2]&&!d[6]);
 assert(encodePad(2,d,r,0,0)==64&&d[0]==1&&d[5]==8);
 r[0]=0xd2;r[1]=0xc2;r[2]=255;r[3]=0;r[6]=255;
 assert(encodePad(1,d,r,0,0)==20&&d[2]==0x39&&d[3]==0x14&&d[4]==255&&d[7]==127&&d[9]==127);
 PadFrame f={0};f.imu[0]=16;f.imu[6]=1;f.imu[7]=72;
 assert(encodePad(2,d,r,&f,1)==64&&d[5]==33&&d[6]==52&&(d[7]&3)==3&&d[8]==255&&d[13]==160&&d[20]==32);
 puts("PASS: descriptors, WebHID, XUSB, DS4, IMU and HID");
 return 0;
}
