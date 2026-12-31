#pragma once
#include <stdint.h>
#define FEATURE_LEN 48
void PadGetFeature(uint8_t id,uint8_t *dst);
void PadSetFeature(const uint8_t *src);
