// Kizil ay, bulutlar ve gotik sehir. Kipler: 0 gok (opak), 1 sehir (saydam), 2 bulut seridi (saydam, yatayda dikissiz)
// gcc -O3 -march=native -ffast-math -fopenmp sky.c -o sky -lm ; ./sky kip W H olcek boya cikti [dawn]
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
typedef struct { float x, y, z; } V;
static inline V v3(float a, float b, float c) { V r = {a, b, c}; return r; }
static inline V add(V a, V b) { return v3(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline V mul(V a, float k) { return v3(a.x * k, a.y * k, a.z * k); }
static inline float cl(float x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
static inline float mix(float a, float b, float k) { return a + (b - a) * k; }
static inline V mixv(V a, V b, float k) { return v3(mix(a.x, b.x, k), mix(a.y, b.y, k), mix(a.z, b.z, k)); }
static inline float st(float a, float b, float x) { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }
static inline float h1(int a, int b) { uint32_t h = (uint32_t)a * 374761393u + (uint32_t)b * 668265263u; h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16; return (h & 0xffffff) / 16777216.f; }
static int ONLY = -1; static float SX = 0; static int PER = 0; // yatay donem (0 yok)
static inline int wr(int i, int p) { return p ? ((i % p) + p) % p : i; }
static float vn(float x, float y, int p) { int i = (int)floorf(x), j = (int)floorf(y); float a = x - i, b = y - j; a = a * a * a * (a * (a * 6 - 15) + 10); b = b * b * b * (b * (b * 6 - 15) + 10); return mix(mix(h1(wr(i, p), j), h1(wr(i + 1, p), j), a), mix(h1(wr(i, p), j + 1), h1(wr(i + 1, p), j + 1), a), b); }
static float fbm(float x, float y, int o, int p) { float s = 0, a = .5f, n = 0; for (int i = 0; i < o; i++) { s += a * vn(x + i * 31, y + i * 17, p); n += a; a *= .52f; x = x * 2; y = y * 2; p *= 2; } return s / n; }
static float MX, MY, MR; static int DAWN = 0;
// Bulut yogunlugu
static float bil(float x, float y, int o) { float s = 0, a = .5f, n = 0; for (int i = 0; i < o; i++) { s += a * fabsf(vn(x + i * 13, y + i * 29, 0) * 2 - 1); n += a; a *= .5f; x *= 2.03f; y *= 2.03f; } return 1 - s / n; }
static float dens(float x, float y, float cov) { x += SX; float w0 = fbm(x * .0026f + 3, y * .0042f, 4, 0); float q = .5f * fbm(x * .0032f + w0 * .9f, y * .0072f + w0 * .7f, 5, 0) + .5f * (bil(x * .0058f + w0, y * .0118f + w0 * .6f, 5) - .22f); return st(cov, cov + .15f, q); }
static float dens0(float x, float y, float cov) { float w = fbm(x * .0032f + 3, y * .006f, 4, PER ? PER : 0); float d = fbm(x * .0042f + w * 1.1f, y * .0095f + w * .8f, 6, 0); return st(cov, cov + .26f, d); }
static float densP(float x, float y, float W) { // dikissiz: iki kopyayi karistir
  float t = x / W; float a = fbm(x * .0052f, y * .012f, 6, 0), b = fbm((x - W) * .0052f, y * .012f, 6, 0); return mix(a, b, st(.0f, 1.f, t)); }
static inline float fr2(float x) { return x - floorf(x); }
static float smin(float a, float b, float k) { float h = cl(.5f + .5f * (b - a) / k); return mix(b, a, h) - k * h * (1 - h); }
// Kule silueti: isaretli uzaklik benzeri; ic negatif
static float tower(float x, float y, float cx, float w, float top, float sp, int kind) {
  float a = fabsf(x - cx); float body = fmaxf(a - w, top - y); // govde (y asagi artar, top tepe)
  float cap = 9; float s = (y - (top - sp)) / sp; // sivri kulah
  float ww = (w + 3) * powf(cl(s), kind == 1 ? 1.25f : .95f); float cone = y < top + 2 ? fmaxf(a - ww, (top - sp) - y) : 9; cap = fminf(body, cone);
  // Kosede kucuk kuleler
  if (w > 13) for (int q = -1; q <= 1; q += 2) { float b = fabsf(x - cx - q * w); float s2 = (y - (top - sp * .42f)) / (sp * .42f); float c2 = y < top ? fmaxf(b - 4.2f * cl(s2), (top - sp * .42f) - y) : fmaxf(b - 3.6f, 0) + (y > top + w * 2.2f ? 9 : 0) - .01f; if (y >= top && y <= top + w * 2.2f) c2 = b - 3.6f; cap = fminf(cap, c2); }
  // Dendan
  float bt = fmaxf(a - (w + 2.4f), fabsf(y - top) - 2.2f); cap = fminf(cap, bt); if (kind == 2 && y < top) cap = fmaxf(body, -1) > 0 ? fminf(9, fmaxf(a - w - 2, fmaxf(top - 7 - y, (fmodf(fabsf(x - cx) + 40, 7.f) < 3.6f) ? -9 : 9))) : cap; return cap;
}
static float city(float x, float y, int L, float base, int *win) {
  float d = 1e9f; float pitch = L == 0 ? 46 : L == 1 ? 74 : 130; int c = (int)floorf(x / pitch); *win = 0;
  for (int i = c - 2; i <= c + 2; i++) { float r1 = h1(i, L * 7 + 1), r2 = h1(i, L * 7 + 2), r3 = h1(i, L * 7 + 3), r4 = h1(i, L * 7 + 4); float cx = (i + .2f + .6f * r1) * pitch; float w = (L == 0 ? 6 : L == 1 ? 10 : 17) * (.6f + .9f * r2); float H = (L == 0 ? 80 : L == 1 ? 120 : 150) * (.4f + 1.15f * r3 * r3 + .25f * r4); float sp = H * (.4f + .6f * r4); d = fminf(d, tower(x, y, cx, w, base - H, sp, r1 > .72f ? 2 : r2 > .5f)); }
  // Evler: sirt sirta catilar
  float hp = L == 0 ? 19 : L == 1 ? 30 : 52; int k = (int)floorf(x / hp); float q = h1(k, L + 40); float u = fabsf(x / hp - k - .5f) * 2; float roof = base - (L == 0 ? 12 : L == 1 ? 18 : 24) - hp * .5f * q - (1 - u) * hp * .42f; d = fminf(d, roof - y); return d;
}
int main(int ac, char **av) {
  if (getenv("LAYER")) ONLY = atoi(getenv("LAYER")); if (getenv("SX")) SX = atof(getenv("SX")); int mode = atoi(av[1]), W = atoi(av[2]), H = atoi(av[3]); float K = atof(av[4]); int paint = atoi(av[5]); DAWN = ac > 7; size_t N = (size_t)W * H; V *c = malloc(N * sizeof(V)), *d2 = malloc(N * sizeof(V)); float *al = malloc(N * 4);
  float ww = W / K, hh = H / K; MX = ww * .5f; MY = hh * .33f; MR = 235;
#pragma omp parallel for schedule(dynamic, 8)
  for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) {
    size_t n = (size_t)j * W + i; float x = (i + .5f) / K, y = (j + .5f) / K; float v = y / hh; al[n] = 1; float dx = x - MX, dy = y - MY, r = sqrtf(dx * dx + dy * dy);
    if (mode == 0) {
      V s = DAWN ? mixv(mixv(v3(.10f, .16f, .36f), v3(.52f, .34f, .52f), st(.05f, .45f, v)), v3(1.f, .66f, .36f), st(.38f, .78f, v)) : mixv(mixv(v3(.028f, .022f, .075f), v3(.17f, .035f, .115f), st(0, .5f, v)), v3(.46f, .085f, .10f), st(.4f, .95f, v));
      // Yildizlar
      if (!DAWN) { int a = (int)(x / 9), b = (int)(y / 9); float t = h1(a, b); if (t > .965f) { float sx = (a + .2f + .6f * h1(a, b + 9)) * 9, sy = (b + .2f + .6f * h1(b, a + 5)) * 9; float q = (x - sx) * (x - sx) + (y - sy) * (y - sy); s = add(s, mul(v3(1.f, .85f, .9f), .75f * expf(-q * 1.6f) * (1 - st(.25f, .6f, v)) * h1(a, 3))); } }
      // Hale
      float g = expf(-fmaxf(0, r - MR) / 60) * .55f + expf(-fmaxf(0, r - MR) / 230) * .42f; s = add(s, mul(DAWN ? v3(1.f, .72f, .4f) : v3(.95f, .24f, .10f), g * (DAWN ? .7f : .62f)));
      // Ay yuzu
      float m = 1 - st(-1.2f, 1.2f, r - MR); if (m > 0) {
        if (DAWN) s = mixv(s, v3(1.f, .97f, .84f), m); else {
        float nz = sqrtf(cl(1 - r * r / (MR * MR))); float px = dx / (.35f + .65f * nz), py = dy / (.35f + .65f * nz); float ma = fbm(px * .0068f + 7, py * .0068f + 3, 5, 0), f2 = fbm(px * .03f, py * .03f + 9, 5, 0); float sea = st(.36f, .68f, ma); float cr = 0; for (int q = 0; q < 26; q++) { float ca = h1(q, 71) * 6.283f, cq = sqrtf(h1(q, 72)) * MR * .9f, cs = 7 + 26 * h1(q, 73) * h1(q, 74); float ex = dx - cosf(ca) * cq, ey = dy - sinf(ca) * cq; float e = sqrtf(ex * ex + ey * ey) / cs; if (e < 1.5f) { float rim = expf(-(e - 1) * (e - 1) * 34), bowl = 1 - st(.7f, 1.f, e); float side = (ex + ey) / (cs * 1.42f); cr += rim * .10f * (1 - side * .8f) - bowl * .10f + bowl * side * .10f; } }
        V a = mixv(v3(1.f, .60f, .33f), v3(.80f, .25f, .14f), sea * .9f); a = mul(a, .66f + .55f * f2 + cr); a = mul(a, .55f + .45f * powf(nz, .55f)); a = mixv(a, v3(1.f, .80f, .52f), .30f * st(.9f, -.6f, (dy + dx * .3f) / MR)); s = mixv(s, a, m); } }
      // Bulutlar: ayin onunden gecen, kenari isikli
      float cov = mix(.555f, .43f, st(.10f, .72f, v)) + .05f * expf(-r * r / (190.f * 190.f)); float D = dens(x, y, cov); if (D > 0) { float ld = 1 / (r + 1); float sx = -dx * ld, sy = -dy * ld; float o = 0; for (int q = 1; q <= 4; q++) o += dens(x + sx * q * 9, y + sy * q * 9, cov); float lit = expf(-o * .62f); float near = expf(-r / 430); V dk = DAWN ? mixv(v3(.42f, .33f, .52f), v3(.78f, .46f, .42f), st(.2f, .8f, v)) : mixv(v3(.055f, .025f, .075f), v3(.19f, .035f, .065f), st(.15f, .8f, v)); V li = DAWN ? v3(1.f, .86f, .66f) : mixv(v3(.62f, .13f, .13f), v3(1.f, .52f, .26f), near); V cc = mixv(dk, li, cl(lit * (.22f + 1.75f * near) + (DAWN ? .22f : 0))); s = mixv(s, cc, D * (r < MR ? .93f : .96f)); }
      // Ufuk pusu
      s = mixv(s, DAWN ? v3(1.f, .74f, .5f) : v3(.42f, .075f, .085f), .5f * st(.7f, 1.05f, v)); c[n] = s;
    } else if (mode == 1) {
      V s = v3(0, 0, 0); float A = 0;
      for (int L = 0; L < 3; L++) { if (ONLY >= 0 && L != ONLY) continue; int w; float base = hh * (L == 0 ? .50f : L == 1 ? .64f : .84f); float X = x + L * 377; if (y < base - 330) continue; float d = city(X, y, L, base, &w); if (d < .8f) {
          float e = .7f; float gx = city(X + e, y, L, base, &w) - city(X - e, y, L, base, &w), gy = city(X, y + e, L, base, &w) - city(X, y - e, L, base, &w); float gl = sqrtf(gx * gx + gy * gy) + 1e-5f; gx /= gl; gy /= gl; float lx = MX - x, ly = MY - y, ll = sqrtf(lx * lx + ly * ly); float f = (gx * lx + gy * ly) / ll; float rim = cl(f) * expf(-fmaxf(0, -d) / (L == 2 ? 2.2f : 1.4f));
          V far = DAWN ? (L == 0 ? v3(.72f, .52f, .58f) : L == 1 ? v3(.5f, .36f, .48f) : v3(.27f, .2f, .32f)) : (L == 0 ? v3(.25f, .05f, .085f) : L == 1 ? v3(.12f, .028f, .062f) : v3(.045f, .016f, .042f)); V fog = DAWN ? v3(1.f, .72f, .52f) : v3(.44f, .085f, .09f); float bh = st(base - (L == 2 ? 60 : 110), base + (L == 2 ? 190 : 45), y); bh = cl(bh + .22f * (fbm(x * .009f + L * 9, y * .02f, 4, 0) - .5f)); V b = mixv(far, fog, bh * (L == 0 ? .92f : L == 1 ? .85f : .5f)); float hp = L == 0 ? 19 : L == 1 ? 30 : 52; float br = h1((int)floorf(X / hp), L + 60), u2 = fr2(X / hp); b = mul(b, .72f + .5f * br - .22f * st(.75f, 1.f, u2) + .1f * vn(X * .22f, y * .5f, 0)); b = add(b, mul(DAWN ? v3(1.f, .8f, .55f) : v3(1.f, .34f, .14f), rim * (L == 0 ? .5f : .85f)));
          // Pencereler
          float ps = L == 0 ? 7 : L == 1 ? 9 : 13; int a = (int)floorf(X / ps), q = (int)floorf(y / (ps * 1.5f)); float t = h1(a + L * 100, q); if (d < -ps * .42f && t > (DAWN ? .985f : .935f)) { float ux = fabsf(X / ps - a - .5f) * ps, uy = (y / (ps * 1.5f) - q - .5f) * ps * 1.5f; float wv = fmaxf(ux - ps * .13f, uy < 0 ? sqrtf(ux * ux + (uy + ps * .1f) * (uy + ps * .1f)) - ps * .26f : uy - ps * .34f); float g = 1 - st(-.3f, .5f, wv); b = mixv(b, v3(1.f, .66f, .24f), g * .92f); b = add(b, mul(v3(1.f, .38f, .1f), .22f * expf(-fmaxf(0, wv) / 2.4f))); }
          float aa = 1 - st(-.6f, .6f, d); s = mixv(s, b, A > 0 ? aa : 1); A = A + aa * (1 - A); } }
      c[n] = s; al[n] = A;
    } else if (mode == 3) {
      // Arena dis cephesi: uc kat kemer, ustu yikik, icten kor isigi
      float R = ww * .47f, u = (x - ww * .5f) / R; V s = v3(0, 0, 0); float A = 0;
      if (fabsf(u) < 1.02f) {
        float th = asinf(fmaxf(-1, fminf(1, u))); float cu = sqrtf(cl(1 - u * u)); float sag = (1 - cu) * hh * .045f; float Y = y - sag; float br = hh * (.055f + .20f * st(.15f, .62f, u) * (.55f + .45f * vn(u * 9 + 3, 1, 0)) + .05f * st(-.55f, -.95f, u)); float bw = .5f * fbm(u * 26, 4, 3, 0) * hh * .05f; float top = hh * .10f + br + bw; float base = hh * .98f; if (Y > top && y < base) {
          float tier = (Y - hh * .10f) / (hh * .245f); int k = (int)floorf(tier); float f = tier - k; float n = 26; float a = th / 3.14159265f * n; int i2 = (int)floorf(a); float g = a - i2 - .5f; float aw = fabsf(g) * 2; float ah = hh * .245f; float px = R * 3.14159265f / n * cu; float X = g * px, Z = (1 - f) * ah; float hw2 = px * .30f, zs = ah * .42f; float d = Z < zs ? fabsf(X) - hw2 : sqrtf((fabsf(X) + hw2 * .5f) * (fabsf(X) + hw2 * .5f) + (Z - zs) * (Z - zs)) - hw2 * 1.5f; if (Z < ah * .07f) d = 5; float light = .35f + .65f * cu;
          V b = DAWN ? mixv(v3(.40f, .27f, .36f), v3(.74f, .5f, .48f), st(-.6f, .8f, u)) : mixv(v3(.070f, .022f, .05f), v3(.20f, .050f, .075f), light); float nse = fbm(th * 60, Y * .12f, 4, 0); b = mul(b, .62f + .75f * nse); int tr = k;
          // Silmeler ve yarim sutunlar
          float co = st(.93f, .96f, f) + (1 - st(.03f, .06f, f)); b = mul(b, 1 + .55f * cl(co)); float pil = st(.80f, .84f, aw); b = mul(b, 1 + .38f * pil * (1 - st(.95f, 1.f, aw)) - .3f * st(.95f, 1.f, aw)); float sm = 1 - st(1.6f, 3.2f, fabsf(d - 2.2f)); b = mul(b, 1 + .5f * sm);
          if (d < 0) { float e = st(0, -hw2 * .5f, d); float glow = (h1(i2, tr + 5) > .16f ? 1.f : .25f) * (.55f + .45f * h1(i2, tr)); V in = DAWN ? mixv(v3(.22f, .14f, .22f), v3(1.f, .7f, .42f), .35f * glow) : mixv(v3(.10f, .015f, .03f), v3(1.f, .34f, .08f), glow * (.35f + .65f * (1 - Z / (ah * .8f)))); b = mixv(b, in, st(.6f, -.6f, d) * (.75f + .25f * e)); }
          else if (!DAWN) b = add(b, mul(v3(.55f, .13f, .03f), .55f * expf(-d / 5.f)));
          // Ust kenar ay isigi
          float ed = Y - top; b = add(b, mul(DAWN ? v3(1.f, .72f, .45f) : v3(1.f, .30f, .13f), .9f * expf(-ed / 2.2f))); float fog = st(.55f, 1.f, y / hh); b = mixv(b, DAWN ? v3(1.f, .72f, .52f) : v3(.36f, .07f, .08f), fog * .55f); s = b; A = st(0, 1.4f, ed) * st(1.0f, .985f, fabsf(u)); }
      }
      c[n] = s; al[n] = A;
    } else {
      float D = densP(x, y, ww); float v2 = (y / hh - .55f) / .45f; float env = 1 - st(.35f, 1.f, fabsf(v2)); float a = st(.44f, .72f, D * (.55f + .6f * env)); float up = densP(x, y - 10, ww); float lit = cl((D - up) * 4.5f + .32f); c[n] = DAWN ? mixv(v3(.62f, .44f, .56f), v3(1.f, .82f, .62f), lit) : mixv(v3(.075f, .025f, .06f), v3(.78f, .24f, .16f), lit * .8f); al[n] = a * env;
    }
  }
  if (paint) { int r = paint; float wt[33][33][8]; memset(wt, 0, sizeof wt); for (int y = -r; y <= r; y++) for (int x = -r; x <= r; x++) { float d = sqrtf(x * x + y * y); if (d > r + .3f) continue; float g = expf(-d * d / (2.f * (r * .55f) * (r * .55f))); float an = atan2f(y, x) / 6.2831853f * 8; for (int k = 0; k < 8; k++) { float q = fabsf(an - k); q = fminf(q, 8 - q); wt[y + r][x + r][k] = (d < .5f ? .125f : cl(1 - q)) * g; } }
#pragma omp parallel for schedule(dynamic, 8)
    for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) { if (mode && al[(size_t)j * W + i] <= 0) { d2[(size_t)j * W + i] = c[(size_t)j * W + i]; continue; } float sw[8] = {0}, sq[8] = {0}; V me[8]; memset(me, 0, sizeof me); for (int y = -r; y <= r; y++) { int jj = j + y; if (jj < 0 || jj >= H) continue; for (int x = -r; x <= r; x++) { int ii = i + x; if (mode == 2) ii = (ii + W) % W; if (ii < 0 || ii >= W) continue; size_t m = (size_t)jj * W + ii; if (al[m] <= 0) continue; const float *w = wt[y + r][x + r]; V q = c[m]; float l = q.x * q.x + q.y * q.y + q.z * q.z; for (int k = 0; k < 8; k++) if (w[k] > 0) { sw[k] += w[k]; me[k] = add(me[k], mul(q, w[k])); sq[k] += l * w[k]; } } } V s = v3(0, 0, 0); float t = 0; for (int k = 0; k < 8; k++) { if (sw[k] <= 0) continue; V m = mul(me[k], 1 / sw[k]); float va = fmaxf(0, sq[k] / sw[k] - (m.x * m.x + m.y * m.y + m.z * m.z)); float w = 1 / (1 + powf(va * 2600, 3.f)); s = add(s, mul(m, w)); t += w; } d2[(size_t)j * W + i] = mul(s, 1 / t); }
    c = d2; }
  uint8_t *o = malloc(N * 4); for (size_t n = 0; n < N; n++) { uint32_t q = (uint32_t)n * 2654435761u; float di = ((q >> 16) & 255) / 255.f - .5f; o[n * 4] = (uint8_t)(cl(c[n].x) * 254 + .5f + di * .9f); o[n * 4 + 1] = (uint8_t)(cl(c[n].y) * 254 + .5f + di * .9f); o[n * 4 + 2] = (uint8_t)(cl(c[n].z) * 254 + .5f + di * .9f); o[n * 4 + 3] = (uint8_t)(cl(al[n]) * 255 + .5f); }
  FILE *f = fopen(av[6], "wb"); fwrite(o, 4, N, f); fclose(f); return 0;
}
