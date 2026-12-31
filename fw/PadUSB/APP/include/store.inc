#ifndef OP_ROLE
#define OP_ROLE 0
#endif

// Each layer: 24 x (3 actions, Hz), stick mode, ring %, Fn source+1,
// toggle, speed, reserved. Global: two indexes, two 10-byte calibrations.
typedef struct {
 uint32_t signature,generation;
 uint8_t layer[16][128],global[32],base[32],peer[2][6];
 // Pages 17..24: version, enable bits, 7 stick pairs, 7 gyro pairs, reserved.
 uint8_t curves[8][32];
 uint8_t wheels[16][96]; // 2 per hand/bank, 3 feature blocks each
 uint32_t crc;
} Store;
static Store db;
static volatile uint32_t wheelRevision[16];
static volatile uint8_t wheelView[2][4]; // page + 1, sector + 1, X, Y
static int validWheel(const uint8_t *v){
 unsigned n=v[1];
 return v[0]<=16&&v[0]!=11&&(n==4||n==6||n==8||n==12||n==16||(!n&&!v[0]))
   &&v[2]<=2&&v[3]<=1&&v[4]<=50&&v[5]<=200&&v[6]<=2&&v[7]<=16&&v[7]!=11
   &&v[8]<6&&v[9]<6&&(!v[0]||v[6]!=2||(v[7]&&v[7]!=v[0]));
}
// Only the USB control ISR changes a curve after restore. Publish after copying.
static volatile uint32_t curveVersion[8];
static uint8_t stage[128],extraKeys[2],fnActive[2];
static volatile uint8_t pendingMode;
static volatile uint8_t selected,block,saveState,requestSave,cal[2],confirmStep[2],progressCal[2],pairing;
static uint8_t *selectedData(void){
 if(selected>=25)return db.wheels[selected-25];
 return selected>16?db.curves[selected-17]:selected==16?db.global:db.layer[selected];
}
// Global 23..30: light mode, RGB, brightness %, period (100ms), USB rate, format.
static void lightDefaults(void){
 const uint8_t init[]={0,32,210,160,65,20,0,8};
 memcpy(db.global+23,init,8);
}
// V0.97 changes the initial sampling policy once. Later user choices survive reboots.
static void fullRate(void){
 db.signature=0x3944504f;
 db.global[29]=9;
 db.global[31]=(db.global[31]&0xf0)|11;
 for(int l=0;l<16;l+=2)db.layer[l][125]=11;
}
static void defaults(void){
 memset(&db,0,sizeof db);
 lightDefaults();fullRate();
 for(int l=0;l<16;l++){
  uint8_t *p=db.layer[l];
  for(int k=0;k<7;k++)p[k*4]=l%2?0:255; // inherit simple mapping
  p[24]=0;p[28]=l<8?7:16;p[32]=l<8?8:15;
  p[44]=170;p[48]=171;p[97]=90;p[100]=6;
 }
 for(int i=0;i<2;i++){uint8_t *c=db.global+2+i*10;c[1]=c[3]=255;}
}
#if !defined(PAD_HOST_TEST) || defined(TEST_EEPROM)
static uint32_t hashBytes(Store *p,unsigned size){
 uint32_t h=2166136261u;
 for(unsigned i=0;i<size;i++)h=(h^((uint8_t*)p)[i])*16777619u;
 return h;
}
static uint32_t hashStore(Store *p){return hashBytes(p,sizeof(Store)-4);}
_Static_assert(sizeof(Store)<=4096,"Flash slot overflow");
static Store tmp;
static void restore(void){
 defaults();
 for(int slot=0;slot<2;slot++){
  if(EEPROM_READ(0x2000+4096*slot,&tmp,sizeof tmp)||tmp.generation<=db.generation)continue;
  if(tmp.signature==0x3944504f){
    if(tmp.crc!=hashStore(&tmp))continue;
  }else if(tmp.signature==0x3844504f){
    uint32_t legacy;memcpy(&legacy,tmp.wheels,4);
    if(legacy!=hashBytes(&tmp,sizeof(Store)-4-sizeof tmp.wheels))continue;
    memset(tmp.wheels,0,sizeof tmp.wheels);
  }else if(tmp.signature==0x3744504f||tmp.signature==0x3644504f){
    // The previous CRC occupied the first four bytes of the new extension.
    uint32_t legacy;memcpy(&legacy,tmp.curves,4);
    if(legacy!=hashBytes(&tmp,sizeof(Store)-4-sizeof tmp.curves-sizeof tmp.wheels))continue;
    memset(tmp.curves,0,sizeof tmp.curves);memset(tmp.wheels,0,sizeof tmp.wheels);
  }else continue;
  db=tmp;
 }
 if(db.global[30]!=8)lightDefaults();
 if(db.signature==0x3644504f)fullRate();
 db.signature=0x3944504f;
 db.global[31]&=127; // Retire V1.07 solo bit without touching resolution or ODR.
 if(db.generation)for(int i=0;i<32;i++)config[i]=db.base[i];
}
static void flush(void){
 if(!requestSave)return;
 requestSave=0;
 for(int i=0;i<32;i++)db.base[i]=config[i];
 db.generation++;db.crc=hashStore(&db);
 uint32_t a=0x2000+(db.generation&1)*4096;
 int bad=EEPROM_ERASE(a,4096);
 for(unsigned i=0;!bad&&i<sizeof db;i+=256){
  unsigned n=sizeof db-i;
  bad=EEPROM_WRITE(a+i,((uint8_t*)&db)+i,n>256?256:n);
 }
 if(!bad)bad=EEPROM_READ(a,&tmp,sizeof tmp)||memcmp(&tmp,&db,sizeof db);
 if(bad){db.generation--;db.global[22]=pendingMode=opMode;}
 saveState=bad?3:2;
}
#endif
static int validCurvePage(const uint8_t *v){
 if(!v[0]&&!v[1]){for(int j=2;j<32;j++)if(v[j])return 0;return 1;}
 if(v[0]!=0x71||v[1]>3)return 0;
 for(int t=0;t<2;t++){
   const uint8_t *p=v+2+t*14;
   if(!(v[1]&(1<<t))){int used=0;for(int j=0;j<14;j++)used|=p[j];if(!used)continue;}
   if(!t&&(!p[0]||p[12]!=100))return 0;
   for(int j=0;j<14;j+=2)
     if(p[j]>(t?180:100)||p[j+1]>(t?60:100)||(j&&p[j]<=p[j-2]))return 0;
 }
 return 1;
}
static void advanced(const uint8_t *s){
 uint8_t cmd=s[3],l=s[4],b=s[5];
 if(l>40||b>3||(l>16&&l<25&&b)||(l>=25&&b>=3))return;
 if(l>=25){
   static uint8_t writing,nextBlock,buf[96];
   selected=l;block=b;
   if(cmd==2){
     if(!b){writing=l;nextBlock=0;}
     if(writing!=l||b!=nextBlock){writing=0;return;}
     memcpy(buf+b*32,s+6,32);nextBlock++;
     if(b==2&&validWheel(buf)){memcpy(selectedData(),buf,96);wheelRevision[l-25]++;}
   }
   return;
 }
 selected=l;block=b;
 if(cmd==1){memcpy(stage,selectedData(),l>=16?32:128);}
 if(cmd==2){
  if(l>16){
    if(validCurvePage(s+6)){
      memcpy(selectedData(),s+6,32);
      __asm__ volatile("":::"memory");
      curveVersion[l-17]++;
    }
    return;
  }
  memcpy(stage+b*32,s+6,32);
  if(l==16 && b==0 && stage[0]<4 && stage[1]<4){
    if(stage[30]==8&&stage[23]<=3&&stage[27]<=100&&stage[28]>=5&&stage[28]<=60&&stage[29]<=9)
      memcpy(db.global+23,stage+23,8);
    if(((stage[31]>>4)&7)<=4&&(stage[31]&15)<=11)db.global[31]=stage[31]&127;
    db.global[0]=stage[0];db.global[1]=stage[1];if(stage[22]<3)pendingMode=stage[22];
  }else if(l<16 && b==3 && stage[96]<=3 && stage[98]<=16 && stage[100]<=24 &&
    (stage[104]!=92||(stage[106]<=60&&stage[107]<=60&&stage[114]<=200&&stage[115]<6&&stage[116]<6)))
    memcpy(db.layer[l],stage,128);
 }
 if(cmd==3){db.global[22]=pendingMode;saveState=1;requestSave=1;}
 if(l<2&&cmd>=4&&cmd<=6){
    confirmStep[l]=progressCal[l]=0;
    cal[l]=cmd==4?1:cmd==5?5:0;
 }
 // Only acknowledge the exact step shown on the selected side.
 if(cmd==7&&l<2&&s[6]==cal[l]&&(s[6]==1||s[6]==4||s[6]==5))confirmStep[l]=s[6];
}

