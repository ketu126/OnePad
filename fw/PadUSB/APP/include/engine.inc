static uint8_t kb[8],mouse[5],held[2],prevShoulder[2],oldLayer[2];
static uint32_t pressed[2][24],prevMask[2],wheelEdges[2];
static int16_t axis16(const uint8_t *p){return (int16_t)((p[0]<<8)|p[1]);}
PAD_RAM static void emit(uint8_t code,uint8_t *r,int edge){
 if(!code)return;
 if(code<=16){code--;r[code/8]|=1<<(code%8);}
 else if(code==17||code==18)r[6+code-17]=255;
 else if(code>=36&&code<=147){
  if(kb[7])return; // A full 6KRO report cannot accept another ordinary key.
  for(int n=2;n<8;n++){if(kb[n]==code-32)break;if(!kb[n]){kb[n]=code-32;break;}}
 }else if(code>=150&&code<=157)kb[1]|=1<<(code-150);
 else if(code>=160&&code<=164)mouse[1]|=1<<(code-160);
 else if(edge&&(code==170||code==171))mouse[4]=code==170?1:255;
}
PAD_RAM static void calibrate(int i,const PadFrame *s,uint8_t *c){
 static int32_t sum[2][3];static uint8_t count[2],lastSeq[2],sector[2],turns[2],range[2][4];
 uint8_t down=!!(s->buttons&32),rise=down&&!prevShoulder[i],*a=range[i];
 prevShoulder[i]=down;
 uint8_t web=confirmStep[i];
 if(web){
   confirmStep[i]=0;
   if(web==cal[i])rise=1;
 }
 if(cal[i]==1&&rise){
    a[0]=a[1]=s->x;a[2]=a[3]=s->y;cal[i]=2;
 }else if(cal[i]==2&&!down){
    sector[i]=255;turns[i]=0;cal[i]=3;
 }else if(cal[i]==3||cal[i]==4){
    int x=s->x,y=s->y,dx=x-a[0],dy=y-a[2];
    // Collect excursions relative to captured center until three complete sweeps.
    static int8_t steps[2];static uint8_t bounds[2][4];uint8_t *b=bounds[i];
    if(sector[i]==255)memcpy(b,a,4);
    if(x<b[0])b[0]=x;if(x>b[1])b[1]=x;if(y<b[2])b[2]=y;if(y>b[3])b[3]=y;
    if(dx*dx+dy*dy>1600){
       int ax=dx<0?-dx:dx,ay=dy<0?-dy:dy;
       uint8_t dir=ax>ay?(dx>0?0:2):(dy>0?1:3);
       if(sector[i]==255)steps[i]=0;
       else{
         int move=(dir+4-sector[i])%4;
         if(move==1)steps[i]++;
         if(move==3)steps[i]--;
         if(move==2)steps[i]=0;
         if(steps[i]==4||steps[i]==-4){
            steps[i]=0;
            if(turns[i]<3)turns[i]++;progressCal[i]=turns[i];if(turns[i]>=3)cal[i]=4;
         }
       }
       sector[i]=dir;
    }
    if(rise&&cal[i]==4&&dx*dx+dy*dy<400&&a[0]>=16&&a[0]<=239&&a[2]>=16&&a[2]<=239&&
       b[0]+12<a[0]&&b[1]>a[0]+12&&b[2]+12<a[2]&&b[3]>a[2]+12){
       memcpy(c,b,4);config[16*i+10]=a[0];config[16*i+11]=a[2];cal[i]=0;requestSave=saveState=1;
    }
 }else if(cal[i]==5&&rise&&(s->imuOK&1)){
    memset(sum[i],0,sizeof sum[i]);count[i]=0;cal[i]=6;
 }else if(cal[i]==6&&(s->imuOK&1)&&lastSeq[i]!=s->imuSeq){
    lastSeq[i]=s->imuSeq;
    for(int j=0;j<3;j++)sum[i][j]+=axis16(s->imu+6+2*j);
    progressCal[i]=++count[i];if(count[i]==128){
      for(int j=0;j<3;j++){int v=sum[i][j]/128;c[4+j*2]=v>>8;c[5+j*2]=v;}
      cal[i]=0;requestSave=saveState=1;
    }
 }
}
// Per-bank main page bytes 104..116. Speed in tenths of a degree/s.
static int gyroRamp(int v,int lo,int hi){
 if(v<=lo)return 0;
 if(v>=hi)return 256;
 return (v-lo)*256/(hi-lo);
}
PAD_RAM static int gyroAxis(const PadFrame *s,uint8_t *c,int sel){
 int j=sel%3;
 int v=(axis16(s->imu+6+2*j)-axis16(c+4+2*j))*25/82;
 return sel>=3?-v:v;
}
PAD_RAM static void gyroPlan(int i,const PadFrame *s,uint8_t *c,const uint8_t *p,int *x,int *y,int bank,const CurvePlan *plan){
 static int filtered[2][2];
 static uint32_t then[2];
 static uint8_t lastBank[2];
 // A radio burst shares one IMU sample. Reuse only magnitude and custom
 // gain. Gate, axis signs, smoothing and routing still run for each point.
 static struct {uint32_t sq,version;int speed,gain;const CurvePlan *owner;} memo[2];
 const uint8_t *g=db.layer[bank]+104;
 int out[2]={0},speed=0,gain=0;
 if((s->imuOK&1)&&g[0]==92&&g[1]){
   int a[2]={gyroAxis(s,c,g[11]),gyroAxis(s,c,g[12])};
   uint32_t sq=a[0]*a[0]+a[1]*a[1];
   int custom=plan->bytes[1]&2;
   if(memo[i].owner==plan&&memo[i].sq==sq&&memo[i].version==plan->version){
     speed=memo[i].speed;gain=memo[i].gain;
   }else{
     for(int bit=16384;bit;bit>>=1){
       unsigned n=speed|bit;if(n*n<=sq)speed=n;
     }
     if(custom)gain=curve7(plan->bytes+16,speed,10,1);
     memo[i].sq=sq;memo[i].version=plan->version;memo[i].owner=plan;
     memo[i].speed=speed;memo[i].gain=gain;
   }
   if(!custom){
     int blend=gyroRamp(speed,g[4]*10,g[5]*10);
     gain=(g[2]*(256-blend)+g[3]*blend+128)/256;
   }
   if(speed>=200){lastActivity=ticks;activitySeen=1;}
   int cut=gyroRamp(speed,g[6],g[7]);
   int direct=gyroRamp(speed,g[8]*5,g[8]*10);
   uint32_t dt=ticks-then[i];
   for(int j=0;j<2;j++){
     int *f=&filtered[i][j];
     if(!gyroStats[i][5]||dt>160||bank!=lastBank[i]||!g[9]||direct==256||!cut)*f=a[j];
     else *f+=(a[j]-*f)*(int)dt/((int)dt+g[9]*8/5);
     int v=(a[j]*direct+*f*(256-direct))/256;
     v=v*cut/256;
     if(j)v=v*g[10]/100;
     int d=v*gain*127/25000;
     out[j]=d>127?127:d< -127?-127:d;
   }
   then[i]=ticks;lastBank[i]=bank;
 }else if((s->imuOK&1)&&g[0]!=92&&p[15]){
   out[0]=(axis16(s->imu+10)-axis16(c+8))*p[15]/4096;
   out[1]=(axis16(s->imu+6)-axis16(c+4))*p[15]/4096;
 }else then[i]=ticks-161;
 if(g[0]!=92||!g[13]){*x=limit(*x+out[0]);*y=limit(*y+out[1]);}
 gyroStats[i][0]=speed;gyroStats[i][1]=speed>>8;gyroStats[i][2]=gain;
 gyroStats[i][3]=limit(128+out[0]);gyroStats[i][4]=limit(128+out[1]);gyroStats[i][5]=(s->imuOK&1)&&g[0]==92&&g[1];
}
#ifdef PAD_HOST_TEST
static void gyroMap(int i,const PadFrame *s,uint8_t *c,const uint8_t *p,int *x,int *y){
 int bank=i*8+db.global[i]*2;
 gyroPlan(i,s,c,p,x,y,bank,curvePlan(bank/2));
}
#endif
// Layer bytes 92..95 were reserved for an unused 24th mapping.
// Keep the legacy lower bound; an unmarked or 100% upper bound includes diagonals.
static inline int ringActive(const uint8_t *layer,int dx,int dy){
 unsigned start=layer[97],end=layer[93]==0xa9?layer[92]:100;
 if(!start||start>100||end<start||end>100)return 0;
 unsigned radius2=(unsigned)(dx*dx+dy*dy)*10000u;
 return radius2>=127u*127u*start*start && (end==100||radius2<=127u*127u*end*end);
}
// Accumulate in 1/127 counts only on available mouse report slots.
// A busy endpoint must not consume sub-counts or build up delayed movement.
static struct {
 int16_t step[2],carry[2];
 uint8_t layer,speed;
} cursor[2];

