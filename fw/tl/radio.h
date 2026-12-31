#pragma once
#include <stdint.h>
void radioInit(void);
void radioPoll(void);
#ifdef PAD_TX
extern volatile uint8_t txBusy,ackAttempts,ackReplies;
extern volatile int adjust;
extern uint8_t TxBuf[128];
int rf_tx_start(uint8_t *msg);
int radioAbort(void);
#endif
