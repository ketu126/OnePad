#ifndef PAD_HOST_TEST
// Timer0 provides 32 kHz on controllers, 8 kHz on receiver.
static volatile uint8_t gotAck,remoteMode,remoteODR;

static uint32_t ackTime;
static uint8_t linked;
static uint8_t imuSettings(unsigned i){
 uint8_t cap=db.layer[i*8+2*db.global[i]][125];
 return (db.global[31]&15)|((cap<=11?cap:0)<<4);
}
PAD_RAM uint8_t SensorRate(void){return (!USBHS_DevEnumStatus&&linked)?remoteODR:imuSettings(OP_ROLE==2);}
static volatile uint16_t remotePower;
static volatile uint8_t havePower;
static uint16_t powerFor(unsigned i){
 const uint8_t *p=db.layer[8*i+2*db.global[i]];
 return p[126]|(p[127]<<8);
}
PAD_RAM uint16_t PowerSettings(void){
 return (!USBHS_DevEnumStatus&&havePower)?remotePower:powerFor(OP_ROLE==2);
}
void RadioAck(uint8_t mode,uint8_t bound,uint8_t odr,uint16_t power){
 remotePower=power;havePower=1;
 remoteODR=odr;
 if(mode>2)return;
 remoteMode=mode;gotAck=1;if(bound)pairing=0;
}
PAD_RAM int MakeAck(const uint8_t *buf,uint8_t *reply){
 if(!wantsAck(buf))return 0;
 const uint8_t *uid=buf+24;
 uint8_t zero[6]={0},*peer=db.peer[buf[3]];
 int bound=memcmp(peer,zero,6)!=0;
 if(bound&&memcmp(peer,uid,6))return 0;
 reply[0]=0x55;reply[1]=14;reply[2]=0xbc;reply[3]=buf[4];
 memcpy(reply+4,uid,6);reply[10]=db.global[22];reply[11]=bound&&!pairing&&saveState==2;
 reply[12]=scanClock%GROUP;reply[13]=imuSettings(buf[3]);
 uint16_t power=powerFor(buf[3]);reply[14]=power;reply[15]=power>>8;return 1;
}
static uint32_t pressStart,windowStart;
static uint8_t wasDown,latched;
// Active-high common cathode. 32 PWM slots at 250 Hz.
static volatile uint32_t duty;
static void rateTick(void);
PAD_RAM void padTimer(void){
 static uint8_t phase;
#ifdef PAD_TX
 static uint8_t sub;
 extern void CapturePoint(void);
 CapturePoint();
 if(++sub<SCANS_PER_POINT)return;
 sub=0;
#endif
 scanClock++;
 rateTick();
 uint32_t d=duty;
 setLeds(phase<(d&255),phase<((d>>8)&255),phase<(d>>16));
 phase=(phase+1)&31;
}
void PairTick(uint32_t now,int active,int dark){
 // Debounced triple tap on the USB-connected board. Keep long press for pairing.
 static uint8_t sample,taps;
 static uint32_t edge,lastRelease;
 int rawDown=pairPressed();
 if(rawDown!=sample){sample=rawDown;edge=now;}
 int down=now-edge>=32?sample:wasDown;
 if(!down&&wasDown){
   uint32_t duration=now-pressStart;
   if(!USBHS_DevEnumStatus||pairing||duration<64||duration>640||saveState==1||db.global[22]!=opMode)taps=0;
   else{
      if(now-lastRelease>960)taps=0;
      lastRelease=now;
      if(++taps==3){
          taps=0;pendingMode=db.global[22]=(opMode+1)%3;
          saveState=requestSave=1;
      }
   }
 }
 if(down&&!wasDown){pressStart=now;latched=0;}
 if(down&&!latched&&now-pressStart>=3200){latched=1;pairing=1;windowStart=now;}
 wasDown=down;
 if(pairing&&now-windowStart>=48000)pairing=0;
 uint8_t mode=db.global[22];
 if(!OP_ROLE&&USBHS_DevEnumStatus)active=1;
 if(OP_ROLE){
   if(USBHS_DevEnumStatus)havePower=0;
   if(gotAck){gotAck=0;linked=1;ackTime=now;}
   if(now-ackTime>1600)linked=0;
   active=USBHS_DevEnumStatus||linked;
   if(linked&&!USBHS_DevEnumStatus)mode=remoteMode;
 }
 uint8_t *p=db.global+23;
 unsigned rgb[3]={p[1],p[2],p[3]},level=p[4];
 uint32_t period=p[5]*160u,phase=now%period;
 if(pairing){rgb[0]=255;rgb[1]=rgb[2]=0;level=(now-windowStart)%3200<1600?60:0;}
 else if(dark||p[0]==3)level=0;
 else if(!p[0]){
    rgb[0]=mode==0?255:0;rgb[1]=mode==2?0:255;rgb[2]=mode==2?255:0;
    if(!active){rgb[0]=255;rgb[1]=rgb[2]=0;}
 }
 if(!pairing&&(p[0]==2||(!p[0]&&!active)))
    level=level*2*(phase<period/2?phase:period-phase)/period;
 uint32_t next=0;
 for(int k=0;k<3;k++)next|=((rgb[k]*level*32+12750)/25500)<<(8*k);
 duty=next;
}
uint8_t PairFlag(void){return pairing;}
#endif

