#include "port.h"
#include "control.h"
#define DMA_BUF __attribute__((aligned(4)))
volatile uint8_t USBHS_DevEnumStatus,opAuxBusy;
uint8_t USBHS_EP2_Tx_Buf[64] DMA_BUF,opAux[64] DMA_BUF;
static uint8_t out[64] DMA_BUF,ep0[64] DMA_BUF,response[256] DMA_BUF;
static uint8_t idle[2],protocol[2]={1,1},configuration,pending,halted[4];
static Setup setup;
static void receiveSetup(void){usb0hw_read_ep_data(0,ep0,sizeof ep0);}
static void reply(unsigned n){
    if(n>setup.length)n=setup.length;
    usb0hw_write_ep_data(0,response,n);
}
static void stall(void){
    pending=0;
    usb0hw_set_outep_stall(0);usb0hw_set_inep_stall(0);
    receiveSetup();
}
static void resetConnection(void){
    configuration=pending=USBHS_DevEnumStatus=0;
    memset(halted,0,sizeof halted);
    usbResetQueues();
}
static void configure(unsigned value){
    resetConnection();
    if(!value)return;
    unsigned size=opMode==1?32:64;
    usb0hw_ep_open(1,USB0_DIR_OUT,USB0_EP_TYPE_INTERRUPT,size);
    usb0hw_ep_open(2,USB0_DIR_IN,USB0_EP_TYPE_INTERRUPT,size);
    usb0hw_ep_open(3,USB0_DIR_IN,USB0_EP_TYPE_INTERRUPT,64);
    usb0hw_read_ep_data(1,out,size);
    configuration=USBHS_DevEnumStatus=1;
}
static void processSetup(void){
    memcpy(&setup,ep0,8);pending=0;
    unsigned n=getPayload(&setup,response,USBHS_EP2_Tx_Buf);
    if(n){reply(n);return;}
    unsigned i=setup.index,v=setup.value,r=setup.request,t=setup.type;
    if(acceptsReport(&setup)){
        pending=1;receiveSetup();return;
    }
    if(t==0&&r==5&&v<128&&!setup.length)usb0hw_set_address(v);
    else if(t==0&&r==9&&v<=1&&!setup.length)configure(v);
    else if(t==0x80&&r==8){response[0]=configuration;n=1;}
    else if((t==0x80||t==0x81||t==0x82)&&!r){
        response[0]=t==0x82&&(i&127)<4?halted[i&127]:0;response[1]=0;n=2;
    }else if(t==2&&(r==1||r==3)&&v==0&&(i==1||i==0x82||i==0x83)){
        unsigned ep=i&127;
        halted[ep]=r==3;
        if(r==3){
            if(ep==1)usb0hw_set_outep_stall(1);else usb0hw_set_inep_stall(ep);
        }else if(ep==1){
            usb0hw_clear_epout_stall(1);usb0hw_read_ep_data(1,out,opMode==1?32:64);
        }else{
            usb0hw_clear_epin_stall(ep);
            if(ep==2)UploadPoint_Busy=0;else opAuxBusy=0;
        }
    }else if(t==0x81&&r==10&&i<=1){response[0]=0;n=1;}
    else if(t==1&&r==11&&!v&&i<=1){/* only alternate setting 0 */}
    else if(t==0x21&&i<=1&&r==10)idle[i]=v>>8;
    else if(t==0x21&&i<=1&&r==11&&v<2)protocol[i]=v;
    else if(t==0xa1&&i<=1&&(r==2||r==3)){
        response[0]=r==2?idle[i]:protocol[i];n=1;
    }else{stall();return;}
    reply(n);
}
static void outEvent(unsigned ep){
    unsigned flags=usb0hw_get_doepint(ep);
    usb0hw_clear_doepint(ep,flags);
    if(ep==1){
        if(configuration)usb0hw_read_ep_data(1,out,opMode==1?32:64);
        return;
    }
    if(flags&FLD_USB_DOEPINT_SETUP){processSetup();return;}
    if(flags&(FLD_USB_DOEPINT_XFERCOMPL|FLD_USB_DOEPINT_STSPHSERCVD)){
        if(pending){
            pending=0;
            if(usb0hw_get_epout_len(0)!=setup.length||ep0[0]!=(uint8_t)setup.value){stall();return;}
            if(setup.index==1)PadSetFeature(ep0);
            reply(0);
        }else if(flags&FLD_USB_DOEPINT_XFERCOMPL)receiveSetup();
    }
}
_attribute_ram_code_sec_ void usb0_irq_handler(void){
    unsigned f=usb0hw_get_gintsts()&reg_usb_gintmsk;
    if(f&FLD_USB_GINTSTS_RESETDET){
        usb0hw_clear_gintsts(FLD_USB_GINTSTS_RESETDET);usb0hw_set_pwronprgdone();
    }
    if(f&FLD_USB_GINTSTS_USBRST){
        usb0hw_clear_gintsts(FLD_USB_GINTSTS_USBRST);
        resetConnection();usb0hw_reset();receiveSetup();return;
    }
    if(f&FLD_USB_GINTSTS_ENUMDONE)usb0hw_clear_gintsts(FLD_USB_GINTSTS_ENUMDONE);
    if(f&FLD_USB_GINTSTS_USBSUSP){
        usb0hw_clear_gintsts(FLD_USB_GINTSTS_USBSUSP);
        USBHS_DevEnumStatus=0;
    }
    if(f&(FLD_USB_GINTSTS_WKUPINT|FLD_USB_GINTSTS_SOF)){
        usb0hw_clear_gintsts(f&(FLD_USB_GINTSTS_WKUPINT|FLD_USB_GINTSTS_SOF));
        if(!(reg_usb_dsts&FLD_USB_DSTS_SUSPSTS))USBHS_DevEnumStatus=configuration;
    }
    unsigned endpoints=usb0hw_get_daint();
    if(f&FLD_USB_GINTSTS_OEPINT){
        if(endpoints&(1u<<16))outEvent(0);
        if(endpoints&(1u<<17))outEvent(1);
    }
    if(f&FLD_USB_GINTSTS_IEPINT){
        for(unsigned i=0;i<=3;i++){
            if(!(endpoints&(1u<<i)))continue;
            unsigned irq=usb0hw_get_diepint(i);
            usb0hw_clear_diepint(i,irq);
            if(!(irq&FLD_USB_DIEPINT_XFERCOMPL))continue;
            if(!i)receiveSetup();
            if(i==2&&UploadPoint_Busy){UploadPoint_Busy=0;GameComplete();}
            if(i==3)opAuxBusy=0;
        }
    }
}
PLIC_ISR_REGISTER(usb0_irq_handler,IRQ_USB0)
void usbAttach(void){
    resetConnection();
    usb0hw_init(USB0_SPEED_HIGH);
    usb0hw_set_grxfsiz(256);
    usb0hw_set_epin_size(0,256,64);
    usb0hw_set_epin_size(2,320,64);
    usb0hw_set_epin_size(3,384,64);
    plic_interrupt_enable(IRQ_USB0);
}
void usbDetach(void){
    plic_interrupt_disable(IRQ_USB0);
    usb0hw_soft_disconnect();
    resetConnection();
}
void usbSubmitGame(unsigned length){
    if(USBHS_DevEnumStatus&&!halted[2])usb0hw_write_ep_data(2,USBHS_EP2_Tx_Buf,length);
    else UploadPoint_Busy=0;
}
void usbSubmitAux(unsigned length){
    if(USBHS_DevEnumStatus&&!halted[3])usb0hw_write_ep_data(3,opAux,length);
    else opAuxBusy=0;
}
