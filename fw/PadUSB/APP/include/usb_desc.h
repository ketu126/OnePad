#pragma once
#include <stdint.h>
extern uint8_t opMode,opDev[18],opCfg[80],opOther[80],opAux[64];
extern volatile uint8_t opAuxBusy;
extern const uint8_t opOS[18],opCompat[40];
void opDescriptors(uint8_t);
const uint8_t *opReport(uint16_t,uint16_t *);
extern const uint8_t MyLangDescr[],MyManuInfo[],MyProdInfo[],MySerNumInfo[],MyQuaDesc[],MyBOSDesc[];
