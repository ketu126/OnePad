#pragma once
#include <stdint.h>
#include <string.h>
// All wire fields are bytes. IMU payload is big endian AX AY AZ GX GY GZ.
typedef struct {
    uint8_t tag,side,seq,buttons,x,y,trigger,imuOK,imu[12],extra,pair,uid[6],analogTrigger,fine,imuSeq;
} PadFrame;
#define PAD_TAG 0xA2
typedef char FrameSizeCheck[sizeof(PadFrame)==31 ? 1 : -1];


// One sampled state. XY are 12-bit; the spare button bit carries digital L2/R2.
typedef struct {uint8_t buttons,extra,x,y,fine,analog;} Point;
static inline void unpackPoint(PadFrame *p,const Point *v){
 p->buttons=v->buttons&127;p->trigger=(v->buttons&128)?255:0;
 p->extra=v->extra|64;p->x=v->x;p->y=v->y;p->fine=v->fine;p->analogTrigger=v->analog;
}
// Eight independent points per 1 ms burst. Nominal phase offset 500 us.
#define GROUP 8
#define ACK_MASK 3
static inline int recoveryStep(int side,unsigned misses){
 // Ignore isolated losses. Recover after two missed replies (~8 ms).
 if(misses<2)return 0;
 if(misses==2)return side?2:-2;
 return side?(misses&1?2:1):(misses&1?-1:-2);
}
#define TX_LIMIT (GROUP+4)
// During an exceptional foreground stall keep transitions in the old prefix
// and fill the remaining packet with the newest consecutive samples.
static inline uint32_t selectTail(const volatile Point *ring,uint32_t start,
                                  uint32_t head,uint8_t *edges,unsigned *used){
 uint32_t stop=head-TX_LIMIT;
 *used=0;
 for(uint32_t k=start;k!=stop;k++){
    const volatile Point *a=ring+(k&127),*b=ring+((k+1)&127);
    if(a->buttons!=b->buttons||a->extra!=b->extra||((a->analog^b->analog)&128)){
       if(*used>=TX_LIMIT-1)break;
       edges[(*used)++]=k&127;
       stop++;
    }
 }
 return stop;
}
static inline int phaseStep(unsigned side,unsigned phase){
 int d=(side*GROUP/2+GROUP+GROUP/2-phase%GROUP)%GROUP-GROUP/2;
 return d>0?1:d<0?-1:0;
}
#define SCANS_PER_POINT 4
#ifdef PAD_HOST_TEST
#define PAD_RAM
#else
#define PAD_RAM _attribute_ram_code_sec_
#endif
#define BATCH_TAG 0xb6
static inline int isBatch(const uint8_t *p){
 return p[2]==BATCH_TAG&&p[3]<2&&p[1]>=36&&p[1]<=246&&(p[1]-30)%6==0;
}

#define SHORT_TAG 0xb8
// Only the 8-point format is compressed. Bits 1..7 encode transitions.
// Keep the 32-byte header intact for pairing, clock feedback and IMU.
static inline void packBurst(uint8_t *p){
 if(p[1]!=30+6*GROUP)return;
 uint8_t keys=1,trig=1;
 for(unsigned i=1;i<8;i++){
   const uint8_t *v=p+32+i*6;
   if(v[0]!=v[-6]||v[1]!=v[-5])keys|=1u<<i;
   if(v[5]!=v[-1])trig|=1u<<i;
 }
 uint8_t tmp[50];tmp[0]=keys;tmp[1]=trig;
 unsigned n=2;
 for(unsigned i=0;i<8;i++){
   const uint8_t *v=p+32+6*i;
   tmp[n++]=v[2];tmp[n++]=v[3];tmp[n++]=v[4];
   if(keys&(1u<<i)){tmp[n++]=v[0];tmp[n++]=v[1];}
   if(trig&(1u<<i))tmp[n++]=v[5];
 }
 if(n>=48)return;
 memcpy(p+32,tmp,n);p[1]=30+n;p[2]=SHORT_TAG;
}
// V1.09 tag bits: compact payload, optional two-packet press history.
#define RADIO_TAG 0xc0
static inline int radio109(const uint8_t *p){return (p[2]&0xfc)==RADIO_TAG;}
static inline unsigned historyBytes(const uint8_t *p){return radio109(p)&&(p[2]&2)?4:0;}
static inline unsigned countChanges(unsigned x){
 x-=((x>>1)&0x55u);
 x=(x&0x33u)+((x>>2)&0x33u);
 return (x+(x>>4))&15u;
}
static inline int shortValid(const uint8_t *p){
 unsigned len=p[1]-historyBytes(p);
 if((p[2]!=SHORT_TAG&&!(radio109(p)&&(p[2]&1)))||p[3]>1||len<59||len>=78||!(p[32]&p[33]&1))return 0;
 unsigned n=56+2*countChanges(p[32])+countChanges(p[33]);
 return len==n;
}
static inline void expandPoints(uint8_t *dst,const uint8_t *p){
 dst[1]=78;dst[2]=BATCH_TAG;
 uint8_t a=0,b=0,t=0;
 unsigned n=34;
 for(unsigned i=0;i<8;i++){
   uint8_t *v=dst+32+i*6;
   v[2]=p[n++];v[3]=p[n++];v[4]=p[n++];
   if(p[32]&(1u<<i)){a=p[n++];b=p[n++];}
   if(p[33]&(1u<<i))t=p[n++];
   v[0]=a;v[1]=b;v[5]=t;
 }
}
static inline void expandBurst(uint8_t *dst,const uint8_t *p){
 memcpy(dst,p,32);expandPoints(dst,p);
}
typedef struct {uint16_t last,older,down;} PressHistory;
// Commit history only when the transmitter accepts the packet.
static inline PressHistory sealRadio(uint8_t *p,PressHistory h,unsigned attempts,unsigned replies){
 uint16_t rise=0;
 for(unsigned j=32;j<p[1]+2u;j+=6){
    uint16_t keys=p[j]|((p[j+1]&63)<<8);
    rise|=keys&~h.down;h.down=keys;
 }
 packBurst(p);
 p[2]=RADIO_TAG|(p[2]==SHORT_TAG);
 p[23]=(p[23]&1)|((attempts&15)<<1)|((replies&7)<<5);
 if(h.last||h.older){
    uint8_t *tail=p+2+p[1];
    tail[0]=h.last;tail[1]=h.last>>8;tail[2]=h.older;tail[3]=h.older>>8;
    p[2]|=2;p[1]+=4;
 }
 h.older=h.last;h.last=rise;return h;
}
static inline int fullRadio(const uint8_t *p){
 unsigned len=p[1]-historyBytes(p);
 return isBatch(p)||(radio109(p)&&!(p[2]&1)&&p[3]<2&&len>=36&&len<=30+6*TX_LIMIT&&(len-30)%6==0);
}
// Both radios make the same decision. Skip the reply for long frames.
static inline int wantsAck(const uint8_t *p){
 // Offset the two ACK requests by two packet periods after a simultaneous start.
 return ((p[4]&ACK_MASK)==(radio109(p)?2*p[3]:0))&&p[1]<=66&&shortValid(p);
}
