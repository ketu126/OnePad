#pragma once
#include <stdint.h>
#include <string.h>
#include "usb_desc.h"
#include "pad_config.h"
typedef struct { uint8_t type,request; uint16_t value,index,length; } Setup;
_Static_assert(sizeof(Setup)==8,"USB setup layout");
static int dsInfo(uint8_t id,uint8_t *buf){
    static const int16_t calibration[17]={0,0,0,14400,-14400,14400,-14400,14400,-14400,900,900,8192,-8192,8192,-8192,8192,-8192};
    memset(buf,0,64);buf[0]=id;
    switch(id){
    case 2:memcpy(buf+1,calibration,sizeof calibration);return 37;
    case 3:buf[1]=33;buf[2]=39;buf[3]=4;return 48;
    case 18:buf[1]=MySerNumInfo[10];buf[4]=80;buf[5]=79;buf[6]=2;return 16;
    case 163:memcpy(buf+1,"OnePad TL3228X",14);return 49;
    default:return 0;
    }
}
static int acceptsReport(const Setup *s){
    if(s->type!=0x21||s->request!=9)return 0;
    if(s->index==1)return (s->value==0x302||s->value==0x304)&&s->length==FEATURE_LEN;
    return !s->index&&opMode==2&&s->value==0x205&&s->length&&s->length<=64;
}
// Returns the true response size. Caller truncates to wLength.
static unsigned getPayload(const Setup *s,uint8_t *buf,const uint8_t *lastGame){
    uint8_t id=s->value;
    const uint8_t *data=0;
    uint16_t n=0;
    if(s->type==0xc0&&s->request==0x20&&s->index==4&&opMode==1){
        data=opCompat;n=40;
    }else if(s->type==0xa1&&s->request==1){
        if(s->index==1&&s->value>>8==3&&((id>=2&&id<=4)||(id>=7&&id<=12))){
            PadGetFeature(id,buf);return FEATURE_LEN;
        }
        if(!s->index&&opMode==2&&s->value>>8==3)return dsInfo(id,buf);
        if(!s->index&&opMode!=1&&s->value==0x101){data=lastGame;n=opMode?64:13;}
    }else if(s->type==0x80&&s->request==6){
        switch(s->value>>8){
        case 1:data=opDev;n=18;break;
        case 2:data=opCfg;n=opCfg[2];break;
        case 3:
            switch(id){
            case 0:data=MyLangDescr;break;
            case 1:data=MyManuInfo;break;
            case 2:data=MyProdInfo;break;
            case 3:data=MySerNumInfo;break;
            case 0xee:if(opMode==1)data=opOS;break;
            }
            if(data)n=*data;
            break;
        case 6:data=MyQuaDesc;n=*data;break;
        case 7:data=opOther;n=opOther[2];break;
        case 15:data=MyBOSDesc;n=data[2];break;
        }
    }else if(s->type==0x81&&s->request==6&&s->index<=1){
        if((s->value>>8)==0x22)data=opReport(s->index,&n);
        if((s->value>>8)==0x21&&(s->index||opMode!=1)){
            data=opCfg+(s->index?opCfg[2]-16:18);n=9;
        }
    }
    if(!data||n>256)return 0;
    memcpy(buf,data,n);return n;
}
