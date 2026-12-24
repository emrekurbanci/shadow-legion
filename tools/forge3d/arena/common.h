// Arena resmi: yukseklik alani + malzeme -> isik -> suluboya suzgec. gcc -O3 -march=native -ffast-math -fopenmp stage.c -lm
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
typedef struct { float x, y, z; } V;
static inline V v3(float a, float b, float c) { V r = {a, b, c}; return r; }
static inline V add(V a, V b) { return v3(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline V sub(V a, V b) { return v3(a.x - b.x, a.y - b.y, a.z - b.z); }
static inline V mul(V a, float k) { return v3(a.x * k, a.y * k, a.z * k); }
static inline V mulv(V a, V b) { return v3(a.x * b.x, a.y * b.y, a.z * b.z); }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V norm(V a) { return mul(a, 1.f / sqrtf(dot(a, a) + 1e-12f)); }
static inline V mixv(V a, V b, float k) { return add(mul(a, 1 - k), mul(b, k)); }
static inline float cl(float x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
static inline float mn(float a, float b) { return a < b ? a : b; }
static inline float mx(float a, float b) { return a > b ? a : b; }
static inline float mix(float a, float b, float k) { return a + (b - a) * k; }
static inline float st(float a, float b, float x) { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }
static inline float g2(float x, float s) { return expf(-x * x / (s * s)); }
static inline float fr(float x) { return x - floorf(x); }
static inline float h1(int a, int b) { uint32_t h = (uint32_t)a * 374761393u + (uint32_t)b * 668265263u; h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16; return (h & 0xffffff) / 16777216.f; }
static float vn(float x, float y) {
  int i = (int)floorf(x), j = (int)floorf(y); float a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
  return mix(mix(h1(i, j), h1(i + 1, j), a), mix(h1(i, j + 1), h1(i + 1, j + 1), a), b);
}
static float fbm(float x, float y, int o) { float s = 0, a = .5f, n = 0; for (int i = 0; i < o; i++) { s += a * vn(x, y); n += a; a *= .5f; float t = x * 1.6f + y * 1.2f; y = -x * 1.2f + y * 1.6f; x = t + 17.3f; } return s / n; }
// Voronoi: kenar uzakligi ve hucre
static float voro(float x, float y, int *ci, int *cj, float *f1) {
  int I = (int)floorf(x), J = (int)floorf(y); float md = 9, mrx = 0, mry = 0; int mi = 0, mj = 0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { float rx = i + .15f + .7f * h1(I + i, J + j) - (x - I), ry = j + .15f + .7f * h1(J + j + 91, I + i - 37) - (y - J); float d = rx * rx + ry * ry; if (d < md) { md = d; mrx = rx; mry = ry; mi = i; mj = j; } }
  float e = 9;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { int a = mi + i, b = mj + j; float rx = a + .15f + .7f * h1(I + a, J + b) - (x - I), ry = b + .15f + .7f * h1(J + b + 91, I + a - 37) - (y - J); float dx = rx - mrx, dy = ry - mry, q = dx * dx + dy * dy; if (q > 1e-5f) e = mn(e, (.5f * (mrx + rx) * dx + .5f * (mry + ry) * dy) / sqrtf(q)); }
  if (ci) *ci = I + mi; if (cj) *cj = J + mj; if (f1) *f1 = sqrtf(md); return e;
}
static float S = .8f;
#define HW 640.f
