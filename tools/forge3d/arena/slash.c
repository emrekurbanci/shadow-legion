// Ula'nin firca izi: hilal kareleri (6 boy) ve run dalgasi. gcc -O3 -march=native -ffast-math -fopenmp slash.c -lm
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
static inline float cl(float x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
static inline float mix(float a, float b, float k) { return a + (b - a) * k; }
static inline float st(float a, float b, float x) { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }
static inline float h1(int a, int b) { uint32_t h = (uint32_t)a * 374761393u + (uint32_t)b * 668265263u; h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16; return (h & 0xffffff) / 16777216.f; }
static float vn(float x, float y) { int i = (int)floorf(x), j = (int)floorf(y); float a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); return mix(mix(h1(i, j), h1(i + 1, j), a), mix(h1(i, j + 1), h1(i + 1, j + 1), a), b); }
typedef struct { float r, g, b, a; } C;
static C over(C lo, C hi) { float a = hi.a + lo.a * (1 - hi.a); if (a <= 0) return (C){0, 0, 0, 0}; float k = lo.a * (1 - hi.a); return (C){(hi.r * hi.a + lo.r * k) / a, (hi.g * hi.a + lo.g * k) / a, (hi.b * hi.a + lo.b * k) / a, a}; }
static C ramp(float w, float s, float u) {
  // disi beyaz, ice dogru camgobegi, mavi, lacivert; firca telleri parlak kalir
  float q = w + (s - .5f) * .34f; C c = {.42f, .96f, 1, 1};
  float k = st(.2f, .42f, q); c = (C){mix(c.r, .08f, k), mix(c.g, .60f, k), mix(c.b, 1.f, k), 1}; k = st(.48f, .82f, q); c = (C){mix(c.r, .03f, k), mix(c.g, .19f, k), mix(c.b, .70f, k), 1};
  k = 1 - st(.07f, .17f, w + (s - .5f) * .07f); c = (C){mix(c.r, 1, k), mix(c.g, 1, k), mix(c.b, 1, k), 1}; k = st(.74f, .84f, s) * st(.86f, .2f, w) * (1 - .4f * u); return (C){mix(c.r, .93f, k), mix(c.g, 1, k), mix(c.b, 1, k), 1};
}
// Kuyruklu hilal; r,a kutupsal, len radyan
static C blade(float r, float a, float R, float len, int sd) {
  while (a > 3.14159265f) a -= 6.2831853f; if (a > .02f) a -= 6.2831853f; float arc = -a; float u = arc / len; C o = {0, 0, 0, 0}; if (u > 1.02f) return o;
  float head = 1; float W = R * .66f * fminf(1, .42f + len / 2.5f) * powf(1 - st(0, 1.04f, u), .92f) * head + .5f; float v = (R - r) / W; float along = arc * 1.55f;
  float s = vn(v * 11 + sd * 7.1f, along * 1.7f + sd) * .5f + vn((R - r) / R * 58 + sd, along * 2.6f + 3) * .5f; float body = 1 - st(.66f, 1.03f, v + (s - .5f) * .85f * (.3f + u)); float hole = st(.0f, .2f, s + (1 - u) * .95f - v * .36f - .2f); float rim = st(-.012f, .006f, v * W / R); float lead = st(0, .035f, arc - .02f - .16f * fmaxf(0, v) * fmaxf(0, v) - .05f * s); float al = body * hole * rim * lead * st(1.0f, .9f, u);
  if (al > 0) { o = ramp(v, s, u); o.a = al; }
  // Disarida kopan ince iz
  float e = (r - R * 1.045f) / (R * .009f * (1 - u) + .2f); float t = st(1, .2f, fabsf(e)) * st(.06f, .16f, u) * st(.72f, .5f, u) * st(.35f, .5f, vn(arc * 5 + sd, 3)); if (t > 0) o = over(o, (C){.75f, 1, 1, t * .85f});
  return o;
}
static C wave(float x, float y, int sd) {
  // Saga ucan hilal: x,y -1..1
  C o = {0, 0, 0, 0}; for (int k = 2; k >= 0; k--) { float R = 1.02f - .06f * k, cx = -.42f - .24f * k, half = 1.12f - .1f * k; float dx = x - cx, dy = y; float r = sqrtf(dx * dx + dy * dy), a = atan2f(dy, dx); float q = fabsf(a) / half; if (q >= 1) continue; float W = (k ? .16f : .5f) * powf(cosf(q * 1.5707963f), .72f) + .004f; float v = (R - r) / W; float s = vn(v * 6 + sd, a * 2.1f + k) * .4f + vn((R - r) * 46, a * 1.6f + sd) * .6f; float al = (1 - st(.62f, 1.05f, v + (s - .5f) * .9f)) * st(-.02f, .02f, v); if (al <= 0) continue; C c = ramp(v, s, q * .5f); c.a = al * (k ? .42f : 1); o = over(o, c); } return o;
}
int main(void) {
  const int Z = 448, G = 3, SS = 3; const float R = 196; const float L[6] = {26, 58, 96, 140, 215, 320}; int W = Z * G, H = Z * G - Z + 224 + 0; H = Z * 2 + 256; float *px = calloc((size_t)W * H * 4, 4);
#pragma omp parallel for schedule(dynamic, 8)
  for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) { float sr = 0, sg = 0, sb = 0, sa = 0; for (int q = 0; q < SS * SS; q++) { float x = i + (q % SS + .5f) / SS, y = j + (q / SS + .5f) / SS; C c = {0, 0, 0, 0}; int gx = (int)(x / Z), gy = (int)(y / Z); if (gy < 2) { float dx = x - (gx + .5f) * Z, dy = y - (gy + .5f) * Z; c = blade(sqrtf(dx * dx + dy * dy), atan2f(dy, dx), R, L[gy * 3 + gx] * .01745329f, gy * 3 + gx + 2); } else if (x < 256) c = wave((x - 128) / 118, (y - Z * 2 - 128) / 118, 5); sr += c.r * c.a; sg += c.g * c.a; sb += c.b * c.a; sa += c.a; } float *p = px + ((size_t)j * W + i) * 4; float n = SS * SS; p[3] = sa / n; if (sa > 0) { p[0] = sr / sa; p[1] = sg / sa; p[2] = sb / sa; } }
  // Hale: saydamligin bulanigi, hucre disina tasmaz
  float *a0 = malloc((size_t)W * H * 4), *a1 = malloc((size_t)W * H * 4); for (int i = 0; i < W * H; i++) a0[i] = px[i * 4 + 3];
  for (int p = 0; p < 2; p++) { int r = 9;
#pragma omp parallel for
    for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) { float s = 0; for (int q = -r; q <= r; q++) { int u = i + q; if (u >= 0 && u < W && u / Z == i / Z) s += a0[j * W + u]; } a1[j * W + i] = s / (2 * r + 1); }
#pragma omp parallel for
    for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) { float s = 0; for (int q = -r; q <= r; q++) { int u = j + q; if (u >= 0 && u < H && u / Z == j / Z) s += a1[u * W + i]; } a0[j * W + i] = s / (2 * r + 1); } }
  uint8_t *o = malloc((size_t)W * H * 4); for (int i = 0; i < W * H; i++) { float *p = px + i * 4; C c = over((C){.10f, .52f, 1, cl(a0[i] * .62f)}, (C){p[0], p[1], p[2], p[3]}); o[i * 4] = cl(c.r) * 255 + .5f; o[i * 4 + 1] = cl(c.g) * 255 + .5f; o[i * 4 + 2] = cl(c.b) * 255 + .5f; o[i * 4 + 3] = cl(c.a) * 255 + .5f; }
  FILE *f = fopen("/tmp/g3/slash.rgba", "wb"); fwrite(o, 4, (size_t)W * H, f); fclose(f); printf("%d %d\n", W, H); return 0;
}
