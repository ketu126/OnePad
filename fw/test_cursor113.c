#include <stdint.h>
static uint8_t opAuxBusy,opAux[8],R8_U2EP3_TX_CTRL;
static uint16_t R16_U2EP3_T_LEN;
#define PAD_CURSOR_TEST
#define main oldmain
#include "test_merge.c"
#undef main
static int sample(int dx,int dy,int axis){
 PadFrame f={.x=128+dx,.y=128+dy};uint8_t r[8]={0};
 memset(mouse,0,sizeof mouse);mouse[0]=6;opAuxBusy=0;
 apply(0,&f,r,(const uint8_t*)config);sendAux(1);
 return opAuxBusy&&opAux[0]==6?(int8_t)opAux[2+axis]:0;
}
int main(void){
 PadInit();kb[0]=5;
 uint8_t *l=db.layer[0];l[96]=3;
 for(int speed=0;speed<=24;speed++){
  l[100]=speed;
  for(int d=-128;d<=127;d++){
   assert(!sample(0,0,0));
   int sum=0;
   for(int t=0;t<127;t++)sum+=sample(d,-1,0);
   assert(sum==(d==-128?-127:d)*speed);
  }
 }
 l[100]=1;sample(0,0,0);
 for(int t=0;t<126;t++)assert(!sample(0,-1,1));
 assert(sample(0,-1,1)==-1);
 for(int t=0;t<126;t++)assert(!sample(1,0,0));
 assert(!sample(-1,0,0));assert(!sample(1,0,0));
 l[100]=6;assert(!sample(20,0,0));
 opAuxBusy=1;sendAux(1);assert(cursor[0].carry[0]==120);
 opAuxBusy=0;sendAux(0);assert(cursor[0].carry[0]==120);
 kb[2]=4;assert(!sample(20,0,0));assert(opAux[0]==5);
 assert(sample(20,0,0)==1);kb[2]=0;sample(0,0,0);
 sample(20,0,0);l[96]=0;sample(20,0,0);l[96]=3;
 assert(!sample(20,0,0));
 l[98]=1;db.layer[1][96]=3;db.layer[1][100]=6;
 PadFrame f={.buttons=1,.x=148,.y=128};uint8_t r[8]={0};
 apply(0,&f,r,(const uint8_t*)config);assert(!cursor[0].carry[0]);
 cursorInput(1,8,6,-20,0);cursorMix();cursorMix();assert(mouse[2]==0);
 cursorStop(1);sample(0,0,0);
 config[7]=10;for(int t=0;t<200;t++)assert(!sample(10,0,0));
 puts("PASS cursor: all 256 axis codes x speeds 0..24, Y, reverse, dead zone, FN, dual, busy, keyboard");
}
