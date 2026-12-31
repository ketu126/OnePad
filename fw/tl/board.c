#include "port.h"

static uint32_t slotBase;
static uint8_t identity[6];
static void key(gpio_pin_e pin){
    gpio_function_en(pin);
    gpio_output_dis(pin);
    gpio_input_en(pin);
    gpio_set_up_down_res(pin,GPIO_PIN_PULLUP_10K);
}
static void led(gpio_pin_e pin){
    gpio_function_en(pin);
    gpio_set_low_level(pin);
    gpio_input_dis(pin);
    gpio_output_en(pin);
}
void boardInit(void){
    key(PAIR_PIN);
    led(RED_PIN);led(GREEN_PIN);led(BLUE_PIN);
#ifdef PAD_TX
    const gpio_pin_e keys[]={GPIO_PG0,GPIO_PG1,GPIO_PG2,GPIO_PG3,GPIO_PG4,GPIO_PG5,
        GPIO_PG6,GPIO_PG7,GPIO_PF2,GPIO_PF3,GPIO_PF4,GPIO_PF5,GPIO_PF6};
    for(unsigned i=0;i<sizeof keys/sizeof keys[0];i++)key(keys[i]);
#endif
    unsigned mid=flash_read_mid_with_device_num(SLAVE0);
    unsigned cap=mid>>16;
    // Only the SPI Flash types supported by the EVK initialization table.
    if(mid==0x146085||mid==0x156085||mid==0x166085||mid==0x1460c8||mid==0x1560c8)
        slotBase=(1u<<cap)-0x8000;
    uint8_t raw[16]={0};
    // Prefer the MCU identity so replacing external flash need not change pairing.
    if(user_get_ieee_addr(0,raw)==IEEE_ADDR_NOT_EXIST)
        flash_read_uid_with_device_num(SLAVE0,0x4b,raw);
    for(unsigned i=0;i<16;i++)identity[i%6]^=raw[i];
    identity[0]=(identity[0]&0xfc)|2;
    identity[5]^=OP_ROLE;
}
// Convert 24 MHz time to the original 1600 Hz clock. Only the foreground
// calls this function. Advance by differences to extend the hardware counter.
uint32_t padTicks(void){
    static uint32_t base,ticks;
    unsigned n=(stimer_get_tick()-base)/15000u;
    base+=n*15000u;ticks+=n;
    return ticks;
}
void boardUid(uint8_t uid[6]){memcpy(uid,identity,6);}
static int inRange(uint32_t off,unsigned n){
    return slotBase&&off>=0x2000&&off<0x4000&&n&&n<=0x4000-off;
}
int EEPROM_READ(uint32_t off,void *buf,unsigned n){
    if(!inRange(off,n))return 1;
    flash_read_page(slotBase+off-0x2000,n,buf);
    return 0;
}
int EEPROM_WRITE(uint32_t off,const void *buf,unsigned n){
    if(!inRange(off,n)||(off&255)+n>256)return 1;
    flash_write_page(slotBase+off-0x2000,n,(unsigned char*)buf);
    return 0; // flush() performs a full slot readback.
}
int EEPROM_ERASE(uint32_t off,unsigned n){
    if(!inRange(off,n)||(off&4095)||n!=4096)return 1;
    return flash_erase_sector_ex(slotBase+off-0x2000)!=DRV_API_SUCCESS;
}
_attribute_ram_code_sec_ void timer0_irq_handler(void){
    if(timer_get_irq_status(FLD_TMR0_MODE_IRQ)){
        timer_clr_irq_status(FLD_TMR0_MODE_IRQ);
        padTimer();
    }
}
PLIC_ISR_REGISTER(timer0_irq_handler,IRQ_TIMER0)
void startTimer(void){
    timer_set_init_tick(TIMER0,0);
    timer_set_cap_tick(TIMER0,sys_clk.pclk*1000000u/(OP_ROLE?32000:8000));
    timer_set_mode(TIMER0,TIMER_MODE_SYSCLK);
    timer_set_irq_mask(FLD_TMR0_MODE_IRQ);
    plic_interrupt_enable(IRQ_TIMER0);
    timer_start(TIMER0);
}
#ifdef PAD_TX
// ADC1 continuously interleaves three channels. Use an even number of
// triplets per DMA page, so every descriptor ends on a word boundary.
static uint16_t bank[2][12] __attribute__((aligned(4)));
static dma_chain_config_t chain[2] __attribute__((aligned(4)));
void boardSensors(int enable){
    if(!enable){
        dma_chn_dis(DMA2);
        adc_power_off(ADC1);
        ctb_disable();
        return;
    }
    ctb_init(TOUCH_CHANNELS);ctb_enable();
    adc_init(ADC1,DMA_M_L_R_CHN);
    adc_set_dma_config(ADC1,DMA2);
    adc_chn_cfg_t cfg={ADC_PRESCALE_1F4,ADC_SAMPLE_FREQ_1M,STICK_X,ADC_GND_N};
    adc_channel_sample_init(ADC1,ADC_GPIO_MODE,ADC_M_CHANNEL,&cfg);
    cfg.input_p=STICK_Y;
    adc_channel_sample_init(ADC1,ADC_GPIO_MODE,ADC_L_CHANNEL,&cfg);
    cfg.input_p=TRIGGER;
    adc_channel_sample_init(ADC1,ADC_GPIO_MODE,ADC_R_CHANNEL,&cfg);
    adc_power_on(ADC1);
    adc_set_dma_chain_llp(ADC1,DMA2,bank[0],sizeof bank[0],&chain[1]);
    for(int i=0;i<2;i++)
        adc_rx_dma_add_list_element(ADC1,DMA2,&chain[i],&chain[1-i],bank[i],sizeof bank[i]);
    adc_start_sample_dma(ADC1,(short*)bank[0],sizeof bank[0]);
}
void boardAxes(uint16_t out[3]){
    int v[3];
    for(unsigned attempt=0;attempt<3;attempt++){
        uint32_t link=dma_get_llp_addr(DMA2);
        // LLP points to the next destination, i.e. the last complete page.
        volatile int16_t *src=(volatile int16_t*)bank[link==(uint32_t)&chain[1]];
        for(int i=0;i<3;i++)v[i]=(src[i]+src[i+3]+src[i+6]+src[i+9]+2)>>2;
        if(link==dma_get_llp_addr(DMA2))break;
    }
    for(unsigned i=0;i<3;i++)
        out[i]=normalizedAxis(adc_calculate_voltage(ADC1,ADC_GPIO_MODE,(adc_sample_chn_e)i,v[i]));
}
void boardIdle(void){
    // Timer0 still wakes the CPU for USB pacing and the physical wake keys.
    __asm__ volatile("wfi");
}
#endif
