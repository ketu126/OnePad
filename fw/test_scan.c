#include <assert.h>
#include <stdio.h>
#define PAD_HOST_TEST
#define SIDE 0
#include "PadCommon/frame.h"
static unsigned channel,pass,pins=~0u;
static const int order[3]={11,12,2};
static uint16_t sample(void){
    assert(channel==order[pass%3]);
    unsigned n=pass++/3;
    return channel==2?4095:channel==12?0:((n/4+n%4)&4095);
}
#define ADC_ChannelCfg(x) (channel=(x))
#define R16_ADC_DATA sample()
#define RB_ADC_DATA 4095
#define RB_ADC_START 0
#define RB_ADC_EOC_X 0
static unsigned R8_ADC_CONVERT;
#define GPIOA_ReadPort() (~0u)
#define GPIOB_ReadPort() pins
#include "PadCommon/scan.h"
int main(void){
 sampling=1;
 for(int n=0;n<32000;n++){
    pins=n<16000?~0u:~64u;
    CapturePoint();
    assert(acquired==(n+1)/4);
    if((n&3)==3){
       unsigned t=n/4,v=t&4095;
       Point p=samples[t&127];
       assert(p.buttons==(n>=16000)&&p.y==0&&p.analog==255);
       if(v<4093)assert(p.x*16+(p.fine&15)==v+2);
    }
 }
 assert(adcScans==32000&&acquired==8000&&pass==96000);
 pins=~((1u<<20)|(1u<<21));
 for(int j=0;j<4;j++)CapturePoint();
 assert((samples[8000&127].buttons&64)&&(samples[8000&127].extra&4));
 sampling=0;CapturePoint();assert(acquired==8001&&adcScans==32004&&pass==96012);
 puts("PASS: 96000 mock conversions, 32000 GPIO scans, 8000 fresh points, PB6");
 return 0;
}
