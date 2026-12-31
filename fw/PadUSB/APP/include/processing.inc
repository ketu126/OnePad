#include "pad_config.h"
// Feature 2: ID, magic, version, two 16-byte profiles. Feature 3: two raw frames.
static volatile uint8_t config[32]={1,2,3,4,5,6,7,0,100,0,128,128,0,255,0,0,
    9,10,11,12,13,14,15,0,100,0,128,128,0,255,0,0};
#include "store.inc"
static volatile uint8_t telemetry[2][40], published;
static volatile uint8_t imuDiag[4];
static uint32_t ticks;
static volatile uint32_t scanClock;
static volatile uint32_t imuReads[2],rawScans[2],arrivals[2],discarded[2],underRuns;
static uint16_t axes[4];
static volatile uint16_t adcLive[4];
static uint8_t axisRef[4];
static volatile uint32_t usbCount,inputCount[2];
static volatile uint8_t gyroStats[2][6];
// Peak gaps since boot, in 125 us timer ticks. Idle gaps include disconnects.
static volatile uint32_t gapMax[3],lastEvent[3],seqLoss[2],queueFull[2],burstSize[2];
static volatile uint8_t eventSeen[3];
static volatile uint32_t longGap[3],rxPackets[2];
// RF callback owns link counters. Foreground owns recovered[].
static volatile uint32_t crcErrors,rxRetries,peakLoss[2],recovered[2],ackSent[2],ackOK[2];
static volatile int8_t signalDb[2];
static volatile uint8_t resetBaseline[2];
PAD_RAM void RadioError(int retry){if(retry)rxRetries++;else crcErrors++;}
PAD_RAM void RadioSignal(unsigned side,int8_t dbm){if(side<2)signalDb[side]=dbm;}
PAD_RAM static void eventTime(unsigned channel,uint32_t now){
 uint32_t gap=now-lastEvent[channel];
 if(channel<2)rxPackets[channel]++;
 if(eventSeen[channel]&&gap>40)longGap[channel]++;
 if(eventSeen[channel]&&gap>gapMax[channel])gapMax[channel]=gap;
 eventSeen[channel]=1;lastEvent[channel]=now;
}
#include "timing.inc"
void PadGetFeature(uint8_t id,uint8_t *out){
    memset(out,0,FEATURE_LEN);
    out[0]=id;out[1]=0x50;out[2]=1;
#ifndef OP_ROLE
#define OP_ROLE 0
#endif
    out[46]=OP_ROLE;out[45]=opMode;out[47]=24;
    if(id==12){
       out[3]=0xd5;
       for(unsigned i=0;i<2;i++){
         unsigned k=wheelView[i][0];
         if(!k||k>16)continue;
         const uint8_t *w=db.wheels[k-1];
         if(!w[3])continue;
         out[4]=k;out[5]=wheelView[i][1];out[6]=w[1];
         out[7]=wheelView[i][2];out[8]=wheelView[i][3];
         for(int j=0;j<16;j++){out[9+j]=w[16+j*3];out[25+j]=w[64+j];}
         break;
       }
       return;
    }
    if(id==11){timingReport(out);return;}
    if(id==10){
       out[3]=0xa9;
       uint32_t data[]={crcErrors,rxRetries,peakLoss[0],peakLoss[1],recovered[0],recovered[1],
                        ackSent[0],ackSent[1],ackOK[0],ackOK[1]};
       memcpy(out+4,data,sizeof data);
       out[44]=signalDb[0];out[45]=signalDb[1];return;
    }
    if(id==9){
       uint32_t data[]={gapMax[0],gapMax[1],gapMax[2],seqLoss[0],seqLoss[1],queueFull[0],queueFull[1],burstSize[0],burstSize[1],longGap[2]};
       out[3]=0xa8;
       for(int i=0;i<2;i++){
          data[7+i]|=(rxPackets[i]<<16)|((longGap[i]&255)<<8);
          data[5+i]=(queueFull[i]&0xffffff)|((longGap[i]&0xff00)<<16);
       }
       memcpy(out+4,data,sizeof data);return;
    }
        if(id==8){
        uint32_t data[]={ticks,rawScans[0],rawScans[1],imuReads[0],imuReads[1],
                         arrivals[0],arrivals[1],discarded[0],discarded[1]};
#ifdef PAD_TX
        extern volatile uint32_t adcScans;
        extern uint32_t spiSamples;
        data[OP_ROLE]=adcScans;data[2+OP_ROLE]=spiSamples;
#endif
        memcpy(out+4,data,sizeof data);
        memcpy(out+40,(const void*)imuDiag,4);out[44]=0x98;
#ifdef PAD_TX
        extern uint8_t imuId,imuPath;
        out[40+2*(OP_ROLE-1)]=imuId;out[41+2*(OP_ROLE-1)]=imuPath;
#endif
        // Feature 8 only: paths occupy low nibbles. Preserve the 16-bit
        // empty-on-completion counter instead of overwriting it with IMU IDs.
        uint16_t empty=underRuns;
        out[41]=(out[41]&15)|(empty<<4);
        out[43]=(out[43]&15)|(empty&0xf0);
        out[44]=0x99;out[45]=empty>>8;
        return;
    }
    if(id==7){
        extern uint8_t HID_Report_Buffer[];
        uint32_t counters[]={usbCount,inputCount[0],inputCount[1],ticks};
        memcpy(out+24,counters,sizeof counters);
#ifndef PAD_HOST_TEST
        out[40]=usb0hw_get_speed()==USB0_SPEED_HIGH;
#endif
        out[41]=db.global[29];uint16_t low[2]={imuReads[0],imuReads[1]};memcpy(out+42,low,4);
#ifdef PAD_TX
        extern uint32_t spiSamples;
        memcpy(out+42+2*(OP_ROLE-1),&spiSamples,2);
#endif
        out[3]=db.global[22];memcpy(out+4,HID_Report_Buffer+1,8);for(int i=0;i<12;i++)out[12+i]=gyroStats[i/6][i%6];return;
    }
    if(id==4){
        out[3]=saveState;out[4]=selected;out[5]=block;
        if(selected<16||selected>=25||!block)memcpy(out+6,selectedData()+block*32,32);
        if(selected==16&&!block)out[28]=pendingMode;
        out[38]=cal[0];out[39]=cal[1];out[40]=pairing;
        out[41]=fnActive[0];out[42]=fnActive[1];out[43]=progressCal[0];out[44]=progressCal[1];return;
    }
    if(id==2)memcpy(out+35,(const void*)adcLive,8);
    out[43]=extraKeys[0];out[44]=extraKeys[1];
    uint8_t page=published;
    for(int i=0;i<(id==2?32:40);i++) out[3+i]=id==2?config[i]:telemetry[page][i];
}
void PadSetFeature(const uint8_t *src){
    if(src[0]==4 && src[1]==80 && src[2]==1 && src[3]==0xb1){
        timingReset=1;
       for(int i=0;i<3;i++){gapMax[i]=0;eventSeen[i]=0;longGap[i]=0;}
       crcErrors=rxRetries=0;
       for(int i=0;i<2;i++){
          seqLoss[i]=queueFull[i]=burstSize[i]=peakLoss[i]=recovered[i]=0;
          ackSent[i]=ackOK[i]=signalDb[i]=0;resetBaseline[i]=1;
       }
       return;
    }
    if(src[0]==4 && src[1]==80 && src[2]==1){advanced(src);return;}
    if(src[0]!=2 || src[1]!=0x50 || src[2]!=1) return;
    for(int i=0;i<2;i++){
        const uint8_t *p=src+3+i*16;
        for(int k=0;k<7;k++) if(p[k]>18) return;
        if(p[7]>50 || p[8]<10 || p[8]>200 || p[9]>3 || p[10]<16 || p[10]>239 ||
           p[11]<16 || p[11]>239 || (p[12]+10>p[13] && p[13]+10>p[12]) || p[14]>3 || p[15]>100) return;
    }
    for(int i=0;i<32;i++) config[i]=src[3+i];
}
static int limit(int v){return v<0?0:v>255?255:v;}
PAD_RAM static int stick(int v,int center,const uint8_t *p,int mask){
    int d=v-center, a=d<0?-d:d, span=d<0?center:255-center;
    int dead=span*p[7]/100;
    if(a<=dead) return 128;
    int neg=(d<0)^!!(p[9]&mask);
    int extent=neg?128:127;
    int x=(a-dead)*extent/(span-dead);
    if(p[14]&1) x=x*x/extent;
    return limit(128+(neg?-1:1)*x*p[8]/100);
}
PAD_RAM static int precise(int v,int center,int lo,int hi,const uint8_t *p,int bit){
 int mid=center*16;
 int d=v-mid,span=d<0?mid-lo*16:hi*16+15-mid;
 if(span<=0)return 2048;
 int dead=span*p[7]/100,a=d<0?-d:d;
 if(a<=dead)return 2048;
 int neg=(d<0)^!!(p[9]&bit),max=neg?2048:2047;
 int z=(a-dead)*max/(span-dead);
 if(z>max)z=max;
 if(p[14]&1)z=z*z/max;
 z=z*p[8]/100;if(z>max)z=max;
 return 2048+(neg?-z:z);
}
// Native mode never projects onto a circle or a square. At full travel
// preserve both calibrated components independently, including diagonals.
// Piecewise linear interpolation using scaled integers (no floating point in the report loop).
PAD_RAM static int curve7(const uint8_t *p,int x,int unit,int factor){
 if(x<=p[0]*unit)return p[1]*factor;
 for(int j=2;j<14;j+=2)if(x<=p[j]*unit){
   int span=(p[j]-p[j-2])*unit;
   if(span<=0)return p[j]*factor;
   int b=x-p[j-2]*unit;
   return ((p[j-1]*(span-b)+p[j+1]*b)*factor+span/2)/span;
 }
 return p[13]*factor;
}
// Keep the active copy stable until the next processing pass. All coefficients
// use the same fixed point units and rounding as V1.11. Bound: 2048005000.
typedef struct {int end,slope,bias,divisor;} Segment;
typedef struct {
 uint8_t bytes[32],valid;
 uint32_t version;
 Segment segment[7];
} CurvePlan;
static CurvePlan plans[8];
PAD_RAM static CurvePlan *curvePlan(unsigned bank){
 CurvePlan *plan=plans+bank;
 uint32_t rev=curveVersion[bank];
 if(plan->valid&&plan->version==rev)return plan;
 uint8_t *p=plan->bytes;
 do{
   rev=curveVersion[bank];
   __asm__ volatile("":::"memory");
   memcpy(p,db.curves[bank],32);
   __asm__ volatile("":::"memory");
 }while(rev!=curveVersion[bank]);
 if(p[1]&1){
   int x=0,y=0;
   for(int j=0;j<7;j++){
     int end=p[2+2*j]*100,v=p[3+2*j],span=end-x;
     Segment *s=plan->segment+j;
     s->end=end;s->slope=(v-y)*2048;
     s->bias=(y*end-v*x)*2048+(j?span/2:0);
     s->divisor=span*100;
     x=end;y=v;
   }
 }
 plan->version=rev;plan->valid=1;return plan;
}
static inline int stick7(const CurvePlan *plan,int x){
 const Segment *s=plan->segment;
 if(x>10000)return plan->bytes[15]*2048/100;
 // Binary search the seven intervals, including the origin-to-first segment.
 if(x>s[3].end)s+=4;
 if(x>s[1].end)s+=2;
 if(x>s->end)s++;
 return (s->bias+s->slope*x)/s->divisor;
}
PAD_RAM static void radialPlan(int i,const PadFrame *s,const uint8_t *p,const uint8_t *c,const uint8_t *l,const CurvePlan *plan){
 int a[2];
 for(int j=0;j<2;j++){
    int mid=p[10+j]*16,v=((j?s->y:s->x)*16+((s->fine>>(4*j))&15))-mid;
    int span=v<0?mid-c[2*j]*16:c[2*j+1]*16+15-mid;
    int n=span>0?v*2048/span:0;
    a[j]=(p[9]&(1<<j))?-n:n;
    if(a[j]>2048)a[j]=2048;if(a[j]<-2048)a[j]=-2048;
 }
 const uint8_t *curve=plan->bytes;
 int custom=curve[1]&1;
 int native=!l[101]||(l[103]&128);
 if(!custom && native && l[101]==1 && !l[102] && (l[103]&127)==50 && p[8]==100){
    for(int j=0;j<2;j++)axes[2*i+j]=a[j]>=2048?4095:2048+a[j];
    return;
 }
 int sq=a[0]*a[0]+a[1]*a[1],r=0;
 for(int bit=2048;bit;bit>>=1){int t=r|bit;if(t*t<=sq)r=t;}
 if(native && r>2048)r=2048;
 int u;
 if(custom){
   int x=(r*10000+1024)/2048;
   u=stick7(plan,x);
 }
 else{
 int low=(l[101]-1)*2048/100,high=2048-l[102]*2048/100;
 u=r<=low?0:r>=high?2048:(r-low)*2048/(high-low);
 u+=((l[103]&127)-50)*u*(2048-u)/102400;
 u=u*p[8]/100;if(u>2048)u=2048;
 }
 for(int j=0;j<2;j++){
    int z=r?a[j]*u/r:0;
    if(z< -2048)z=-2048;
    axes[2*i+j]=z>=2048?4095:2048+z;
 }
}
#ifdef PAD_HOST_TEST
static void radial(int i,const PadFrame *s,const uint8_t *p,const uint8_t *c,const uint8_t *l){
 radialPlan(i,s,p,c,l,curvePlan(i*4+db.global[i]));
}
#endif
#include "engine.inc"

