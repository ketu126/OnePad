#pragma once
#include <stdint.h>
// C1T371A20 V1.4. Bit positions below are the original OnePad logical inputs.
#define PAIR_PIN GPIO_PF7
#define RED_PIN GPIO_PC7
#define GREEN_PIN GPIO_PC4
#define BLUE_PIN GPIO_PC6
#define STICK_X ADC1_GPIO_PB4P
#define STICK_Y ADC1_GPIO_PB5P
#define TRIGGER ADC1_GPIO_PB6P
#define IMU_CS GPIO_FC_PE0
#define IMU_SCK GPIO_FC_PE1
#define IMU_MOSI GPIO_FC_PE2
#define IMU_MISO GPIO_FC_PE3
#define TOUCH_CHANNELS (CTB_CHANNEL_0|CTB_CHANNEL_1)
// PG0..7: up/A, down/B, left/X, right/Y, shoulder, trigger, stick, View/Menu.
// PF2..7: back4, back5, wheel up, wheel down, Home/Share, pair.
static inline void decodeKeys(uint8_t g,uint8_t f,uint32_t *a,uint32_t *b){
    uint32_t down=(uint8_t)~f;
    *a=((down>>5)&1)|((down&16)<<2);
    *b=(uint8_t)~g|((down&12)<<18)|((down&64)<<13)|((down&128)<<11);
}
static inline uint16_t normalizedAxis(int mv){
    return mv<=0?0:mv>=3300?4095:(mv*4095+1650)/3300;
}
