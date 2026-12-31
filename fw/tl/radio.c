#include "port.h"
#include "radio.h"
#include "link.h"
#include "lib/include/rf/rf_ble.h"

void RadioError(int retry);
void RadioAck(uint8_t mode,uint8_t bound,uint8_t odr,uint16_t power);
int MakeAck(const uint8_t *msg,uint8_t *reply);
void PadReceive(const uint8_t *msg);
enum { RX_COUNT=4, RX_BYTES=288 };
static uint8_t rx[RX_COUNT*RX_BYTES] __attribute__((aligned(16)));
static uint8_t tx[128] __attribute__((aligned(16)));
static volatile uint32_t started;
static volatile uint8_t inFlight;
static void sendPacket(const uint8_t *p,int listen){
    unsigned n=p[1]+2u;
    uint32_t header=rf_tx_packet_dma_len(n);
    memcpy(tx,&header,4);
    memcpy(tx+4,p,n);
    __asm__ volatile("fence":::"memory");
    inFlight=1;started=stimer_get_tick();
    if(listen)rf_start_stx2rx(tx,stimer_get_tick());
    else rf_start_stx(tx,stimer_get_tick());
}
#ifdef PAD_TX
volatile uint8_t txBusy,ackAttempts,ackReplies;
volatile int adjust;
uint8_t TxBuf[128] __attribute__((aligned(4)));
static uint8_t misses,waiting;
static int previousStep;
static void finishTx(const uint8_t *packet){
    if(waiting){
        if(packet && onepadReply(packet,packet[1]+2u,TxBuf)){
            RadioAck(packet[10],packet[11],packet[13],packet[14]|(packet[15]<<8));
            ackReplies++;misses=0;
            int step=phaseStep(SIDE,packet[12]);
            adjust=step==previousStep?step:0;
            previousStep=adjust?0:step;
        }else{
            misses=misses<250?misses+1:3;
            adjust=recoveryStep(SIDE,misses);
            previousStep=0;
        }
    }
    waiting=inFlight=0;
    txBusy=0;
}
int rf_tx_start(uint8_t *p){
    if(inFlight||!onepadBurst(p,p[1]+2u))return 0;
    waiting=wantsAck(p);
    if(waiting)ackAttempts++;
    sendPacket(p,waiting);
    return 1;
}
int radioAbort(void){
    unsigned key=core_interrupt_disable();
    if(inFlight && rf_receiving_flag()){core_restore_interrupt(key);return 0;}
    if(inFlight){
        rf_set_tx_rx_off_auto_mode();
        rf_clr_irq_status(FLD_RF_IRQ_ALL);
        finishTx(0);
    }
    core_restore_interrupt(key);
    return 1;
}
#else
int8_t gRssi;
static void listenAgain(void){
    inFlight=0;
    rf_start_srx(stimer_get_tick());
}
#endif
_attribute_ram_code_sec_ void rf_irq_handler(void){
    unsigned flags=rf_get_irq_status(FLD_RF_IRQ_ALL);
    rf_clr_irq_status(flags);
    const uint8_t *p=0;
    if(flags&FLD_RF_IRQ_RX){
        uint8_t *raw=rf_get_rx_packet_addr(RX_COUNT,RX_BYTES,rx);
        if(raw[5]<=MAX_AIR_PAYLOAD && rf_ble_packet_length_ok(raw) && rf_ble_packet_crc_ok(raw))p=raw+4;
        else RadioError(0);
    }
#ifdef PAD_TX
    if(!inFlight)return;
    if((flags&(FLD_RF_IRQ_RX|FLD_RF_IRQ_RX_TIMEOUT|FLD_RF_IRQ_FIRST_TIMEOUT))||
       ((flags&FLD_RF_IRQ_TX)&&!waiting))finishTx(p);
#else
    if(p && onepadBurst(p,p[1]+2u)){
        uint8_t reply[16];
        gRssi=(int8_t)p[p[1]+11];
        PadReceive(p);
        if(MakeAck(p,reply)){sendPacket(reply,0);return;}
    }
    listenAgain();
#endif
}
PLIC_ISR_REGISTER(rf_irq_handler,IRQ_ZB_RT)
void radioInit(void){
    // Same baseband startup order as the SDK TL322X D25 RF example.
    rf_n22_dig_init();
    rf_clr_irq_mask(FLD_RF_IRQ_ALL);
    rf_mode_init();
#if OP_RF_MBPS == 2
    rf_set_ble_2M_mode();
#elif OP_RF_MBPS == 4
    rf_modem_rate_mode(RF_48M_MODEM_RATE);
    rf_set_ble_4M_mode();
#else
#error "Set OP_RF_MBPS to 2 or 4 for all three devices"
#endif
    rf_set_crc_config(RF_CRC_CONFIG_DEFAULT_PTR(0));
    rf_set_power_level(RF_POWER_P0p00dBm);
    rf_set_ble_chn(17);
    rf_access_code_comm(0x29417671);
    rf_set_tx_dma(2,128);
    rf_set_rx_dma(rx,RX_COUNT-1,RX_BYTES);
    rf_set_rx_maxlen(MAX_AIR_PAYLOAD+2);
    rf_clr_irq_mask(FLD_RF_IRQ_ALL);
    rf_clr_irq_status(FLD_RF_IRQ_ALL);
    plic_interrupt_enable(IRQ_ZB_RT);
#ifdef PAD_TX
    rf_set_rx_timeout(350);
    rf_set_irq_mask(FLD_RF_IRQ_TX|FLD_RF_IRQ_RX|FLD_RF_IRQ_RX_TIMEOUT|FLD_RF_IRQ_FIRST_TIMEOUT);
#else
    rf_dis_rx_timeout();
    rf_set_irq_mask(FLD_RF_IRQ_RX|FLD_RF_IRQ_TX);
    listenAgain();
#endif
}
void radioPoll(void){
    if(!inFlight||stimer_get_tick()-started<24000u)return;
    unsigned key=core_interrupt_disable();
    if(inFlight && !rf_receiving_flag() && stimer_get_tick()-started>=24000u){
        rf_set_tx_rx_off_auto_mode();
        rf_clr_irq_status(FLD_RF_IRQ_ALL);
        RadioError(1);
#ifdef PAD_TX
        finishTx(0);
#else
        listenAgain();
#endif
    }
    core_restore_interrupt(key);
}

