#pragma once
#include <stdint.h>
#include <string.h>
#include "common.h"
#include "usb0hw.h"
#include "ctb.h"
#include "usb_desc.h"
#include "pad_config.h"

#define DEF_USBD_HS_PACK_SIZE 64
#define MS1_TO_SYSTEM_TIME(ms) (((uint32_t)(ms)*8u)/5u)
#define DelayUs delay_us
extern volatile uint8_t USBHS_DevEnumStatus, UploadPoint_Busy;
extern uint8_t USBHS_EP2_Tx_Buf[64];
void usbAttach(void);
void usbDetach(void);
void usbResetQueues(void);
void usbSubmitGame(unsigned length);
void usbSubmitAux(unsigned length);
void GameComplete(void);
void PadInit(void);
void PadPoll(void);
void ReceiverPoll(void);
void padTimer(void);
void boardInit(void);
void startTimer(void);
uint32_t padTicks(void);
void boardUid(uint8_t uid[6]);
void boardSensors(int enable);
void boardIdle(void);
void boardAxes(uint16_t out[3]);
int EEPROM_READ(uint32_t offset,void *buf,unsigned len);
int EEPROM_ERASE(uint32_t offset,unsigned len);
int EEPROM_WRITE(uint32_t offset,const void *buf,unsigned len);
#include "pins.h"
static inline int pairPressed(void){return !gpio_get_level(PAIR_PIN);}
static inline void setLeds(int r,int g,int b){
    if(r)gpio_set_high_level(RED_PIN);else gpio_set_low_level(RED_PIN);
    if(g)gpio_set_high_level(GREEN_PIN);else gpio_set_low_level(GREEN_PIN);
    if(b)gpio_set_high_level(BLUE_PIN);else gpio_set_low_level(BLUE_PIN);
}
static inline void boardKeys(uint32_t *a,uint32_t *b){
    decodeKeys(reg_gpio_pg_in,reg_gpio_pf_in,a,b);
}
static inline uint32_t boardWakePins(void){
    uint32_t a,b;boardKeys(&a,&b);return ~b;
}
