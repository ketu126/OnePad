#define main old_main
#include "test_merge.c"
#undef main
#include "tl/link.h"
#include "tl/pins.h"
#define opMode descriptorMode
#include "PadUSB/APP/usb_desc.c"
#include "tl/control.h"
#undef opMode
static void io(void){
    // Physical pin -> 32-bit logical key bit position from the V1.15 scanner.
    static const int logical[]={0,1,2,3,4,5,6,7,20,21,38,32,19,18};
    for(unsigned n=0;n<14;n++){
        uint32_t a,b;
        uint8_t g=255,f=255;
        if(n<8)g^=1u<<n;else f^=1u<<(n-6);
        decodeKeys(g,f,&a,&b);
        assert((((uint64_t)a<<32)|b)==(1ull<<logical[n]));
    }
    assert(!normalizedAxis(-50)&&normalizedAxis(1650)==2048&&normalizedAxis(3500)==4095);
    for(int mv=0;mv<3500;mv++)assert(normalizedAxis(mv)<=normalizedAxis(mv+1));
}
static void linkPackets(void){
    uint8_t p[288]={0x55,78,BATCH_TAG,0,4};
    memcpy(p+24,"ABC123",6);
    p[32]=16;sealRadio(p,(PressHistory){0},3,2);
    unsigned n=p[1]+2;
    assert(onepadBurst(p,n)&&wantsAck(p));
    for(unsigned j=0;j<n;j++)assert(!onepadBurst(p,j));
    uint8_t reply[16]={85,14,188,4,'A','B','C','1','2','3',0,1,3,187,3,10};
    assert(onepadReply(reply,16,p));
    for(unsigned j=0;j<10;j++){
        reply[j]^=1;assert(!onepadReply(reply,16,p));reply[j]^=1;
    }
    for(int side=0;side<4;side++)for(int tag=0;tag<256;tag++)for(int len=0;len<256;len++){
        p[1]=len;p[2]=tag;p[3]=side;
        if(onepadBurst(p,len+2)){
            assert(side<2&&len<=MAX_AIR_PAYLOAD&&radio109(p));
            unsigned size=len-historyBytes(p);
            if(tag&1)assert(shortValid(p));else assert(size>=36&&size<=102&&(size-30)%6==0);
        }
    }
}
static void controls(void){
    uint8_t response[256]={0},last[64]={1,42};
    for(int mode=0;mode<3;mode++){
        opDescriptors(mode);opMode=mode;
        Setup req={0x80,6,0x100,0,18};
        assert(getPayload(&req,response,last)==18&&response[1]==1);
        req.value=0x200;assert(getPayload(&req,response,last)==opCfg[2]);
        req.value=0x3ee;assert(getPayload(&req,response,last)==(mode==1?18:0));
        req=(Setup){0xc0,32,0,4,40};
        assert(getPayload(&req,response,last)==(mode==1?40:0));
        req=(Setup){0x81,6,0x2100,1,9};
        assert(getPayload(&req,response,last)==9&&response[1]==33);
        int reportSize=response[7];req.value=0x2200;
        assert(getPayload(&req,response,last)==reportSize&&reportSize>64);
        for(int id=0;id<256;id++){
            req=(Setup){0xa1,1,0x300+id,1,48};
            unsigned len=getPayload(&req,response,last);
            assert(len==((id>=2&&id<=4)||(id>=7&&id<=12)?48:0));
            if(len)assert(response[0]==id&&response[1]==80);
            req.type=0x21;req.request=9;
            for(int n=0;n<70;n++){
                req.length=n;
                assert(!!acceptsReport(&req)==(n==48&&(id==2||id==4)));
            }
        }
        req=(Setup){0xa1,1,0x101,0,64};
        assert(getPayload(&req,response,last)==(mode==1?0:mode?64:13));
        req.value=0x302;
        assert(getPayload(&req,response,last)==(mode==2?37:0));
    }
}
int main(void){
    PadInit();io();linkPackets();controls();
    puts("PASS TL3228X: 14 pins, ADC, 262144 RF length/tag/side cases, ACK, EP0 HID/XInput/DS4");
    return 0;
}
