// The functions of C that symbols.json imports. They are as strict as C allows: each input
// counts with its own weight, and a result has bits above the part that its type names.
#include <stdint.h>
#include <stdio.h>

int64_t coda_sum(const uint8_t *from, uint64_t count) {
  int64_t sum = 0;
  for (uint64_t i = 0; i < count; i++) sum += from[i];
  return sum;
}

void coda_upper(uint8_t *from, uint32_t count) {
  for (uint32_t i = 0; i < count; i++) from[i] -= 32;
}

// Behind the first six or eight inputs come some of every width, which a system can pack.
int64_t coda_mix(int8_t a, uint8_t b, int16_t c, uint16_t d, int32_t e, int64_t f,
                 int8_t g, uint8_t h, int8_t i, uint16_t j, int32_t k, int16_t l,
                 int64_t m, int8_t n, const uint8_t *o, int32_t p) {
  return a + 2ll * b + 3ll * c + 5ll * d + 7ll * e + 11ll * f + 13ll * g + 17ll * h +
         19ll * i + 23ll * j + 29ll * k + 31ll * l + 37ll * m + 41ll * n + 43ll * o[4] +
         47ll * p;
}

int64_t coda_seven(int64_t a, int64_t b, int64_t c, int64_t d, int64_t e, int64_t f,
                   int64_t g) {
  return a + 10 * b + 100 * c + 1000 * d + 10000 * e + 100000 * f + 1000000 * g;
}

int64_t coda_same(int64_t x) { return x; }

uint32_t coda_next(void) {
  static uint32_t count;
  return ++count;
}

// The stream of C is written when the C runtime ends the program.
void coda_print(int32_t n) { printf("[%d]", (int)n); }

// Each level takes 64 KiB, and the stack has to be a multiple of 16 for a local that is.
uint32_t coda_deep(uint32_t n) {
  volatile _Alignas(16) uint8_t part[65536];
  uintptr_t at = (uintptr_t)part;
  __asm__("" : "+r"(at)); // Or the compiler takes the rest below for 0.
  part[n % 65536] = 1;
  if (at % 16) return 0;
  return n == 0 ? part[0] : coda_deep(n - 1) + part[n % 65536];
}

void coda_fault(void) { *(volatile int *)0 = 1; }

// The runtime of this program rounds toward zero, which is allowed. So 1/10 is one less in
// its last bit here than in the module.
__attribute__((constructor)) static void round_down(void) {
#ifdef __x86_64__
  uint32_t mode = 0x7f80;
  __asm__ volatile("ldmxcsr %0" : : "m"(mode));
#else
  uint64_t mode = 0xc00000;
  __asm__ volatile("msr fpcr, %0" : : "r"(mode));
#endif
}

int64_t coda_tenth(void) {
  volatile double one = 1, ten = 10;
  union { double number; int64_t bits; } tenth = {one / ten};
  return tenth.bits;
}
