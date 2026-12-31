#pragma once
static uint8_t previous;
volatile uint32_t adcScans;
#ifdef PAD_HOST_TEST
static inline __attribute__((always_inline)) uint16_t adcResult(void){
    while(R8_ADC_CONVERT & (RB_ADC_START|RB_ADC_EOC_X)){}
    return R16_ADC_DATA & RB_ADC_DATA;
}
#endif
static inline uint8_t scanExtra(uint32_t a,uint32_t b){
    static uint8_t prevExtra,debounced;

    uint8_t menu=(b>>7)&1,system=(b>>19)&1;
    uint8_t extra=(SIDE?(menu|(system<<1)):(system|(menu<<1)))|
              ((b>>19)&4)|((a>>2)&16)|((a&1)<<5);
    uint8_t stable=~(prevExtra^extra);
    debounced=(debounced&~stable)|(extra&stable);
    prevExtra=extra;return debounced;

}
#include "touch114.h"
static volatile Point samples[128];
static volatile uint32_t acquired;
static volatile uint8_t sampling;

static volatile uint32_t activityScan;
PAD_RAM
void CapturePoint(void){
 // Start conversions in parallel with digital input work. Four scans make
 // one non-overlapping 125 us measurement, with rounding in the 12-bit domain.
 static uint16_t sx,sy,st;
 static uint8_t phase,stable;
 if(!sampling){sx=sy=st=phase=0;return;}
#ifdef PAD_HOST_TEST
 ADC_ChannelCfg(11);R8_ADC_CONVERT|=RB_ADC_START;
 uint32_t a=~GPIOA_ReadPort(),b=~GPIOB_ReadPort();
#else
 uint32_t a,b;
 boardKeys(&a,&b);
 uint16_t mv[3];
 boardAxes(mv);
 sx+=mv[0];sy+=mv[1];st+=mv[2];
#endif
 uint8_t keys=((b>>6)&1)|((b&31)<<1)|((b>>14)&64)|((b&32)<<2);
#ifdef PAD_HOST_TEST
 sx+=adcResult();ADC_ChannelCfg(12);R8_ADC_CONVERT|=RB_ADC_START;
#endif
 stable=(keys&~(keys^previous))|(stable&(keys^previous));previous=keys;
 uint8_t extra=scanExtra(a,b);
#ifdef PAD_HOST_TEST
 sy+=adcResult();ADC_ChannelCfg(2);R8_ADC_CONVERT|=RB_ADC_START;
#endif
 if(keys||extra||(b&(1<<18)))activityScan=acquired+1;
#ifdef PAD_HOST_TEST
 st+=adcResult();ADC_ChannelCfg(11);
#endif
#ifndef PAD_HOST_TEST
 if((adcScans&31)==0 && (touchLevel[0]>=2||touchLevel[1]>=2))activityScan=acquired+1;
#endif
 adcScans++;
 if(++phase<SCANS_PER_POINT)return;
 uint16_t x=(sx+2)>>2,y=(sy+2)>>2;
 Point v={stable,extra,x>>4,y>>4,(x&15)|((y&15)<<4),(st+2)>>6};
 sx=sy=st=phase=0;
 samples[acquired&127]=v;
 acquired++;

}
