#pragma once
#include "../PadCommon/touch114.h"
static uint8_t burstBusy;
static int fault;
static void spiSpeed(unsigned div){
    gspi_pin_config_t pins={IMU_SCK,IMU_CS,IMU_MOSI,IMU_MISO,GPIO_NONE_PIN,GPIO_NONE_PIN};
    spi_master_init(GSPI_MODULE,div,SPI_MODE0);
    gspi_set_pin(&pins);
    spi_master_config(GSPI_MODULE,SPI_NORMAL);
    spi_set_tx_dma_config(GSPI_MODULE,DMA3);
    spi_set_master_rx_dma_config(GSPI_MODULE,DMA4);
}
static void spiInit(void){spiSpeed(16);}
static void spiSlow(void){spiSpeed(64);}
static int transfer(uint8_t reg,uint8_t *p,int size){
    uint8_t cmd[4]={reg,0};
    if(size){
        cmd[0]|=0x80;
        fault|=spi_master_write_read(GSPI_MODULE,cmd,1,p,size)!=DRV_API_SUCCESS;
    }else{
        cmd[1]=*p;
        fault|=spi_master_write(GSPI_MODULE,cmd,2)!=DRV_API_SUCCESS;
    }
    return !fault;
}
static int wr(uint8_t r,uint8_t value){return transfer(r,&value,0);}
static void cancelBurst(void){
    if(!burstBusy)return;
    dma_chn_dis(DMA3);dma_chn_dis(DMA4);
    spi_tx_dma_dis(GSPI_MODULE);spi_rx_dma_dis(GSPI_MODULE);
    burstBusy=0;spiInit();
}
static int startBurst(uint8_t *p,unsigned n){
    static unsigned int fifo=0xb0;
    dma_clr_tc_irq_status(DMA_CHN4_IRQ);
    burstBusy=n;
    spi_master_write_read_dma(GSPI_MODULE,(uint8_t*)&fifo,1,p,n);
    return 1;
}
static int finishBurst(void){
    if(!dma_get_tc_irq_status(DMA_CHN4_IRQ)||spi_is_busy(GSPI_MODULE))return 0;
    dma_clr_tc_irq_status(DMA_CHN4_IRQ);
    spi_tx_dma_dis(GSPI_MODULE);spi_rx_dma_dis(GSPI_MODULE);
    __asm__ volatile("fence":::"memory");
    int n=burstBusy;burstBusy=0;return n;
}
// Read CTB channel + 13-bit counter coherently. Limit accepted samples per
// electrode. The touch algorithm expects 12-bit raw values.
static void touchPoll(void){
    static unsigned poll,accepted[2];
    unsigned now=stimer_get_tick();
    if(now-poll<3100)return;
    poll=now;
    unsigned ch=analog_read_reg8(0xad)&15;
    if(ch>1||now-accepted[ch]<22000)return;
    unsigned value=analog_read_reg16(0xa9)&8191;
    if(ch!=(analog_read_reg8(0xad)&15))return;
    accepted[ch]=now;
    touchSample(ch,value>>1);
    if(now-accepted[1-ch]>24u*10000u)touchSample(1-ch,0);
}
