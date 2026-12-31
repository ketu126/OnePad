#define main previous_main
#include "test_merge.c"
#undef main
#ifdef NDEBUG
#error Assertions required
#endif
int main(void){
 defaults();
 uint8_t page[32]={113,3,8,0,20,16,35,24,50,80,65,70,82,90,100,100,
                   0,5,30,40,60,20,90,30,120,40,150,50,180,60};
 uint8_t cmd[48]={4,80,1,2,17,0},out[48];
 memcpy(cmd+6,page,32);
 PadSetFeature(cmd);cmd[3]=1;PadSetFeature(cmd);PadGetFeature(4,out);
 assert(out[47]==24&&out[4]==17&&!memcmp(page,out+6,32));
 cmd[3]=2;cmd[10]=8;PadSetFeature(cmd);
 assert(!memcmp(db.curves[0],page,32));
 cmd[10]=20;cmd[4]=24;PadSetFeature(cmd);
 assert(!memcmp(db.curves[7],page,32)&&!db.curves[1][1]);
 const uint8_t *cfg=(const uint8_t*)config;
 PadFrame f={.x=192,.y=128,.trigger=35},right={.x=128,.y=128,.trigger=64};
 uint8_t r[8]={0};
 apply(0,&f,r,cfg);
 assert(r[2]>=229&&r[2]<=231&&r[3]==128);
 db.global[0]=1;apply(0,&f,r,cfg);assert(r[2]>=191&&r[2]<=193);
 db.global[0]=0;
 for(int j=0;j<7;j++){
   assert(curve7(page+2,page[2+j*2]*100,100,2048)==page[3+j*2]*2048);
   assert(curve7(page+16,page[16+j*2]*10,10,1)==page[17+j*2]);
 }
 assert(curve7(page+16,450,10,1)==30&&curve7(page+16,2000,10,1)==60);
 uint8_t preset[]={92,1,10,30,10,50,5,20,0,0,100,2,0};
 memcpy(db.layer[0]+104,preset,sizeof preset);
 f.imuOK=1;f.imu[10]=3;f.imu[11]=216;
 int x=128,y=128;gyroMap(0,&f,db.global+2,cfg,&x,&y);
 assert(gyroStats[0][2]==40&&x==188);
 f.imuOK=0;db.layer[0][0]=18;db.layer[8][0]=17;
 for(int left=0;left<2;left++)for(int rt=0;rt<2;rt++){
   memset(r,0,8);f.buttons=left;right.buttons=rt;
   apply(0,&f,r,cfg);apply(1,&right,r,cfg+16);
   assert(r[6]==(rt?255:35)&&r[7]==(left?255:64));
 }
 uint8_t base[48]={2,80,1};
 memcpy(base+3,cfg,32);base[3]=18;PadSetFeature(base);
 db.layer[0][0]=255;memset(r,0,8);f.buttons=1;apply(0,&f,r,cfg);
 assert(r[7]==255);
 puts("PASS V1.11 curve pages, validation, stick, gyro, bank isolation and cross triggers");
}
