// Settings: trigger, count, input, display, dead %, gain %, confirmation,
// confirm key, two signed axes, dwell ms. Actions at 16, glyphs at 64.
typedef struct {
 uint32_t last,revision,start,until;
 int x,y,baseX,baseY;
 uint16_t prev;
 uint8_t page,choice,candidate,pulse[3],sent;
} WheelState;
static WheelState wheels[2];
static inline void wheelCancel(int i){
 wheelView[i][0]=0;
 wheels[i]=(WheelState){0};
}
static inline int clampWheel(int v,int max){return v>max?max:v< -max?-max:v;}
static inline int tiltValue(const PadFrame *s,int a){
 int v=axis16(s->imu+2*(a%3));return a>=3?-v:v;
}
static inline int wheelBit(int code){return code&&code<=16?1u<<(code-1):0;}
PAD_RAM static unsigned sector(int x,int y,unsigned n,unsigned old,int dead){
 if(!n||n>16||x*x+y*y<=dead*dead)return 0;
 // All supported divisions land on a 48-step unit circle.
 static const int16_t wave[48]={0,33,66,98,128,156,181,203,222,237,247,254,256,254,247,237,222,203,181,156,128,98,66,33,0,-33,-66,-98,-128,-156,-181,-203,-222,-237,-247,-254,-256,-254,-247,-237,-222,-203,-181,-156,-128,-98,-66,-33};
 int best=-999999,choice=0;
 for(unsigned j=0;j<n;j++){
   int a=j*(48/n),dot=x*wave[a]-y*wave[(a+12)%48];
   if(old==j+1)dot+=3*((x<0?-x:x)+(y<0?-y:y));
   if(dot>best){best=dot;choice=j+1;}
 }
 return choice;
}
PAD_RAM static int wheelRun(unsigned i,unsigned index,const PadFrame *s,uint8_t *c,
                           uint32_t *mask,unsigned *touch,int *trigger,int x,int y,uint8_t *r){
 WheelState *a=wheels+i;
 unsigned down=(*mask&16383)|(*touch<<14),rise=down&~a->prev;
 a->prev=down;
 unsigned used=0;
 for(unsigned k=index;k<index+2;k++){
   const uint8_t *w=db.wheels[k];
   unsigned bit=wheelBit(w[0]);
   used|=bit;
   if(!a->page&&(rise&bit)&&validWheel(w)){
     a->page=k+1;a->revision=wheelRevision[k];a->choice=a->candidate=0;
     a->start=a->last=ticks;a->x=a->y=0;
     a->baseX=tiltValue(s,w[8]);a->baseY=tiltValue(s,w[9]);
   }
 }
 int capture=0;
 if(a->page){
   unsigned k=a->page-1;
   const uint8_t *w=db.wheels[k];
   unsigned bit=wheelBit(w[0]),confirm=wheelBit(w[7]);
   if((k&~1u)!=index||wheelRevision[k]!=a->revision||
      (w[2]&&!(s->imuOK&1))||((w[0]>=15||w[7]>=15)&&!(s->imuOK&128))){
      a->page=0;
   }else{
     capture=w[2]?2:1;
     if(w[6]==2)used|=confirm;
     unsigned dt=ticks-a->last;a->last=ticks;
     int fire=0;
     if(!(down&bit)){
       fire=w[6]==0&&a->choice;
       a->page=0;
     }else{
       int gain=w[5]?w[5]:100;
       if(w[2]==1){
         x=(tiltValue(s,w[8])-a->baseX)*gain/1600;
         y=(tiltValue(s,w[9])-a->baseY)*gain/1600;
       }else if(w[2]==2){
         // gyroAxis is in tenths of a degree/s and TMOS is 1600 Hz.
         // At 100% about 20 degrees moves from centre to rim.
         if(dt>32)dt=0;
         int vx=gyroAxis(s,c,w[8]),vy=gyroAxis(s,c,w[9]);
         if(vx>-10&&vx<10)vx=0;
         if(vy>-10&&vy<10)vy=0;
         a->x=clampWheel(a->x+vx*gain*(int)dt,127*250000);
         a->y=clampWheel(a->y+vy*gain*(int)dt,127*250000);
         x=a->x/250000;y=a->y/250000;
       }
       x=clampWheel(x,127);y=clampWheel(y,127);
       unsigned next=sector(x,y,w[1],a->choice,w[4]*127/100);
       if(a->candidate!=next){a->candidate=next;a->start=ticks;}
       if(!next||ticks-a->start>=(w[10]*8u+4)/5){
          fire=w[6]==1&&next&&next!=a->choice;
          a->choice=next;
       }
       if(w[6]==2&&(rise&confirm)&&a->choice)fire=1;
       wheelView[i][1]=a->choice;wheelView[i][2]=128+x;wheelView[i][3]=128+y;
     }
     if(fire){
       memcpy(a->pulse,w+16+3*(a->choice-1),3);
       a->until=ticks+64;a->sent=0;
     }
   }
   wheelView[i][0]=a->page;
 }
 *mask&=~(used&16383);*touch&=~(used>>14);
 if(used&8192)*trigger=0;
 if((int32_t)(a->until-ticks)>0&&a->until-ticks<=64){
   for(int j=0;j<3;j++)if(a->pulse[j])emit(a->pulse[j],r,!a->sent);
   a->sent=1;
 }else a->until=0;
 return capture;
}
