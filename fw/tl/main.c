#include "port.h"
#include "radio.h"
#ifdef PAD_TX
#include "../PadCommon/transmit.h"
#endif
int main(void){
    PLATFORM_INIT;
    CLOCK_INIT;
    pm_set_dig_ldo(DIG_VOL_1V1_MODE,1000);
    PLL_192M_D25F_96M_HCLK_N22_48M_PCLK_48M_MSPI_48M;
    boardInit();
#ifdef PAD_TX
    handInit();
#endif
    PadInit();
    radioInit();
    startTimer();
    core_interrupt_enable();
    for(;;){
        radioPoll();
#ifdef PAD_TX
        handPoll();
#else
        ReceiverPoll();
#endif
    }
}
