// Anime alevi (12 kare, donguyu kapatir) ve ates topu (8 kare). gcc -O3 -march=native -ffast-math -fopenmp fire.c -lm
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
static inline float cl(float x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
static inline float mix(float a, float b, float k) { return a + (b - a) * k; }
static inline float st(float a, float b, float x) { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }
static inline float h1(int a, int b) { uint32_t h = (uint32_t)a * 374761393u + (uint32_t)b * 668265263u; h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16; return (h & 0xffffff) / 16777216.f; }
// y'de P donemli gurultu
static float pn(float x, float y, int P, int sd) { int i = (int)floorf(x), j = (int)floorf(y); float a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); int j0 = ((j % P) + P) % P, j1 = (j0 + 1) % P; return mix(mix(h1(i + sd * 97, j0), h1(i + 1 + sd * 97, j0), a), mix(h1(i + sd * 97, j1), h1(i + 1 + sd * 97, j1), a), b); }
typedef struct { float r, g, b, a; } C;
static C tone(float v) {
  // v: 0 dis kenar .. 1 ic. Sert gecisli tonlar
  static const float T[5] = {.0f, .10f, .27f, .50f, .74f}; static const float P[5][3] = {{.62f, .06f, .05f}, {1.f, .27f, .05f}, {1.f, .55f, .08f}, {1.f, .84f, .25f}, {1.f, .98f, .82f}};
  C c = {P[0][0], P[0][1], P[0][2], st(-.012f, .012f, v)}; for (int i = 1; i < 5; i++) { float k = st(T[i] - .012f, T[i] + .012f, v); c.r = mix(c.r, P[i][0], k); c.g = mix(c.g, P[i][1], k); c.b = mix(c.b, P[i][2], k); } return c;
}
// Alev: x -1..1, y 0 taban 1 tepe
static float flame(float x, float y, float t, int sd) {
  if (y < -.12f) return -1; float yy = fmaxf(y, 0); float w1 = pn(x * 1.1f + 5, yy * 2.2f - t * 4, 4, sd) - .5f, w2 = pn(x * 2.6f + 9, yy * 4.4f - t * 8, 8, sd + 1) - .5f; float X = x + w1 * 1.05f * yy * (1.2f - .2f * yy) + w2 * .42f * yy; float prof = .80f * powf(cl(1 - yy * .98f), .74f) * (.62f + .38f * st(-.12f, .22f, y)); if (y < 0) prof *= sqrtf(cl(1 - (y / .12f) * (y / .12f)));
  float n = pn(x * 3.1f + 2, yy * 3.3f - t * 6, 6, sd + 2); float v = 1 - fabsf(X) / fmaxf(prof, .001f); v -= (n - .24f) * 1.7f * st(.08f, .8f, yy); // dil dil kopar
  return v * (1 - .32f * yy);
}
int main(void) {
  const int FW = 112, FH = 176, NF = 12, BW = 144, BH = 96, NB = 8, SS = 4; int W = FW * NF, H = FH + BH; float *px = calloc((size_t)W * H * 4, 4);
#pragma omp parallel for schedule(dynamic, 4)
  for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) { float r = 0, g = 0, b = 0, al = 0; for (int q = 0; q < SS * SS; q++) { float x = i + (q % SS + .5f) / SS, y = j + (q / SS + .5f) / SS; C c = {0, 0, 0, 0}; if (y < FH) { int k = (int)(x / FW); float u = (x - (k + .5f) * FW) / (FW * .5f), v = (FH * .9f - y) / (FH * .84f); c = tone(flame(u * 1.06f, v, k / (float)NF, 3)); } else if (x < BW * NB) { int k = (int)(x / BW); float u = (x - (k + .72f) * BW) / (BW * .5f), v = (y - FH - BH * .5f) / (BH * .5f); float t = k / (float)NB; // kafa sagda, kuyruk solda
        float rr = sqrtf(u * u * 2.1f + v * v) / .52f; float hd = 1.f - rr * rr; float along = -u / 1.32f; float f = flame(v * 1.3f, along * .98f + .02f, t, 7); float m = fmaxf(f * .8f, hd * 1.02f); c = tone(m); }
      r += c.r * c.a; g += c.g * c.a; b += c.b * c.a; al += c.a; } float *p = px + ((size_t)j * W + i) * 4; p[3] = al / (SS * SS); if (al > 0) { p[0] = r / al; p[1] = g / al; p[2] = b / al; } }
  uint8_t *o = malloc((size_t)W * H * 4); for (int i = 0; i < W * H * 4; i++) o[i] = (uint8_t)(cl(px[i]) * 255 + .5f); FILE *f = fopen("/tmp/g3/fire.rgba", "wb"); fwrite(o, 4, (size_t)W * H, f); fclose(f); printf("%d %d\n", W, H); return 0;
}
