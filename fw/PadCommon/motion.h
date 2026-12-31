#pragma once
uint8_t SensorRate(void);
uint16_t PowerSettings(void);
uint32_t spiSamples;
static uint8_t setting,fallback;
uint8_t imuId,imuPath;
static uint32_t lastGood;
PAD_RAM static void acceptImu(const uint8_t *data,uint32_t now){
    for(int j=6;j<12;j+=2)if(data[j]==128&&!data[j+1])return;
    for(int j=0;j<12;j++)pad.imu[j]=data[j];pad.imuOK=1;pad.imuSeq++;spiSamples++;lastGood=now;
    // +/-1000 dps: 32.8 counts per degree/s. Also detect tilt/translation.
    static int16_t ref[3];
    int moved=0;
    for(int j=0;j<6;j++){
       int v=(int16_t)((data[2*j]<<8)|data[2*j+1]);
       if(j<3){if(deltaAbs(v-ref[j])>180){ref[j]=v;moved=1;}}
       else if(deltaAbs(v)>65)moved=1;
    }
    if(moved)activity=now;
}
static uint8_t records[192] __attribute__((aligned(4)));
PAD_RAM static void sensor(uint32_t now){
 if(burstBusy){
    int size=finishBurst();
    if(!size){
       if(acquired-lastSensor<8)return;
       cancelBurst();fault=1;
    }
    for(int k=0;k<size;k+=16){
       if((records[k]&0xf0)!=0x60){fault=1;break;}
       acceptImu(records+k+1,now);
    }
 }
 static const uint8_t odr[]={6,11,10,9,8,7,15,5,4,3,2,1};
 static const uint16_t period[]={32,2560,1280,640,320,160,64,16,8,4,2,1};
 unsigned opt=SensorRate(),idx=opt&15,cap=opt>>4;
 if(idx>11)idx=0;if(cap>11)cap=0;
 unsigned interval=period[idx]>period[cap]?period[idx]:period[cap];
 if(!present){
    if(now-lastProbe<1600)return;
    lastProbe=now;fault=0;
    uint8_t id=0;imuPath=1;
    transfer(0x75,&id,1);
#ifndef PAD_HOST_TEST
    if(id!=0x47||fault){
       spiSlow();fault=0;id=0;
       transfer(0x75,&id,1);
    }
#endif
    imuId=id;
    if(!fault&&id==0x47&&wr(0x16,0)&&wr(0x4f,0x20|odr[idx])&&
       wr(0x50,0x20|odr[idx])&&wr(0x5f,3)&&wr(0x4e,0x0f)){
       if(setting!=opt)fallback=0;imuPath=2;present=1;setting=opt;lastGood=now;
    }
    return;
 }
 if(present==1){
    if(now-lastGood<80)return; // gyro startup, no writes during power transition
    if(!fallback&&interval==period[idx]){
       wr(0x4b,2);DelayUs(5);wr(0x16,0x40);present=3;
    }else present=2;
    imuPath=present==3?3:fallback?5:4;
    lastSensor=present==3?acquired:adcScans;lastGood=now;
 }
 if(setting==opt&&present==3&&(fault||now-lastGood>400)){
    cancelBurst();fault=0;wr(0x16,0);wr(0x5f,0);
    fallback=1;present=2;imuPath=5;lastGood=now;lastSensor=adcScans;
 }
 if(fallback&&interval<4)interval=4;
 if(setting!=opt||fault||now-lastGood>800){
    fault=0;wr(0x16,0);wr(0x4e,0);present=pad.imuOK=0;lastProbe=now-1500;return;
 }
 uint32_t n=present==3?acquired:adcScans;
 if(present==3)interval=interval>4?interval/4:1;
 if(n-lastSensor<interval)return;
 lastSensor=n;
 uint8_t data[12];
 if(present==3){
    // FIFO packet 3: header, six big-endian axes, temp, timestamp.
    if(!transfer(0x2e,data,2))return;
    unsigned bytes=(data[0]<<8)|data[1];
    if(bytes<16)return;
    if(bytes>2048){fault=1;return;}
    unsigned size=bytes&~15u;
    if(size>sizeof records)size=sizeof records;
    startBurst(records,size);
 }else if(transfer(0x2d,data,1)&&(data[0]&8)&&transfer(0x1f,data,12))acceptImu(data,now);
}

// Logical clock is 1600 Hz; settings are whole minutes, 255 disables a stage.
static int powerStep(uint32_t now,uint16_t times,uint32_t pins){
    static uint32_t boot,sleepAt;
    unsigned sleep=times&255,off=times>>8;
    if(!sleep)sleep=3;if(!off)off=10;
    if(!powerState&&sleep!=255&&now-activity>=sleep*96000u){powerState=1;sleepAt=now;}
    if(off!=255&&((powerState==1&&now-sleepAt>=off*96000u)||
       (!powerState&&sleep==255&&now-activity>=off*96000u)))powerState=2;
    if(powerState){
        if((pins&(1u<<18)))boot=0;else if(!boot)boot=now;
        if((powerState==1&&(~pins&0xff))||!(pins&(1u<<6))||(boot&&now-boot>=800)){
            activity=now;powerState=0;boot=0;lastProbe=now-1600;
            return 1;
        }
    }
    return 0;
}
