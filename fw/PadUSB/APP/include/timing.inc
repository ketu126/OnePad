#ifdef PAD_HOST_TEST
#define PERF_HZ 62400000u
static uint32_t testClock;
static inline uint32_t cycleNow(void){return testClock;}
#else
#define PERF_HZ 24000000u
static inline uint32_t cycleNow(void){return stimer_get_tick();}
#endif
typedef struct {
 uint32_t samples,lo,hi,peak,late,last,saveLast,savePeak,saves;
} Timing;
static Timing workTime,readTime[2];
static volatile uint8_t timingPage,timingReset;
static volatile uint32_t lastActivity;
static volatile uint8_t activitySeen;
// Foreground is the sole writer. The EP0 ISR only reads the published bank.
PAD_RAM static void publishTime(void){
 unsigned next=timingPage^1;
 readTime[next]=workTime;
 __asm__ volatile("":::"memory");
 timingPage=next;
}
static inline void resetTime(void){
 timingReset=0;memset(&workTime,0,sizeof workTime);publishTime();
}
static inline void recordTime(uint32_t elapsed){
 if(timingReset||workTime.samples==0xffffffffu)resetTime();
 workTime.samples++;workTime.last=elapsed;
 workTime.lo+=elapsed;workTime.hi+=workTime.lo<elapsed;
 int peak=elapsed>workTime.peak;
 if(peak)workTime.peak=elapsed;
 if(elapsed>PERF_HZ/8000u)workTime.late++;
 if((workTime.samples&63)==1||peak||elapsed>PERF_HZ/8000u)publishTime();
}
static inline void recordSave(uint32_t elapsed){
 if(timingReset)resetTime();
 workTime.saves++;workTime.saveLast=elapsed;
 if(elapsed>workTime.savePeak)workTime.savePeak=elapsed;
 publishTime();
}
static void timingReport(uint8_t *out){
 uint32_t hz=PERF_HZ;
 out[3]=0xac;
 if(!timingReset)memcpy(out+4,&readTime[timingPage],sizeof(Timing));
 memcpy(out+40,&hz,4);
 out[44]=activitySeen&&(uint32_t)(ticks-lastActivity)<1200u;
}
