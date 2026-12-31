// Preserve the ADC low bits through calibration, dead zone, curve and gyro offsets.
PAD_RAM static uint8_t encodeAxes(uint8_t mode,uint8_t *d,const uint8_t *r,const uint16_t *fine,const uint8_t *ref,int bits){
 if(bits>4)bits=0;
 for(int j=0;j<4;j++){
    int v=bits?(int)fine[j]+16*((int)r[2+j]-ref[j]):r[2+j]*16;
    if(v<0)v=0;if(v>4095)v=4095;
    int n=v>>(4-bits),half=128<<bits;
    int scale=n<half?(n-half)*32768/half:(n-half)*32767/(half-1);
    int pos=mode?6+2*j:3+2*j;
    if(!mode)scale=(scale+32768)>>4;
    else if(j&1)scale=scale==-32768?32767:-scale;
    d[pos]=scale;d[pos+1]=(uint16_t)scale>>8;
 }
 if(!mode){d[11]=r[6];d[12]=r[7];}
 return mode?20:13;
}
// Convert the common logical gamepad to the selected USB wire format.
static void put16(uint8_t *d,int v){
 if(v>32767)v=32767;
 if(v< -32768)v=-32768;
 d[0]=(uint8_t)v;d[1]=(uint16_t)v>>8;
}
PAD_RAM static uint8_t encodeHeader(uint8_t mode,uint8_t *d,const uint8_t *r,const PadFrame *imu,uint32_t now){
 static const uint16_t xb[]={64,1,2,4,8,256,1024,32,128,4096,8192,16384,32768,512,0,16};
 static const uint16_t ds[]={16384,0,0,0,0,256,0,4096,32768,32,64,16,128,512,0,8192};
 static const uint8_t hats[]={7,0,1,6,8,2,5,4,3};
 static uint8_t seq;
 unsigned mask=r[0]|(r[1]<<8),buttons=0;
 if(!mode){d[0]=1;d[1]=r[0];d[2]=r[1];return 13;}
 for(unsigned i=0;mask>>i;i++)if(mask&(1u<<i))buttons|=(mode==1?xb:ds)[i];
 if(mode==1){
   d[0]=0;d[1]=20;d[2]=buttons;d[3]=buttons>>8;d[4]=r[6];d[5]=r[7];
   for(int i=14;i<20;i++)d[i]=0;
   return 20;
 }
 memset(d,0,64);d[0]=1;memcpy(d+1,r+2,4);
 int x=((mask>>4)&1)-((mask>>3)&1),y=((mask>>2)&1)-((mask>>1)&1);
 buttons|=hats[4+y*3+x]|(r[6]?1024:0)|(r[7]?2048:0);
 put16(d+5,(int16_t)buttons);
 d[7]=(seq++<<2)|((mask>>6)&1)|((mask>>13)&2);
 d[8]=r[6];d[9]=r[7];
 put16(d+10,(int16_t)((now%1048576u)*1875u/16));d[12]=25;d[30]=0x1b;
 if(imu)for(int k=0;k<6;k++){
    int value=(int16_t)((imu->imu[2*k]<<8)|imu->imu[2*k+1]);
    put16(d+(k<3?19:7)+2*k,k<3?value*2:value*20/41);
 }
 d[33]=1;d[34]=seq;d[35]=d[39]=128;
 return 64;
}
#ifndef PAD_HOST_TEST
static uint32_t switchStart;
static uint8_t switching;
static void serviceMode(uint32_t now){
 if(!switching && saveState==2 && opMode!=db.global[22]){
    switchStart=now;switching=1;
 }
 if(switching==1){
    if(saveState!=2||opMode==db.global[22]){switching=0;return;}
    if(now-switchStart<MS1_TO_SYSTEM_TIME(900))return;
    usbDetach();
    switchStart=now;switching=2;
 }else if(switching==2 && now-switchStart>=MS1_TO_SYSTEM_TIME(350)){
    opDescriptors(db.global[22]);usbAttach();switching=0;
 }
}
#endif
#if !defined(PAD_HOST_TEST) || defined(PAD_CURSOR_TEST)
PAD_RAM static void sendAux(int fresh){
 unsigned length;
 static uint8_t sent[8]={5},buttons,wheel,last;
 if(mouse[4])wheel=mouse[4];
 if(!USBHS_DevEnumStatus){cursorStop(0);cursorStop(1);memset(sent+1,0,7);buttons=wheel=0;return;}
 if(opAuxBusy)return;
 int keys=memcmp(sent,kb,8);
 if(fresh&&(!keys||last==5))cursorMix();
 int moves=mouse[1]!=buttons||mouse[2]||mouse[3]||wheel;
 if(!keys&&!moves)return;
 if(keys&&(!moves||last!=5)){
    memcpy(sent,kb,8);memcpy(opAux,kb,8);length=8;
 }else{
    buttons=mouse[1];mouse[4]=wheel;wheel=0;memcpy(opAux,mouse,5);length=5;
 }
 last=opAux[0];opAuxBusy=1;
#ifdef PAD_HOST_TEST
 R16_U2EP3_T_LEN=length;
 R8_U2EP3_TX_CTRL=(R8_U2EP3_TX_CTRL&~USBHS_UEP_T_RES_MASK)|USBHS_UEP_T_RES_ACK;
#else
 usbSubmitAux(length);
#endif
}
#endif
