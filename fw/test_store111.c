#define TEST_EEPROM
#include <stdint.h>
#include <string.h>
static uint8_t eeprom[16384];
#define EEPROM_ERASE(addr,len) (memset(eeprom+(addr),255,len),0)
#define EEPROM_READ(addr,buf,len) (memcpy(buf,eeprom+(addr),len),0)
#define EEPROM_WRITE(addr,buf,len) (memcpy(eeprom+(addr),buf,len),0)
#define main previous_main
#include "test_merge.c"
#undef main
int main(void){
 defaults();
 db.signature=0x3744504f;db.generation=2;
 db.layer[6][88]=38;db.global[0]=3;db.peer[0][3]=91;
 memcpy(db.base,(const void *)config,32);
 unsigned length=2132;
 assert((uint8_t*)db.curves-(uint8_t*)&db==length);
 uint32_t h=hashBytes(&db,length);
 memcpy(eeprom+8192,&db,length);memcpy(eeprom+8192+length,&h,4);
 restore();
 assert(db.generation==2&&db.layer[6][88]==38&&db.global[0]==3&&db.peer[0][3]==91);
 assert(db.curves[0][0]==0&&db.signature==0x3944504f);
 uint8_t a[32]={113,3,8,0,20,16,35,24,50,80,65,70,82,90,100,100,
                0,5,30,40,60,20,90,30,120,40,150,50,180,60};
 for(int i=0;i<8;i++){memcpy(db.curves[i],a,32);db.curves[i][3]=i;}
 db.layer[7][0]=18;requestSave=1;flush();assert(saveState==2);
 restore();assert(db.generation==3&&db.layer[7][0]==18);
 for(int i=0;i<8;i++){a[3]=i;assert(!memcmp(a,db.curves[i],32));}
 db.curves[3][3]=99;requestSave=1;flush();restore();assert(db.generation==4&&db.curves[3][3]==99);
 eeprom[8192+length+1]^=1;restore();assert(db.generation==3&&db.curves[3][3]==3);
 // V1.14 layout ends at the start of the wheel extension.
 memset(eeprom,255,sizeof eeprom);db.signature=0x3844504f;db.generation=6;
 length=(uint8_t*)db.wheels-(uint8_t*)&db;
 h=hashBytes(&db,length);memcpy(eeprom+8192,&db,length);memcpy(eeprom+8192+length,&h,4);
 restore();assert(db.generation==6&&!db.wheels[0][0]&&db.layer[7][0]==18);
 db.wheels[15][0]=16;db.wheels[15][1]=8;db.wheels[15][63]=150;
 requestSave=1;flush();restore();assert(db.wheels[15][63]==150&&db.generation==7);
 puts("PASS legacy migration, dual slot persistence, all eight pages and CRC fallback");
}
