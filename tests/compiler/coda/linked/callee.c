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

uint32_t coda_blend(const uint8_t *src, size_t n, const float *add, size_t m,
                    uint8_t *dst, size_t len) {
  if (n != 2 || m != 2 || len != 2) return 0;
  for (size_t i = 0; i < n; ++i) dst[i] = src[i] + (uint8_t)add[i];
  return (uint32_t)n;
}

// A signed word behind a slice and one in front, and a result with the top bit set.
int32_t coda_less(const uint8_t *from, size_t n, int32_t by) {
  return (int32_t)coda_sum(from, n) + by;
}

int64_t coda_scale(int64_t by, const uint8_t *from, size_t n) {
  return by * coda_sum(from, n);
}

uint64_t coda_join(const uint8_t *from, size_t n) {
  uint64_t word = 0;
  for (size_t i = 0; i < n; ++i) word = word << 8 | from[i];
  return word;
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

// Each level takes 64 KiB, and the stack has to be a multiple of 16 for a local that is. A
// compiler that puts one level into another would take more at once.
__attribute__((noinline)) uint32_t coda_deep(uint32_t n) {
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
#elif defined(__aarch64__)
  uint64_t mode = 0xc00000;
  __asm__ volatile("msr fpcr, %0" : : "r"(mode));
#elif defined(__riscv)
  uint32_t mode = 1;
  __asm__ volatile("fsrm %0" : : "r"(mode));
#elif defined(__loongarch__)
  uint32_t mode = 0x100;
  __asm__ volatile("movgr2fcsr $fcsr0, %0" : : "r"(mode));
#elif defined(__powerpc64__)
  __asm__ volatile("mtfsfi 7, 1");
#elif defined(__s390x__)
  uint32_t mode = 1;
  __asm__ volatile("sfpc %0" : : "r"(mode));
#else
#error unsupported architecture
#endif
}

int64_t coda_tenth(void) {
  volatile double one = 1, ten = 10;
  union { double number; int64_t bits; } tenth = {one / ten};
  return tenth.bits;
}

float coda_f32(float x) { return x; }

double coda_f64(double x) { return x; }

float coda_t32(void) {
  volatile float one = 1, ten = 10;
  return one / ten;
}

double coda_t64(void) {
  volatile double one = 1, ten = 10;
  return one / ten;
}

// Ten floats fill all eight float registers and put two on the stack.
float coda_ten(float a, float b, float c, float d, float e, float f, float g, float h,
               float i, float j) {
  volatile _Alignas(16) uint8_t part[16];
  uintptr_t at = (uintptr_t)part;
  __asm__("" : "+r"(at));
  if (at % 16) return 0;
  return a + 2 * b + 3 * c + 5 * d + 7 * e + 11 * f + 13 * g + 17 * h + 19 * i + 23 * j;
}

// Mixed words, narrow types, floats and a range across registers and the stack.
double coda_floats(float f0, double f1, float f2, double f3, int32_t i0, int64_t i1,
                   int32_t i2, int32_t i3, float f4, double f5, float f6, double f7,
                   int32_t i4, int32_t i5, int8_t i6, int32_t i7, float f8, int8_t i8,
                   float f9, int16_t i9, double f10, float f11, const uint8_t *buf) {
  volatile _Alignas(16) uint8_t part[16];
  uintptr_t at = (uintptr_t)part;
  __asm__("" : "+r"(at));
  if (at % 16) return 0;
  return f0 + 2 * f1 + 3 * f2 + 5 * f3 + 7 * i0 + 11 * i1 + 13 * i2 + 17 * i3 + 19 * f4 +
         23 * f5 + 29 * f6 + 31 * f7 + 37 * i4 + 41 * i5 + 43 * i6 + 47 * i7 + 53 * f8 +
         59 * i8 + 61 * f9 + 67 * i9 + 71 * f10 + 73 * f11 + 79 * buf[0];
}

static uint32_t word_at(const uint8_t *at) {
  return at[0] | (uint32_t)at[1] << 8 | (uint32_t)at[2] << 16 | (uint32_t)at[3] << 24;
}

// The next three take the memory of the module as a whole. A list has the offset of the
// next node and a digit in each node, and the offset 0 ends it.
uint32_t coda_walk(const uint8_t *memory, uint32_t at) {
  uint32_t number = 0;
  for (; at != 0; at = word_at(memory + at)) number = 10 * number + word_at(memory + at + 4);
  return number;
}

static uint8_t *kept;

void coda_keep(uint8_t *memory) { kept = memory; }

void coda_poke(uint32_t at, uint32_t word) {
  for (int i = 0; i < 4; i++) kept[at + i] = word >> 8 * i;
}

// Records of 16 bytes, which come back in two registers.
struct coda_words { int64_t first, second; };

struct coda_words coda_turn(int64_t a, int64_t b) {
  return (struct coda_words){b, a + 4294967296};
}

struct coda_half { double half; int64_t count; };

struct coda_half coda_halve(int64_t a, double b) {
  return (struct coda_half){b / 2, a - 1};
}

struct coda_marked { int64_t count; float part; };

struct coda_marked coda_mark(int64_t a, float b) {
  return (struct coda_marked){a + 1, b * 2};
}

struct coda_point { double x, y; };

struct coda_point coda_swap(double x, double y) {
  return (struct coda_point){y, x + 1};
}

// Up to four floats of one type, for which arm64 takes a register each.
struct coda_tone { float level; };
struct coda_spot { float x, y; };
struct coda_color { float red, green, blue; };
struct coda_line { struct coda_spot from, to; };
struct coda_space { double x, y, z; };
struct coda_box { struct coda_point at, size; };

// The records and b fill all eight float registers, so the last two floats find none.
double coda_shade(struct coda_tone a, float b, struct coda_color c, int8_t d,
                  struct coda_color e, float f, int64_t g, double h) {
  return a.level + 2 * b + 3 * c.red + 5 * c.green + 7 * c.blue + 11 * d + 13 * e.red +
         17 * e.green + 19 * e.blue + 23 * f + 29 * g + 31 * h;
}

float coda_slope(struct coda_spot a, struct coda_line b, float c) {
  return a.x + 2 * a.y + 3 * b.from.x + 5 * b.from.y + 7 * b.to.x + 11 * b.to.y + 13 * c;
}

double coda_reach(int32_t a, struct coda_space b, double c, struct coda_box d, double e) {
  return a + 2 * b.x + 3 * b.y + 5 * b.z + 7 * c + 11 * d.at.x + 13 * d.at.y +
         17 * d.size.x + 19 * d.size.y + 23 * e;
}

// Each of these comes back in a register for each float.
struct coda_spot coda_flip(struct coda_spot a, float b) {
  return (struct coda_spot){a.y + b, a.x};
}

struct coda_color coda_tint(float a, float b) {
  return (struct coda_color){a + b, a * b, a - b};
}

struct coda_line coda_back(struct coda_line a) {
  return (struct coda_line){a.to, {a.from.x, a.from.y + 1}};
}

struct coda_space coda_cross(struct coda_space a, struct coda_space b) {
  return (struct coda_space){a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z,
                             a.x * b.y - a.y * b.x};
}

struct coda_box coda_grow(struct coda_box a, double b) {
  return (struct coda_box){{a.at.x - b, a.at.y}, {a.size.x + 2 * b, a.size.y}};
}

// Above 16 bytes any other record comes as an address, and the copy there belongs to the
// function.
struct coda_three { int64_t a, b, c; };
struct coda_five { float a, b, c, d, e; };
struct coda_plane { double a, b, c, d, x, y; };
struct coda_mixed { uint8_t a; double b; int16_t c; };
struct coda_small { int16_t a; float b; };
struct coda_nested { struct coda_small a; struct coda_three b; int8_t c; };

static int64_t of_three(struct coda_three x) { return x.a + 10 * x.b + 100 * x.c; }

int64_t coda_spoil(struct coda_three x) {
  int64_t sum = of_three(x);
  volatile struct coda_three *own = &x;
  own->a = own->b = own->c = -1;
  return sum;
}

double coda_bend(int32_t a, struct coda_five b, struct coda_plane c, double d) {
  return a + 2 * b.a + 3 * b.b + 5 * b.c + 7 * b.d + 11 * b.e + 13 * c.a + 17 * c.b +
         19 * c.c + 23 * c.d + 29 * c.x + 31 * c.y + 37 * d;
}

// The first address is in the last register, and the others stand between narrow inputs.
int64_t coda_pile(int64_t a, int64_t b, int64_t c, int64_t d, int64_t e, int64_t f,
                  int64_t g, struct coda_three h, int8_t i, struct coda_three j, int16_t k,
                  struct coda_nested l, int32_t m) {
  return a + 2 * b + 3 * c + 4 * d + 5 * e + 6 * f + 7 * g + 11 * of_three(h) + 13 * i +
         17 * of_three(j) + 19 * k + 23 * l.a.a + 29 * (int64_t)l.a.b +
         31 * of_three(l.b) + 37 * l.c + 41 * m;
}

// The bytes between the numbers and behind them.
int64_t coda_gaps(struct coda_mixed x) {
  const volatile uint8_t *from = (const volatile uint8_t *)&x;
  int64_t sum = 0;
  for (size_t i = 1; i < 8; i++) sum += from[i];
  for (size_t i = 18; i < sizeof x; i++) sum += from[i];
  return 1000 * sum + x.a + 2 * (int64_t)x.b + 3 * x.c;
}

struct coda_words coda_ends(struct coda_three x) {
  return (struct coda_words){x.c, x.a - x.b};
}

// The addresses that the module `code_entries` calls. The linker finds no symbol for the first
// two.
static int64_t nine(int8_t a, int64_t b, int64_t c, int64_t d, int64_t e, int64_t f,
                    int64_t g, const uint8_t *h, int16_t i) {
  return a + 2 * b + 3 * c + 5 * d + 7 * e + 11 * f + 13 * g + 17 * (int64_t)h[1] + 19 * i;
}

static double ten_and_two(int64_t a, double b, double c, double d, double e, double f,
                          double g, double h, double i, double j, float k, int32_t l) {
  volatile _Alignas(16) uint8_t part[16];
  uintptr_t at = (uintptr_t)part;
  __asm__("" : "+r"(at));
  if (at % 16) return 0;
  return a + 2 * b + 3 * c + 5 * d + 7 * e + 11 * f + 13 * g + 17 * h + 19 * i + 23 * j +
         29 * k + 31 * l;
}

uint64_t coda_address(int32_t which) {
  switch (which) {
  case 0: return (uintptr_t)nine;
  case 1: return (uintptr_t)ten_and_two;
  case 2: return (uintptr_t)coda_next;
  case 3: return (uintptr_t)coda_print;
  default: return (uintptr_t)coda_turn;
  }
}
