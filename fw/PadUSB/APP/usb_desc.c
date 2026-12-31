#include "usb_desc.h"
#include <string.h>
#ifndef OP_ROLE
#define OP_ROLE 0
#endif
uint8_t opMode,opDev[18],opCfg[80],opOther[80];
static const uint8_t game[]={
    0x05,0x01,0x09,0x05,0xA1,0x01,0x85,0x01,
    0x05,0x09,0x19,0x01,0x29,0x10,0x15,0x00,0x25,0x01,0x75,0x01,0x95,0x10,0x81,0x02,
    0x05,0x01,0x09,0x30,0x09,0x31,0x09,0x33,0x09,0x34,0x15,0,0x26,255,15,0x75,16,0x95,4,0x81,2,0x09,0x32,0x09,0x35,
    0x15,0x00,0x26,0xFF,0x00,0x75,0x08,0x95,0x02,0x81,0x02,0xC0,
    };
static const uint8_t aux[]={0x06,0x42,0xff,0x09,0x01,0xa1,0x01,0x15,0x00,0x26,0xff,0x00,0x75,0x08,0x95,0x2f,
    0x85,0x02,0x09,0x02,0xb1,0x02,0x85,0x03,0x09,0x03,0xb1,0x02,0x85,4,0x09,4,0xb1,2,0x85,7,0x09,7,0xb1,2,0x85,8,0x09,8,0xb1,2,
    0x85,9,0x09,9,0xb1,2,0x85,10,0x09,10,0xb1,2,0x85,11,0x09,11,0xb1,2,0x85,12,0x09,12,0xb1,2,
    0xc0,
    // keyboard, modifiers and 6 simultaneous usages
    5,1,9,6,161,1,133,5,5,7,25,224,41,231,21,0,37,1,117,1,149,8,129,2,
    25,0,41,115,21,0,37,115,117,8,149,6,129,0,192,
    // mouse, five buttons and relative X/Y/wheel
    5,1,9,2,161,1,133,6,9,1,161,0,5,9,25,1,41,5,21,0,37,1,117,1,149,5,129,2,
    117,3,149,1,129,3,5,1,9,48,9,49,9,56,21,129,37,127,117,8,149,3,129,6,192,192
};
// DS4 USB: axes, hat, 14 buttons, 6-bit counter, analog triggers and sensor data.
static const uint8_t ds[]={
 5,1,9,5,161,1,133,1,9,48,9,49,9,50,9,53,21,0,38,255,0,117,8,149,4,129,2,
 9,57,37,7,70,59,1,101,20,117,4,149,1,129,66,101,0,69,0,
 5,9,25,1,41,14,37,1,117,1,149,14,129,2,
 6,0,255,9,32,37,63,117,6,149,1,129,2,
 5,1,9,51,9,52,38,255,0,117,8,149,2,129,2,
 6,0,255,9,33,149,54,129,2,
 133,5,9,34,149,31,145,2,
 133,2,9,36,149,36,177,2,133,3,9,37,149,47,177,2,
 133,18,9,38,149,15,177,2,133,163,9,39,149,48,177,2,192
};
const uint8_t *opReport(uint16_t itf,uint16_t *size){
 if(itf==1){*size=sizeof aux;return aux;}
 if(itf||opMode==1){*size=0;return game;}
 *size=opMode?sizeof ds:sizeof game;return opMode?ds:game;
}
const uint8_t opOS[]={18,3,'M',0,'S',0,'F',0,'T',0,'1',0,'0',0,'0',0,0x20,0};
const uint8_t opCompat[40]={40,0,0,0,0,1,4,0,1,0,0,0,0,0,0,0,0,1,'X','U','S','B','1','0'};
void opDescriptors(uint8_t mode){
 opMode=mode;
 // Prototype USB identities. DS4 mode uses the PC DS4 v2 compatibility ID.
 uint16_t vid=mode==2?0x054c:0x1a86,pid=mode==2?0x09cc:mode?0xfe09:0xfe0a;
 uint8_t dev[]={18,1,0,2,0,0,0,64,vid,vid>>8,pid,pid>>8,0x04,1,1,2,3,1};
 dev[12]=0x10;
 memcpy(opDev,dev,18);
 uint8_t head[]={9,2,0,0,2,1,0,128,50};
 uint8_t hid[]={9,4,0,0,2,3,0,0,0,9,33,17,1,0,1,34,mode?sizeof ds:sizeof game,0,
                7,5,130,3,64,0,1,7,5,1,3,64,0,1};
 uint8_t xusb[]={9,4,0,0,2,255,93,1,0,
    17,33,0,1,1,37,130,20,0,0,0,0,19,1,8,0,0,
    7,5,130,3,32,0,1,7,5,1,3,32,0,4};
 uint8_t web[]={9,4,1,0,1,3,0,0,0,9,33,17,1,0,1,34,sizeof aux,0,7,5,131,3,64,0,1};
 int n=mode==1?sizeof xusb:sizeof hid;
 memcpy(opCfg,head,9);memcpy(opCfg+9,mode==1?xusb:hid,n);memcpy(opCfg+9+n,web,sizeof web);
 opCfg[2]=9+n+sizeof web;memcpy(opOther,opCfg,opCfg[2]);opOther[1]=7;
}
const uint8_t  MyLangDescr[] =
{
    0x04, 0x03, 0x09, 0x04
};

/* Manufacturer Descriptor */
const uint8_t  MyManuInfo[] =
{
    0x0E, 0x03, 'O', 0, 'n', 0, 'e', 0, 'P', 0, 'a', 0, 'd', 0
};

/* Product Information */
#ifndef OP_ROLE
#define OP_ROLE 0
#endif
const uint8_t MyProdInfo[] = {22,3,'O',0,'n',0,'e',0,'P',0,'a',0,'d',0,'-',0,'K',0,'T',0,(OP_ROLE==1?'L':OP_ROLE==2?'R':'U'),0};
const uint8_t MySerNumInfo[] = {12,3,'O',0,'P',0,'T',0,'X',0,'0'+OP_ROLE,0};

/* Device Qualified Descriptor */
const uint8_t MyQuaDesc[ ] =
{
    0x0A, 0x06, 0x00, 0x02, 0, 0, 0, 0x40, 0x01, 0x00,
};

/* Device BOS Descriptor */
const uint8_t MyBOSDesc[ ] =
{
    0x05, 0x0F, 0x0C, 0x00, 0x01,
    0x07, 0x10, 0x02, 0x02, 0x00, 0x00, 0x00,
};

