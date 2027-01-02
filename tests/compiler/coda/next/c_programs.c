// The functions of C that c_programs.txt calls. Each adds up its inputs with weights, so
// one in the place of another changes the sum.
struct three { long a, b, c; };
struct pair { long a, b; };
struct mixed { unsigned char a; double b; float c; short d; };
struct reals { double a, b, c; };
struct inner { short a; float b; };
struct outer { struct inner a; struct three b; signed char c; };

long ly_three(struct three x) { return x.a + 10 * x.b + 100 * x.c; }

struct three ly_make(long n) { return (struct three){n, -n, n * n}; }

struct three ly_none(void) { return (struct three){7, 8, 9}; }

// Only one word of the record would find a register, and the last two inputs find it.
long ly_half(long a, long b, long c, long d, long e, struct pair x, int f, long g) {
  return a + 2 * b + 3 * c + 4 * d + 5 * e + 10 * x.a + 100 * x.b + 1000 * f + 10000 * g;
}

struct mixed ly_mixed(struct mixed x, signed char n, float y, struct reals z, double w) {
  return (struct mixed){x.a + n, x.b * y + w, x.c + z.a - z.b, x.d + (short)z.c};
}

// Nine numbers for eight registers, before a record and behind one.
double ly_reals(double a, struct reals x, double b, double c, double d, double e, double f,
                double g, double h, double i, struct reals y, long n) {
  return a + 2 * b + 3 * c + 4 * d + 5 * e + 6 * f + 7 * g + 8 * h + 9 * i +
         10 * (x.a + 2 * x.b + 4 * x.c) + 100 * (y.a + 2 * y.b + 4 * y.c) + 1000 * n;
}

struct outer ly_outer(struct outer x, long *count) {
  *count += x.b.b;
  return (struct outer){{x.a.a - 1, x.a.b * 2}, {x.b.c, x.b.a, x.b.b}, x.c - 1};
}

// Arrays. An address and a number of elements are two inputs.
typedef unsigned long size_t;

long ly_octets(const unsigned char *p, size_t n, short k, float y) {
  long sum = 0;
  for (size_t i = 0; i < n; i++) sum = sum * 10 + p[i];
  return sum * k + (long)y;
}

void ly_turned(unsigned char *p, size_t n) {
  for (size_t i = 0; i < n / 2; i++) {
    unsigned char kept = p[i];
    p[i] = p[n - 1 - i];
    p[n - 1 - i] = kept;
  }
}

double ly_widths(const short *a, size_t na, const int *b, size_t nb, long *c, size_t nc,
                 const float *d, size_t nd, const double *e, size_t ne) {
  double sum = 0;
  for (size_t i = 0; i < na; i++) sum += a[i];
  for (size_t i = 0; i < nb; i++) sum += 10.0 * b[i];
  for (size_t i = 0; i < nc; i++) { sum += 100.0 * c[i]; c[i] += na; }
  for (size_t i = 0; i < nd; i++) sum += 1000.0 * d[i];
  for (size_t i = 0; i < ne; i++) sum += 10000.0 * e[i];
  return sum;
}

// The address finds the last register. Its length goes on the stack behind the record.
long ly_split(long a, struct three x, long b, long c, double y, long d, long e,
              const int *p, size_t n, double z, const int *q, size_t m, long f) {
  long sum = a + 2 * b + 3 * c + 4 * d + 5 * e + 6 * f + x.a + 10 * x.b + 100 * x.c;
  for (size_t i = 0; i < n; i++) sum += 1000 * p[i];
  for (size_t i = 0; i < m; i++) sum += 100000 * q[i];
  return sum * (long)y + (long)z;
}

struct three ly_counted(const long *p, size_t n, struct pair x) {
  return (struct three){n, n ? p[n - 1] : -1, x.a - x.b};
}

// Takes more of the stack than a function with numbers may.
long ly_deep(const unsigned char *p, size_t n) {
  volatile unsigned char room[400000];
  for (size_t i = 0; i < sizeof room; i++) room[i] = p[i % n];
  long sum = 0;
  for (size_t i = 0; i < sizeof room; i++) sum += room[i];
  return sum;
}

// Functions that a program gets only by their addresses.
static long entry_sum(long a, long b, long c, long d, long e, long f, long g, long h) {
  return a + 2 * b + 3 * c + 4 * d + 5 * e + 6 * f + 7 * g + 8 * h;
}

static double entry_mix(signed char a, float b, long c, double d) {
  return a + b * 10 + c * 100 + d * 1000;
}

static struct pair entry_turn(struct pair p, long k) { return (struct pair){p.b * k, p.a}; }

static struct three entry_wide(struct three p, long k) {
  return (struct three){p.c * k, p.b, p.a};
}

static long entry_octets(long a, long b, long c, long d, long e,
                            const unsigned char *p, size_t n) {
  long sum = a + b + c + d + e;
  for (size_t i = 0; i < n; i++) sum = sum * 10 + p[i];
  return sum;
}

static long entry_count;

static void entry_bump(void) { entry_count += 7; }

static long entry_counted(void) { return entry_count; }

unsigned long ly_entry(int which) {
  switch (which) {
    case 0: return (unsigned long)entry_sum;
    case 1: return (unsigned long)entry_mix;
    case 2: return (unsigned long)entry_turn;
    case 3: return (unsigned long)entry_wide;
    case 4: return (unsigned long)entry_octets;
    case 5: return (unsigned long)entry_bump;
    default: return (unsigned long)entry_counted;
  }
}

// How many letters a text has in front of its zero.
long ly_letters(const unsigned char *p) {
  long n = 0;
  while (p[n]) n++;
  return n;
}
