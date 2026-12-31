#define main old_main
#include "test_merge.c"
#undef main
#ifdef NDEBUG
#error Tests must keep assertions
#endif
int main(void){
 defaults();
 uint8_t *p=db.layer[0];
 p[88]=1;p[97]=50;p[92]=80;p[93]=0xa9;
 assert(!ringActive(p,63,0)&&ringActive(p,64,0));
 assert(ringActive(p,101,0)&&!ringActive(p,102,0));
 assert(ringActive(p,60,-60)&&!ringActive(p,-80,-80));
 for(int mode=0;mode<=3;mode++){
  p[96]=mode;
  int travel[]={0,63,64,90,101,102,127,101,64,63,0};
  for(unsigned j=0;j<sizeof travel/sizeof *travel;j++){
   uint8_t r[8]={0};PadFrame f={.x=128+travel[j],.y=128};
   apply(0,&f,r,(const uint8_t*)config);
   assert((r[0]&1)==(travel[j]>=64&&travel[j]<=101));
  }
 }
 p[93]=0;assert(ringActive(p,127,127));
 p[93]=0xa9;p[92]=100;assert(ringActive(p,-128,-128));
 p[97]=0;assert(!ringActive(p,70,0));
 p[97]=80;p[92]=50;assert(!ringActive(p,90,0));
 puts("PASS ring 50..80, release, return, all modes, diagonal, legacy, off");
}