static inline void cursorStop(int i){
 if(cursor[i].speed)memset(&cursor[i],0,sizeof cursor[i]);
}
static inline void cursorInput(int i,int layer,int speed,int dx,int dy){
 if(!speed){cursorStop(i);return;}
 if(cursor[i].layer!=layer||cursor[i].speed!=speed){
    cursor[i].carry[0]=cursor[i].carry[1]=0;
    cursor[i].layer=layer;cursor[i].speed=speed;
 }
 for(int j=0;j<2;j++){
    int delta=j?dy:dx;
    if(!delta||((delta<0)!=(cursor[i].step[j]<0)))cursor[i].carry[j]=0;
    // The negative rail has one extra code. Keep full travel symmetric.
    cursor[i].step[j]=(delta== -128?-127:delta)*speed;
 }
}
PAD_RAM static void cursorMix(void){
 for(int i=0;i<2;i++)if(cursor[i].speed){
    for(int j=0;j<2;j++){
       int n=cursor[i].carry[j]+cursor[i].step[j];
       int count=n/127;
       cursor[i].carry[j]=n-count*127;
       int v=(int8_t)mouse[2+j]+count;
       mouse[2+j]=v>127?127:v< -127?-127:v;
    }
 }
}
static uint8_t touchDown[2];
static inline unsigned touchMask(uint8_t data,const uint8_t *l){
 if(!(data&128))return 0;
 unsigned mask=0;
 for(unsigned j=0;j<2;j++){
   unsigned threshold=l[42]==0x74?l[40+j]:0;
   if(!threshold||threshold>7)threshold=3;
   if(((data>>(1+3*j))&7)>=threshold)mask|=1u<<j;
 }
 return mask;
}
#include "wheel.inc"
PAD_RAM static void apply(int i,const PadFrame *s,uint8_t *r,const uint8_t *p){
 uint8_t *c=db.global+2+i*10;
 calibrate(i,s,c);
 if(cal[i]){wheelCancel(i);cursorStop(i);return;}
 int index=i*8+db.global[i]*2;
 const CurvePlan *plan=curvePlan(index/2);
 const uint8_t *shape=db.layer[index];
 int radialOn=shape[101]>=1&&shape[101]<=51&&shape[102]<=40&&(shape[103]&127)<=100;
 int x,y;
 radialOn|=plan->bytes[1]&1;
 if(radialOn){
    radialPlan(i,s,p,c,shape,plan);x=axes[i*2]>>4;y=axes[i*2+1]>>4;
 }else{
 int rawX=s->x,rawY=s->y;
 for(int j=0;j<2;j++){
   int center=p[10+j],lo=c[2*j],hi=c[2*j+1],v=j?rawY:rawX;
   if(lo<center&&hi>center){
     v=v<center?center-(center-v)*center/(center-lo):center+(v-center)*(255-center)/(hi-center);
     if(j)rawY=limit(v);else rawX=limit(v);
   }
 }
 x=stick(rawX,p[10],p,1);y=stick(rawY,p[11],p,2);
 }
 int initialX=x,initialY=y;

 int t=limit(((int)s->trigger-p[12])*255/(p[13]-p[12]));
 uint32_t mask=(s->buttons&127)|((uint32_t)(s->extra&63)<<7)|((uint32_t)(t>=128)<<13);
 int triggerDown=t>=128;
 if(oldLayer[i]!=index){held[i]=fnActive[i]=0;oldLayer[i]=index;}
 uint8_t *l=db.layer[index];
 unsigned touch=touchDown[i];
 int capture=0;
 if(db.wheels[index][0]||db.wheels[index+1][0]||wheels[i].page||wheels[i].until)
   capture=wheelRun(i,index,s,c,&mask,&touch,&t,x-128,y-128,r);
 if(capture==1){x=y=128;axes[2*i]=axes[2*i+1]=2048;}

 if(l[98]>=15&&l[98]<=16){
   unsigned bit=1u<<(l[98]-15);
   int active=!!(touch&bit);
   if(l[99]){if(!active&&held[i])fnActive[i]^=1;}else fnActive[i]=active;
   held[i]=active;touch&=~bit;
 }else if(l[98]&&l[98]<=14){
   uint32_t bit=1u<<(l[98]-1);int active=!!(mask&bit);
   if(l[99]){if(!active&&held[i])fnActive[i]^=1;}else fnActive[i]=active;
   held[i]=active;mask&=~bit;
   if(l[98]==14)t=0;
 }else fnActive[i]=held[i]=0;
 const uint8_t *g=l+104;
 if(capture)gyroStats[i][5]=0;
 else if(g[0]!=92||!g[14]||(g[14]==1&&triggerDown)||(g[14]==2&&(s->buttons&32))||(g[14]==3&&fnActive[i])||
    (g[14]>=4&&g[14]<=7&&(s->imuOK&128)&&
     (!!(touchDown[i]&(1u<<((g[14]-4)/2)))!=(g[14]&1))))
    gyroPlan(i,s,c,p,&x,&y,index,plan);
 else gyroStats[i][5]=0;
 l=db.layer[index+fnActive[i]];
 if(touch&1)emit(l[94],r,!(prevMask[i]&(1u<<24)));
 if(touch&2)emit(l[95],r,!(prevMask[i]&(1u<<25)));
 if(l[96])axes[2*i]=axes[2*i+1]=2048;
 int dx=x-128,dy=y-128,ax=dx<0?-dx:dx,ay=dy<0?-dy:dy;
 if(l[96]!=3)cursorStop(i);
 if(ringActive(l,dx,dy))mask|=1u<<22;
 if(capture==1){cursorStop(i);axisRef[2*i]=axisRef[2*i+1]=128;}
 else if(!l[96]){
    r[2+2*i]=x;r[3+2*i]=y;
    for(int j=0;j<2;j++){
       int k=i*2+j,base=j?initialY:initialX;
       int v=((j?s->y:s->x)<<4)|((s->fine>>(4*j))&15);
       if(!radialOn)axes[k]=precise(v,p[10+j],c[j*2],c[j*2+1],p,1<<j);
       axisRef[k]=base;
    }
 }
 else if(l[96]==3){
    cursorInput(i,index+fnActive[i],l[100],dx,dy);
 }else if(ax>40||ay>40){
    int dir=ax>ay?(dx>0?2:6):(dy>0?4:0);
    if(l[96]==2&&ax*5>ay*2&&ay*5>ax*2)dir=dx>0?(dy>0?3:1):(dy>0?5:7);
    mask|=1u<<(14+dir);
 }
 if(r[6+i]!=255)r[6+i]=(l[52]||l[53]||l[54])?0:t;
 // Skip empty runs; a ring-only mapping previously visited 23 positions.
 for(uint32_t bits=mask,k=0;bits;bits>>=1,k++){
    while(!(bits&15)){bits>>=4;k+=4;}
    while(!(bits&1)){bits>>=1;k++;}
    uint8_t *m=l+k*4;int edge=!(prevMask[i]&(1u<<k));
    if(edge)pressed[i][k]=ticks;
    if(m[3]&&m[3]<=30){
        static uint32_t phaseTick[2],known[2],off[2];
        static uint8_t frequency[2][24];
        unsigned bit=1u<<k;
        if(phaseTick[i]!=ticks){known[i]=0;phaseTick[i]=ticks;}
        if(edge||!(known[i]&bit)||frequency[i][k]!=m[3]){
          uint32_t phase=(ticks-pressed[i][k])*m[3]*2/1600;
          known[i]|=bit;frequency[i][k]=m[3];
          off[i]=(off[i]&~bit)|((phase&1)?bit:0);
        }
        if(off[i]&bit){wheelEdges[i]|=1u<<k;continue;}
        if(wheelEdges[i]&(1u<<k))edge=1;
        wheelEdges[i]&=~(1u<<k);
    }
    for(int j=0;j<3;j++)if(m[j])emit(m[j]==255&&k<7?p[k]:m[j],r,edge);
 }
 prevMask[i]=mask|(touch<<24);
}



