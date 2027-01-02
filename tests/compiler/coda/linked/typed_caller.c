// A caller of the exports of c_entries.coda, whose compiler puts each value where the
// convention of C has it. Most inputs find no register. Then one call ends with a trap and
// one fills the stack, each in a process of its own.
#include <signal.h>
#include <stdint.h>
#include <stdio.h>
#include <sys/wait.h>
#include <unistd.h>

int64_t ly_words(int64_t, int32_t, int8_t, uint8_t, int16_t, uint16_t, int64_t, int32_t,
                 int8_t, int64_t, uint8_t, int32_t, int16_t, int64_t, uint16_t, int64_t,
                 int8_t, int64_t, uint16_t, int32_t);
double ly_reals(double, float, double, float, double, float, double, float, float, double,
                float, float, int32_t, double, float, double, double, float, double, double,
                float, double, float, double);
double ly_both(int32_t, double, int32_t, double, int32_t, double, int32_t, double, int32_t,
               double, int32_t, double, int32_t, double, int32_t, double, int8_t, float,
               int32_t, double, uint16_t, float);
int8_t lySignedByte(int32_t);
int16_t ly_signed_half(int32_t);
uint8_t ly_byte(int32_t);
uint16_t ly_half(int32_t);
int64_t ly_upper(int32_t);
int32_t ly_ratio(int32_t, int32_t);
float ly_third(float);
int32_t ly_down(int32_t);
void _nothing(void);

static int wrong;

static void expect(const char *name, double found, double wanted) {
  if (found != wanted) {
    printf("%s: %f and not %f\n", name, found, wanted);
    wrong = 1;
  }
}

static int64_t words(void) {
  int64_t all[20] = {1,   -2,  -3,    200, -500,  60000, 7000000000, -8, -9,   -10,
                     250, -12, -1300, 14,  65535, -16,   -17,        18, 1900, -20};
  uint64_t sum = 0;
  for (int k = 0; k < 20; k++) sum = sum * 31 + (uint64_t)all[k];
  return (int64_t)sum;
}

static double reals(void) {
  double sum = 0;
  for (int k = 0; k < 24; k++) sum = sum * 3 + (k == 12 ? -7 : k + 0.5);
  return sum;
}

// Inputs of both kinds stand between each other on the stack.
static double both(void) {
  double sum = 0;
  for (int k = 0; k < 22; k++) sum = sum * 3 + (k % 2 ? k + 0.5 : k == 16 ? -7 : k);
  return sum;
}

// Each register that C keeps for itself has a number of its own during the call.
static void keeps(void) {
  register int64_t x0 __asm__("x0") = 1000, a __asm__("x19") = 19, b __asm__("x20") = 20,
                      c __asm__("x21") = 21, d __asm__("x22") = 22, e __asm__("x23") = 23,
                      f __asm__("x24") = 24, g __asm__("x25") = 25, h __asm__("x26") = 26,
                      i __asm__("x27") = 27, j __asm__("x28") = 28;
  __asm__ volatile("bl _ly_down"
                   : "+r"(x0), "+r"(a), "+r"(b), "+r"(c), "+r"(d), "+r"(e), "+r"(f),
                     "+r"(g), "+r"(h), "+r"(i), "+r"(j)
                   :
                   : "x1", "x2", "x3", "x4", "x5", "x6", "x7", "x8", "x9", "x10", "x11",
                     "x12", "x13", "x14", "x15", "x16", "x17", "x30", "v0", "v1", "v2",
                     "v3", "v4", "v5", "v6", "v7", "v16", "v17", "v18", "v19", "v20",
                     "v21", "v22", "v23", "v24", "v25", "v26", "v27", "v28", "v29",
                     "v30", "v31", "cc", "memory");
  int64_t left[] = {a, b, c, d, e, f, g, h, i, j};
  for (int k = 0; k < 10; k++) expect("a kept register", (double)left[k], 19 + k);
}

// The function comes as a pointer, as C hands one to another library.
static void ends(const char *name, int32_t (*f)(int32_t, int32_t), int32_t x, int32_t y) {
  fflush(stdout);
  pid_t child = fork();
  if (child == 0) {
    f(x, y);
    _exit(0);
  }
  int status = 0;
  waitpid(child, &status, 0);
  expect(name, WIFSIGNALED(status) ? WTERMSIG(status) : 0, SIGTRAP);
}

static int32_t down(int32_t x, int32_t y) { return ly_down(x) + y; }

int main(void) {
  int64_t sum = ly_words(1, -2, -3, 200, -500, 60000, 7000000000, -8, -9, -10, 250, -12,
                         -1300, 14, 65535, -16, -17, 18, 1900, -20);
  if (sum != words()) {
    printf("words: %lld\n", (long long)sum);
    wrong = 1;
  }
  expect("reals",
         ly_reals(0.5, 1.5f, 2.5, 3.5f, 4.5, 5.5f, 6.5, 7.5f, 8.5f, 9.5, 10.5f, 11.5f, -7,
                  13.5, 14.5f, 15.5, 16.5, 17.5f, 18.5, 19.5, 20.5f, 21.5, 22.5f, 23.5),
         reals());
  expect("both",
         ly_both(0, 1.5, 2, 3.5, 4, 5.5, 6, 7.5, 8, 9.5, 10, 11.5, 12, 13.5, 14, 15.5, -7,
                 17.5f, 18, 19.5, 20, 21.5f),
         both());
  expect("signed byte", lySignedByte(0x180), -128);
  expect("signed half", ly_signed_half(0x18000), -32768);
  expect("byte", ly_byte(-1), 255);
  expect("half", ly_half(-1), 65535);
  expect("upper half", (double)ly_upper(-1), 4294967295);
  expect("ratio", ly_ratio(-9, 2), -4);
  expect("third", ly_third(1), 1.0f / 3);
  expect("frames", ly_down(1000), 500500);
  _nothing();
  keeps();
  ends("a trap", ly_ratio, 1, 0);
  ends("a full stack", down, 20000, 0);
  return wrong;
}
