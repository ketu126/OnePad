#pragma once
// Byte 7: bit 0 IMU valid, bits 1..3/4..6 touch levels, bit 7 baseline ready.
static volatile uint8_t touchLevel[2],touchReady;
static inline uint8_t touchByte(uint8_t imu){
 return (imu&1)|(touchReady==3?128|(touchLevel[0]<<1)|(touchLevel[1]<<4):0);
}
static inline void touchSample(unsigned ch,int raw){
 static int base[2],avg[2];
 static uint8_t count[2],slow[2];
 if(raw<8||raw>4087){
    touchLevel[ch]=0;touchReady&=~(1u<<ch);count[ch]=0;return;
 }
 if(count[ch]<128){
    if(!count[ch])base[ch]=0;
    base[ch]+=raw;
    if(++count[ch]==128){avg[ch]=base[ch];touchReady|=1u<<ch;}
    return;
 }
 avg[ch]+=(raw*128-avg[ch])/2;
 int d=(base[ch]-avg[ch])/128;
 if(d<0)d=-d;
 // Track slow changes only at rest. Never absorb a held finger.
 if(d<16)base[ch]+=(avg[ch]-base[ch])/64;
 else if(d<32&&++slow[ch]==0)base[ch]+=(avg[ch]-base[ch])/8;
 int old=touchLevel[ch],level=d/16;
 if(level<old&&d>=old*16-6)level=old;
 touchLevel[ch]=level>7?7:level;
}