// Mix after both hands have produced their base reports. Bytes 117-124:
// target, gate, max cursor speed / 100, threshold %, up/down/left/right.
PAD_RAM static void routeMotion(uint8_t *r){
 static uint32_t last;
 static int residual[2][2];
 static uint8_t prev[2],bank[2];
 unsigned dt=ticks-last;last=ticks;
 if(dt>32)dt=1;
 for(int i=0;i<2;i++){
   int index=i*8+db.global[i]*2;
   const uint8_t *g=db.layer[index]+104;
   int target=g[13],active=gyroStats[i][5]&&g[0]==92&&g[1];
   if(!active||bank[i]!=index||target!=3)residual[i][0]=residual[i][1]=0;
   if(!active||bank[i]!=index||target!=4)prev[i]=0;
   bank[i]=index;
   if(!active||!target)continue;
   int x=gyroStats[i][3]-128,y=gyroStats[i][4]-128;
   if(target<=2){
     int k=target*2;
     r[k]=limit(r[k]+x);r[k+1]=limit(r[k+1]+y);
   }else if(target==3){
     for(int j=0;j<2;j++){
       int n=residual[i][j]+(j?y:x)*(g[15]?g[15]:12)*(int)dt;
       int v=(int8_t)mouse[2+j]+n/2032;
       residual[i][j]=n%2032;
       mouse[2+j]=v>127?127:v< -127?-127:v;
     }
   }else if(target==4){
     int threshold=g[16]?(g[16]*127+99)/100:32;
     int bits=(y<=-threshold)|((y>=threshold)<<1)|((x<=-threshold)<<2)|((x>=threshold)<<3);
     for(int j=0;j<4;j++)if(bits&(1<<j))emit(g[17+j],r,!(prev[i]&(1<<j)));
     prev[i]=bits;
   }
 }
}
