// Ses isleme cekirdegi (dnb.py cagirir). derle: gcc -O3 -march=native -ffast-math -shared -fPIC dsp.c -o dsp.so -lm
#include <math.h>
#include <stdlib.h>
#include <string.h>

static unsigned rs;
static float rnd(void) { rs = rs * 1664525u + 1013904223u; return (rs >> 8) / 16777216.f; }
static inline float blep(float t, float dt) {
  if (t < dt) { t /= dt; return t + t - t * t - 1.f; }
  if (t > 1.f - dt) { t = (t - 1.f) / dt; return t * t + t + t + 1.f; }
  return 0.f;
}

// Akordu kaymis testereler: f ornek basina Hz; L ve R'ye eklenir
void saws(const float *f, int n, const float *cent, const float *pan, int nv, unsigned seed, float sr, float *L, float *R) {
  rs = seed;
  for (int v = 0; v < nv; v++) {
    float k = powf(2.f, cent[v] / 1200.f), p = rnd(), drift = rnd() * 6.28f, w = 0.4f + rnd() * 0.7f;
    float a = (pan[v] + 1.f) * 0.785398f, gl = cosf(a), gr = sinf(a), g = 1.f / sqrtf(nv);
    for (int i = 0; i < n; i++) {
      float dt = f[i] * k * (1.f + 0.0011f * sinf(drift + i * w * 6.2832f / sr)) / sr;
      p += dt;
      if (p >= 1.f) p -= 1.f;
      float s = 2.f * p - 1.f - blep(p, dt);
      L[i] += s * gl * g;
      R[i] += s * gr * g;
    }
  }
}

// Dort kutuplu, doygun alcak geciren; kesim ornek basina Hz
void ladder(float *x, int n, const float *cut, float res, float drive, float sr) {
  float a = 0, b = 0, c = 0, d = 0;
  for (int i = 0; i < n; i++) {
    float g = 1.f - expf(-6.2832f * fminf(cut[i], sr * 0.44f) / sr);
    float in = tanhf((x[i] - res * 4.f * (d - x[i] * 0.35f)) * drive);
    a += g * (in - a); b += g * (a - b); c += g * (b - c); d += g * (c - d);
    x[i] = d;
  }
}

// Durum degiskenli suzgec: 0 alcak, 1 bant, 2 yuksek
void svf(float *x, int n, const float *cut, float q, int mode, float sr) {
  float s1 = 0, s2 = 0, k = 1.f / q;
  for (int i = 0; i < n; i++) {
    float g = tanf(3.14159f * fminf(cut[i], sr * 0.45f) / sr), h = 1.f / (1.f + g * (g + k));
    float hp = (x[i] - (g + k) * s1 - s2) * h, bp = g * hp + s1, lp = g * bp + s2;
    s1 = g * hp + bp; s2 = g * bp + lp;
    x[i] = mode == 0 ? lp : mode == 1 ? bp * k : hp;
  }
}

// Sagdan sola seken yanki; dongu dikissiz olsun diye tampon iki kez gezilir
void pingpong(const float *iL, const float *iR, int n, int d, float fb, float damp, float *oL, float *oR) {
  float *bl = calloc(d, 4), *br = calloc(d, 4), zl = 0, zr = 0;
  for (int pass = 0; pass < 2; pass++)
    for (int i = 0, w = 0; i < n; i++) {
      float l = bl[w], r = br[w];
      zl += damp * (l - zl); zr += damp * (r - zr);
      oL[i] = l; oR[i] = r;
      bl[w] = (iL[i] + iR[i]) * 0.5f + zr * fb;
      br[w] = zl * fb;
      if (++w == d) w = 0;
    }
  free(bl); free(br);
}

// Ileri bakisli sinirlayici: kazanc egrisini g'ye yazar (dongu icin iki tur)
void limiter(const float *L, const float *R, int n, float ceil, float rel, int look, float sr, float *g) {
  float e = 1.f, r = 1.f - expf(-1.f / (rel * sr));
  float *t = malloc(4 * n);
  for (int i = 0; i < n; i++) { float p = fmaxf(fabsf(L[i]), fabsf(R[i])); t[i] = p > ceil ? ceil / p : 1.f; }
  float *m = malloc(4 * n);
  for (int i = 0; i < n; i++) { float a = 1.f; for (int k = 0; k < look; k++) { float q = t[(i + k) % n]; if (q < a) a = q; } m[i] = a; }
  for (int pass = 0; pass < 2; pass++)
    for (int i = 0; i < n; i++) { e = m[i] < e ? m[i] : e + (m[i] - e) * r; g[i] = e; }
  // Kazanc inisini yumusat
  float s = 0; int w = look;
  for (int k = 0; k < w; k++) s += g[(n - w + k) % n];
  for (int i = 0; i < n; i++) { t[i] = s / w; s += g[i] - g[(i - w + n) % n]; }
  memcpy(g, t, 4 * n);
  free(t); free(m);
}
