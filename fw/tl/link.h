#pragma once
#include "../PadCommon/frame.h"
// The first two bytes coincide with the Telink PHY header and length.
// Check DMA bounds before reading the compression map or appended history.
enum { MAX_AIR_PAYLOAD=30+6*TX_LIMIT+4 };
static inline int onepadBurst(const uint8_t *p,unsigned bytes){
    return bytes>=38 && bytes<=MAX_AIR_PAYLOAD+2 && p[0]==0x55 &&
        p[1]+2u==bytes && radio109(p) && (shortValid(p)||fullRadio(p));
}
static inline int onepadReply(const uint8_t *p,unsigned bytes,const uint8_t *sent){
    return bytes==16 && p[0]==0x55 && p[1]==14 && p[2]==0xbc &&
        p[3]==sent[4] && !memcmp(p+4,sent+24,6) && p[10]<3 && p[11]<=1 &&
        p[12]<GROUP && (p[13]&15)<=11 && (p[13]>>4)<=11;
}
