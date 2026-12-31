// Execute the production branch of scan.h with synthetic physical port levels.
// Compile once per hand to check the asymmetry of View/Menu and Home/Share.
#include <assert.h>
#include <stdio.h>
#include <stdint.h>
#define _attribute_ram_code_sec_
#include "tl/pins.h"
#include "PadCommon/frame.h"
static uint32_t held;
static uint16_t testAxis;
static void boardKeys(uint32_t *a,uint32_t *b){
    decodeKeys((uint8_t)~held,(uint8_t)~((held>>8)<<2),a,b);
}
static void boardAxes(uint16_t xyz[3]){
    xyz[0]=testAxis;xyz[1]=4095-testAxis;xyz[2]=testAxis;
}
#include "PadCommon/scan.h"
static Point measure(void){
    uint32_t before=acquired;
    for(int j=0;j<4;j++)CapturePoint();
    assert(acquired==before+1);
    return samples[before&127];
}
int main(void){
    sampling=1;
    for(held=0;held<(1u<<14);held++){
        testAxis=held&4095;
        const Point pt=measure();
        PadFrame pad={0};unpackPoint(&pad,&pt);
        // G0..4 -> bits 1..5, G6 -> bit 0, F2 -> bit 6.
        unsigned keys=((held&31)<<1)|((held>>6)&1)|((held>>2)&64);
        unsigned menu=(held>>7)&1,system=(held>>12)&1;
        unsigned other=(SIDE?menu+2*system:system+2*menu)
                      |(((held>>9)&1)<<2)|(((held>>10)&3)<<4);
        assert(pad.buttons==keys&&pad.extra==(other|64));
        assert(pad.trigger==((held&32)?255:0));
        assert((pad.x*16+(pad.fine&15))==testAxis);
        assert((pad.y*16+(pad.fine>>4))==4095-testAxis);
        // V1.15 takes the upper eight bits after averaging the four raw scans.
        assert(pad.analogTrigger==(testAxis>>4));
    }
    held=0;measure();
    // A single scan glitch must not create a press at the sample boundary.
    for(int i=0;i<3;i++)CapturePoint();
    held=1;CapturePoint();assert(!samples[(acquired-1)&127].buttons);
    held=0;assert(!measure().buttons);
    held=1u<<13;measure();assert(activityScan==acquired);
    sampling=0;uint32_t frameCount=acquired;CapturePoint();assert(acquired==frameCount);
    printf("PASS TL hand %d: 16384 key chords, 4096 axis values, trigger, pair, debounce and standby\n",SIDE);
    return 0;
}
