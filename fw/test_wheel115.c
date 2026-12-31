#define main priorMain
#include "test_merge.c"
#undef main
#ifdef NDEBUG
#error assertions required
#endif
static uint8_t r[8],view[48];
static PadFrame f={.x=128,.y=128,.imuOK=129};
static void run(unsigned dt){
 ticks+=dt;memset(r,0,8);memset(kb,0,8);memset(mouse,0,5);r[2]=r[3]=128;
 apply(0,&f,r,(const uint8_t*)config);PadGetFeature(12,view);
}
int main(void){
 PadInit();uint8_t *w=db.wheels[0];
 int ns[]={4,6,8,12,16};
 for(int i=0;i<5;i++){
   int n=ns[i];assert(sector(0,-120,n,0,20)==1&&sector(0,120,n,0,20)==1+n/2);
   assert(!sector(4,3,n,0,30));
 }
 uint8_t b[48]={4,80,1,2,25,0,1,8,0,1,20,100,0,2,0,1,0};
 b[6+22]=10;b[6+23]=36;b[6+24]=160;PadSetFeature(b);
 assert(!w[0]);memset(b+6,0,32);b[5]=1;PadSetFeature(b);
 b[5]=2;PadSetFeature(b);assert(w[0]==1&&w[22]==10);
 f.buttons=1;f.x=255;run(1);
 assert(view[4]==1&&view[5]==3&&r[2]==128&&!r[0]&&!r[1]);
 f.buttons=0;run(2);assert(!view[4]&&r[1]==2&&kb[2]==4&&mouse[1]==1);
 run(64);assert(!r[1]&&!kb[2]&&!mouse[1]);
 f.buttons=1;run(1);f.x=128;run(1);f.buttons=0;run(1);assert(!r[1]);
 w[0]=15;w[2]=1;touchDown[0]=1;run(1);assert(!view[5]);
 f.imu[0]=6;run(2);assert(view[5]==3);
 w[3]=0;touchDown[0]=0;run(1);assert(r[1]==2);
 run(65);w[2]=2;touchDown[0]=1;run(1);assert(!view[4]);
 f.imu[6]=12;f.imu[7]=208; // 3280 LSB = 100 degrees/s
 for(int j=0;j<20;j++)run(8);
 assert(wheels[0].x/250000==64&&wheels[0].choice==3&&!view[4]);
 touchDown[0]=0;run(1);assert(r[1]==2);run(65);
 w[2]=0;w[6]=2;touchDown[0]=1;f.x=255;run(1);assert(!r[1]);
 f.buttons=2;run(1);assert(r[1]==2&&!r[0]);
 wheelCancel(0);f.buttons=0;w[6]=1;w[10]=10;run(1);assert(!r[1]);
 run(16);assert(r[1]==2);run(65);assert(!r[1]);
 db.global[0]=2;run(1);assert(!wheels[0].page&&!view[4]);
 puts("PASS wheel: atomic pages, trigger capture, stick, tilt, gyro cursor, display toggle, chords, FN-safe cancellation, dwell and confirmation");
}