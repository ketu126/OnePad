#define PAD_HOST_TEST
#include <assert.h>
#include <stdio.h>
#include "PadCommon/frame.h"
static PadFrame pad;
static uint32_t adcScans,acquired,lastSensor,lastProbe,activity;
static int fault,present,available;
static uint8_t powerState,regs[128];
static int wr(int r,int v){regs[r]=v;return 1;}
static int transfer(int r,uint8_t *p,int n){
 memset(p,0,n);
 if(r==0x75)*p=0x47;
 else if(r==0x2d)*p=8;
 else if(r==0x1f)p[7]=101;
 else if(r==0x2e)p[1]=available*16;
 else if(r==0x30){
    assert(n>=16&&n<=192&&n%16==0);
    for(int i=0;i<n;i+=16){p[i]=0x68;p[i+8]=100;available--;}
 }else assert(0);
 return 1;
}
static int deltaAbs(int v){return v<0?-v:v;}
#define DelayUs(x) ((void)0)
static int burstBusy;
static void cancelBurst(void){burstBusy=0;}
static int startBurst(uint8_t *p,int n){assert(!burstBusy);burstBusy=n;return transfer(0x30,p,n);}
static int finishBurst(void){int n=burstBusy;burstBusy=0;return n;}
#include "PadCommon/motion.h"
static uint8_t settingTest=0x99;
uint8_t SensorRate(void){return settingTest;}
int main(void){
 sensor(1600);sensor(1680);
 assert(regs[0x4f]==0x23&&regs[0x50]==0x23&&regs[0x16]==64&&regs[0x5f]==3);
 for(int i=1;i<=8000;i++){
    acquired++;available++;
    if(i%10!=9)sensor(1680+i/5);
 }
 sensor(3280);assert(spiSamples==8000&&available==0&&activity==3280);
 acquired++;sensor(3281);assert(spiSamples==8000);
 uint32_t t=activity+96000;
 powerStep(t-1,0x0201,~0u);assert(!powerState);
 powerStep(t,0x0201,~0u);assert(powerState==1);
 powerStep(t+191999,0x0201,~0u);assert(powerState==1);
 powerStep(t+192000,0x0201,~0u);assert(powerState==2);
 assert(powerStep(t+192001,0x0201,~64u)&&!powerState);
 t=activity+96000;powerStep(t,0xff01,~0u);assert(powerState==1);
 assert(powerStep(t+9600000,0xff01,~64u)&&!powerState);
 powerStep(activity+9600000,0xffff,~0u);assert(!powerState);
 powerStep(activity+96000,0x01ff,~0u);assert(powerState==2);
 settingTest=0xbb;
 sensor(4000);sensor(4110);sensor(4200);
 assert(regs[0x4f]==0x21&&regs[0x50]==0x21);
 for(int j=0;j<8000;j++){
   available+=4;acquired++;adcScans+=4;
   if(j%7)sensor(4200+j/5);
 }
 sensor(5800);
 assert(spiSamples==40000&&available==0);
 puts("PASS: 32000 FIFO samples, delayed DMA, no repeats");
 puts("PASS: 8000 FIFO samples, empty FIFO, motion activity, two timers, disabled stages, PB6");
 fault=1;sensor(5801);assert(imuPath==5&&imuId==0x47);
 adcScans+=4;sensor(5802);assert(pad.imuOK&&spiSamples==40001);
 puts("PASS: DMA fault -> direct SPI recovery");return 0;
}
