#define main oldmain
#include "test_merge.c"
#undef main
#include "PadCommon/touch114.h"
int main(void){
 PadInit();
 for(int n=0;n<128;n++){touchSample(0,3200);touchSample(1,3000);}
 assert(touchByte(0)==128);
 for(int n=0;n<8;n++){touchSample(0,3100);touchSample(1,3090);}
 uint8_t data=touchByte(1);
 uint8_t *l=db.layer[0],*g=l+104;
 assert(touchMask(data,l)==3);
 l[42]=116;l[40]=7;l[41]=3;
 assert(touchMask(data,l)==2);
 l[40]=3;l[94]=36;l[95]=160;
 uint8_t pkt[80]={85,78,BATCH_TAG,0,1};
 pkt[9]=data;
 for(int j=32;j<80;j+=6)pkt[j+2]=pkt[j+3]=128;
 packBurst(pkt);PadReceive(pkt);tick++;PadPoll();
 assert(touchDown[0]==3&&kb[2]==4&&mouse[1]==1);
 uint8_t f[48];PadGetFeature(3,f);
 assert(f[10]==data&&(f[6]&128)&&(f[43]&128));
 PadFrame s={.x=128,.y=128,.imuOK=data};uint8_t r[8]={0};
 l[98]=15;db.layer[1][95]=2;
 g[0]=92;g[1]=1;g[14]=4;
 apply(0,&s,r,(const uint8_t*)config);
 assert(fnActive[0]&&r[0]==2&&gyroStats[0][5]);
 g[14]=5;apply(0,&s,r,(const uint8_t*)config);assert(!gyroStats[0][5]);
 touchDown[0]=0;s.imuOK=129;
 apply(0,&s,r,(const uint8_t*)config);assert(!fnActive[0]&&gyroStats[0][5]);
 s.imuOK=1;apply(0,&s,r,(const uint8_t*)config);assert(!gyroStats[0][5]);
 for(int n=0;n<10;n++){touchSample(0,3200);touchSample(1,3000);}
 assert(touchByte(0)==128);
 touchSample(1,4095);assert(touchByte(1)==1);
 puts("PASS touch baseline, both electrodes, compact RF, telemetry, FN, gyro gates, mapping, release, invalid");
}