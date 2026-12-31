#define main previous_main
#include "test_merge.c"
#undef main
#ifdef NDEBUG
#error assertions needed
#endif
static uint32_t randomSeed=1936;
static unsigned nextRandom(void){randomSeed=randomSeed*1664525u+1013904223u;return randomSeed;}
int main(void){
 defaults();
 uint8_t cmd[48]={4,80,1,2,17,0,113,3,8,0,20,16,35,24,50,80,65,70,82,90,100,100,
                   0,5,30,40,60,20,90,30,120,40,150,50,180,60};
 uint8_t *v=cmd+8;
 for(int t=0;t<250;t++){
   if(t){
     int prev=0;
     for(int j=0;j<7;j++){
       int end=j==6?100:prev+1+nextRandom()%(94+j-prev);
       v[2*j]=end;v[2*j+1]=nextRandom()%101;prev=end;
     }
   }
   PadSetFeature(cmd);
   const CurvePlan *plan=curvePlan(0);
   assert(!memcmp(plan->bytes,cmd+6,32));
   for(int x=0;x<=10001;x++){
     int old=x<v[0]*100?x*v[1]*2048/(v[0]*10000):curve7(v,x,100,2048)/100;
     assert(stick7(plan,x)==old);
   }
 }
 for(unsigned j=0;j<256;j++){
   unsigned n=0;for(int k=0;k<8;k++)n+=(j>>k)&1;
   assert(countChanges(j)==n);
 }
 uint8_t preset[]={92,1,10,30,10,50,5,20,0,0,100,2,0};
 memcpy(db.layer[0]+104,preset,sizeof preset);
 PadFrame f={.imuOK=1,.x=128,.y=128};
 int x=128,y=128;
 for(unsigned n=0;n<65536;n++){
   f.imu[10]=n>>8;f.imu[11]=n;
   for(int j=0;j<2;j++){
     x=y=128;
     gyroMap(0,&f,db.global+2,(const uint8_t*)config,&x,&y);
     int speed=(int16_t)n*25/82;if(speed<0)speed=-speed;
     assert(gyroStats[0][2]==curve7(cmd+22,speed,10,1));
   }
 }
 f.imu[10]=3;f.imu[11]=216;
 for(int n=0;n<2;n++){
   cmd[25]=n?51:11;PadSetFeature(cmd);x=y=128;
   gyroMap(0,&f,db.global+2,(const uint8_t*)config,&x,&y);
   assert(gyroStats[0][2]==cmd[25]);
 }
 uint8_t a[48],clear[48]={4,80,1,177};
 recordTime(7800);recordTime(7801);recordSave(124800);
 PadGetFeature(11,a);
 assert(a[3]==172&&counter(a+4)==2&&counter(a+8)==15601&&counter(a+16)==7801&&counter(a+20)==1);
 assert(counter(a+28)==124800&&counter(a+36)==1&&counter(a+40)==62400000);
 PadSetFeature(clear);PadGetFeature(11,a);assert(!counter(a+4));
 recordTime(500);workTime.lo=0xfffffff0;recordTime(8000);
 PadGetFeature(11,a);assert(counter(a+12)==1&&counter(a+20)==1);
 lastActivity=0xffffff00u;activitySeen=1;ticks=250;PadGetFeature(11,a);assert(a[44]);
 ticks=1000;PadGetFeature(11,a);assert(!a[44]);
 puts("PASS V1.12 2500500 stick comparisons, gyro cache, RF masks, timing/reset/wrap");
}
