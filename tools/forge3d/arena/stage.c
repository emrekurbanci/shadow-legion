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
#define HH 640.f
static float X0 = -760.f, WW = 1520.f;
// Kip 0: butun arena, 1: one gelen alt duvar, 2: tepeden zemin (film), 3: yalniz duvar (film), 4: kapisiz duvar
static float Y0 = -870.f, WH = 1620.f; static int BOT = 0, NOG = 0, FILM = 0;
typedef struct { float h, r; V a, e; } M;
static uint8_t *SG; static int SGn = 1600;
static float sigil(float x, float y) { float u = (x + 200) * 4, v = (y + 200) * 4; int i = (int)u, j = (int)v; if (i < 0 || j < 0 || i >= SGn - 1 || j >= SGn - 1) return 0; float a = u - i, b = v - j; return mix(mix(SG[j * SGn + i], SG[j * SGn + i + 1], a), mix(SG[(j + 1) * SGn + i], SG[(j + 1) * SGn + i + 1], a), b) / 255.f; }

static const float GX[9] = {-400, 0, 400, -640, -640, 640, 640, -320, 320}, GY[9] = {-640, -640, -640, -240, 240, -240, 240, 640, 640};
static const float TX[12] = {-250, 250, -250, 250, -520, 520, -520, 520, -520, 520, 0, 0}, TY[12] = {-210, -210, 210, 210, -470, -470, 0, 0, 470, 470, -500, 500};

// Tas dokusu: d kenar uzakligi, (dx,dy) merkezden, kimlik
static M slab(float d, float px, float py, float dx, float dy, int ia, int ib, float tone) {
  M m; float n = fbm(px * .055f, py * .055f, 4), nf = fbm(px * .33f, py * .33f, 3), nc = fbm(px * .11f + 40, py * .11f, 3);
  d += (nc - .5f) * 5.f - mx(0, nf - .62f) * 7;
  float t1 = h1(ia, ib), t2 = h1(ib + 7, ia - 3), t3 = h1(ia * 3 + 1, ib * 5);
  float bev = 1 - expf(-mx(d, 0) / 2.2f);
  m.h = bev * 4.2f + ((t1 - .5f) * .055f * dx + (t2 - .5f) * .055f * dy) * st(0, 6, d) + (n - .5f) * 2.4f + (nf - .5f) * .8f + (t3 - .5f) * 1.6f;
  // Asinmis: ortasi hafif cukur
  V a = mixv(v3(.165f, .172f, .215f), v3(.31f, .312f, .355f), .12f + .66f * t1);
  a = mixv(a, v3(.29f, .25f, .262f), .6f * t2 * t2);
  float v = tone * (.62f + .72f * n) * (.86f + .28f * nf);
  m.a = mul(a, v);
  // Leke
  float s = st(.56f, .74f, fbm(px * .021f + 9, py * .021f - 4, 4)); m.a = mul(m.a, 1 - .42f * s);
  m.r = mix(.78f, .3f, st(.47f, .66f, fbm(px * .014f - 20, py * .014f + 11, 4)));
  // Catlak
  if (t3 > .62f) { float w = 34 + 26 * t1; float qx = px / w + (nf - .5f) * .22f + n * .5f, qy = py / w + (nc - .5f) * .3f; float e = voro(qx, qy, 0, 0, 0) * w; float c = 1 - st(.25f, 1.7f, e); c *= st(.42f, .56f, fbm(px * .03f + 70, py * .03f, 2)); m.h -= 2.8f * c; m.a = mul(m.a, 1 - .75f * c); }
  float gap = 1 - st(-.4f, 1.6f, d); m.h -= gap * 2.5f; m.a = mixv(m.a, v3(.028f, .03f, .055f), gap); m.r = mix(m.r, .95f, gap);
  // Kenar aydinligi: asinmis kose
  m.a = mul(m.a, 1 + .5f * g2(d - 2.4f, 1.3f) * (.4f + nf)); m.e = v3(0, 0, 0); return m;
}

static M floorM(float x, float y) {
  float X = x, Y = y / S, r = sqrtf(X * X + Y * Y), th = atan2f(Y, X); M m;
  const float R0 = 184, R1 = 194, R2 = 262, R3 = 270, R4 = 346, R5 = 358;
  float bx = HW - 62, by = HH / S - 62;
  if (r < R0) {
    // Muhur tasi: cilali kara tas, oyuk cizgiler
    m = slab(mn(R0 - r, 40), X, Y, 0, 0, 1, 1, .8f);
    float q = r < 60 ? 0 : 1; int k = (int)floorf((th / 6.2831853f + .5f) * 8 + .5f); (void)q; (void)k;
    m.h = 3.5f + (fbm(X * .05f, Y * .05f, 4) - .5f) * 1.6f; m.a = mul(m.a, .82f); m.r = .3f;
    float g = st(.5f, .85f, sigil(X, Y)); m.h -= 2.6f * g; m.a = mixv(m.a, v3(.03f, .1f, .15f), .8f * g);
    float ed = R0 - r; float gp = 1 - st(.3f, 2.4f, ed); m.h -= 3 * gp; m.a = mul(m.a, 1 - .8f * gp);
  } else if (r < R1 || (r > R2 && r < R3) || (r > R4 && r < R5)) {
    float a = r < R1 ? R0 : r < R3 ? R2 : R4, b = r < R1 ? R1 : r < R3 ? R3 : R5; float d = mn(r - a, b - r); int seg = (int)floorf((th / 6.2831853f + .5f) * (r < R1 ? 24 : r < R3 ? 32 : 48));
    // Kakma maden kusak
    float n = fbm(X * .12f, Y * .12f, 3); m.h = 5.4f * (1 - expf(-mx(0, d) / 1.6f)); float t = fr((th / 6.2831853f + .5f) * (r < R1 ? 24 : r < R3 ? 32 : 48)); float jd = mn(t, 1 - t) * r * 6.2831853f / (r < R1 ? 24 : r < R3 ? 32 : 48); m.h -= 2 * (1 - st(.2f, 1.4f, jd));
    m.a = mul(r > R4 ? v3(.2f, .2f, .27f) : v3(.42f, .3f, .15f), .55f + .7f * n + .12f * h1(seg, 5)); m.r = .3f; m.e = v3(0, 0, 0); float gp = 1 - st(0, 1.4f, d); m.a = mul(m.a, 1 - .85f * gp);
    // Rivet
    float rv = sqrtf(jd * jd + (r - .5f * (a + b)) * (r - .5f * (a + b))); m.h += 1.6f * st(2.6f, 1.2f, rv);
  } else if (r < R2 || r < R4) {
    int out = r > R2; float a = out ? R3 : R1, b = out ? R4 : R2; int n = out ? 34 : 22; float u = (th / 6.2831853f + .5f) * n + (out ? .5f : 0); int k = (int)floorf(u); float f = u - k; float arc = r * 6.2831853f / n;
    float w = .5f + (h1(k, 77) - .5f) * .0f; (void)w; float d = mn(mn(r - a, b - r), mn(f, 1 - f) * arc); float dr = r - .5f * (a + b), da = (f - .5f) * arc;
    m = slab(d, X, Y, cosf(th) * dr - sinf(th) * da, sinf(th) * dr + cosf(th) * da, k + (out ? 900 : 500), out + 3, 1.04f);
  } else {
    // Capraz buyuk plakalar
    float q = 92, u = (X + Y) * .70710678f / q, v = (X - Y) * .70710678f / q; int i = (int)floorf(u), j = (int)floorf(v); float fu = u - i, fv = v - j; float ct = h1(i + 31, j - 17);
    float d = mn(mn(fu, 1 - fu), mn(fv, 1 - fv)) * q; float du = (fu - .5f) * q, dv = (fv - .5f) * q; int ia = i * 2 + 100, ib = j * 2;
    // Bazi plakalar ikiye, bazilari dorde bolunur
    if (ct > .72f) { d = mn(d, fabsf(fu - .5f) * q); ia += fu > .5f; du = (fr(fu * 2) - .5f) * q * .5f; }
    else if (ct > .5f) { d = mn(d, fabsf(fv - .5f) * q); ib += fv > .5f; dv = (fr(fv * 2) - .5f) * q * .5f; }
    else if (ct > .4f) { d = mn(d, mn(fabsf(fv - .5f), fabsf(fu - .5f)) * q); ib += fv > .5f; ia += fu > .5f; dv = (fr(fv * 2) - .5f) * q * .5f; du = (fr(fu * 2) - .5f) * q * .5f; }
    float wall = mn(bx - fabsf(X), by - fabsf(Y)); d = mn(d, mn(r - R5, wall > 0 ? wall : 99));
    if (wall < 0) {
      // Duvar boyu bordur
      float bd = -wall; int side = bx - fabsf(X) < by - fabsf(Y); float along = side ? Y : X; float L = 104; float s = along / L + .5f; int k = (int)floorf(s); float f = s - k; int sg = side ? (X > 0) : 2 + (Y > 0);
      if (bd < 9) { m = slab(mn(bd, 9 - bd), X, Y, 0, 0, sg, k, .8f); m.h = 2.2f * (1 - expf(-mn(bd, 9 - bd) / 1.6f)) - 1.5f; m.a = mul(m.a, .55f); return m; }
      d = mn(mn(bd - 9, 62 - bd), mn(f, 1 - f) * L); return slab(d, X, Y, side ? bd - 35 : (f - .5f) * L, side ? (f - .5f) * L : bd - 35, 700 + sg * 40 + k, sg, .94f);
    }
    m = slab(d, X, Y, (du + dv) * .7f, (du - dv) * .7f, ia, ib, 1.f);
  }
  // Molozlar: duvar dibinde ve seyrek ortada
  float ed = mn(HW - fabsf(X), HH / S - fabsf(Y)); float dens = .05f + .5f * g2(ed, 60); if (r > R5) {
    for (int o = 0; o < 2; o++) { float q = o ? 7.5f : 15; int a, b; float f1; voro(X / q + 31 * o, Y / q, &a, &b, &f1); float t = h1(a + 11, b + 5 + o * 50); if (t < dens * (o ? 1.1f : .4f)) { float rr = .24f + .2f * h1(b, a); float k = 1 - f1 / rr; k += (fbm(X * .4f, Y * .4f, 2) - .5f) * .4f; if (k > 0) { float dm = sqrtf(cl(k)); m.h += dm * q * .5f; V c = mul(mixv(v3(.24f, .25f, .33f), v3(.36f, .33f, .36f), h1(a, b)), .6f + .6f * fbm(X * .3f, Y * .3f, 3)); m.a = mixv(m.a, c, st(0, .16f, k)); m.r = .85f; } } }
  }
  // Kapidan sizan kor catlaklari
  float hot = 0; for (int i = 0; i < 9; i++) { float dx = x - GX[i], dy = y - GY[i]; hot = mx(hot, 1 - sqrtf(dx * dx + dy * dy) / 210); }
  if (hot > 0) { float w = 46; float nx = fbm(X * .05f, Y * .05f, 3), ny = fbm(X * .05f + 9, Y * .05f, 3); float e = voro(X / w + nx * .9f, Y / w + ny * .9f, 0, 0, 0) * w; float k = hot * hot; float wd = 2.6f * k + .2f; float c = (1 - st(wd * .5f, wd + .9f, e)) * st(.05f, .3f, hot) * st(.4f, .55f, fbm(X * .02f + 5, Y * .02f, 2) + hot * .35f); m.h -= 3 * c; m.a = mul(m.a, 1 - .8f * c); m.e = add(m.e, mul(v3(1.7f, .42f, .06f), c * (.35f + 1.1f * k))); }
  return m;
}

// Sivri kemer: ic negatif. a0 yari en, zs uzengi
static inline float arch(float a, float z, float a0, float zs, float k) { a = fabsf(a); if (z < zs) return a - a0; float c = k * a0; return sqrtf((a + c) * (a + c) + (z - zs) * (z - zs)) - (a0 + c); }
static M brick(float u, float z, float bh, float bw, float tone, int sd) { int r = (int)floorf(z / bh); float o = (r & 1) * .5f + h1(r, sd) * .2f; float s = u / bw + o; int k = (int)floorf(s); float d = mn(mn(fr(s), 1 - fr(s)) * bw, mn(fr(z / bh), 1 - fr(z / bh)) * bh); M m = slab(d * 1.05f, u, z, (fr(s) - .5f) * bw, (fr(z / bh) - .5f) * bh, k + sd * 50, r, tone); m.h *= .55f; return m; }
static V glass(float u, float z, int sd) {
  int a, b; float f; float e = voro(u / 9.5f, z / 12.f, &a, &b, &f); float t = h1(a + sd, b); V c = t < .34f ? v3(1.f, .1f, .16f) : t < .56f ? v3(.62f, .1f, .75f) : t < .78f ? v3(1.f, .45f, .12f) : v3(.25f, .3f, .95f);
  return mul(c, st(.045f, .12f, e) * (.65f + .6f * vn(u * .2f, z * .2f)));
}
static M wallM(float u, float z) {
  float t = (u + 100) / 200; int k = (int)floorf(t); float cx = k * 200.f, a = u - cx; int gate = !NOG && (k & 1) == 0 && k >= -2 && k <= 2; int nich = NOG || (k & 1) != 0;
  M m = brick(u, z, 17.5f, 44, .95f, 3);
  if (z < 170) {
    float a0 = gate ? 57 : 38, zs = gate ? 70 : 92, z0 = gate ? -9 : 46, ka = gate ? .62f : .8f;
    if (gate || nich) {
      float d = arch(a, z, a0, zs, ka); float dz = z0 - z; float D = nich ? mx(d, dz) : d; float W = gate ? 20 : 13;
      if (D < W) {
        // Kaval silmeler
        if (D > 0) {
          float p = D / W; float prof = 13 * (1 - p) * 0 + 5 + 6.5f * fabsf(sinf(p * 3.14159f * (gate ? 3 : 2))) * (1 - .3f * p) + 6 * p; m.h = prof; float ang = atan2f(z - zs, a) * (a0 + D); float s = z < zs ? z / 15 : ang / 15; float j = mn(fr(s), 1 - fr(s)) * 15; m.h -= 2.4f * (1 - st(.2f, 1.6f, j)); float n = fbm(u * .15f, z * .15f, 3); m.a = mul(mixv(v3(.26f, .27f, .37f), v3(.36f, .33f, .38f), h1((int)floorf(s), k)), .6f + .6f * n); m.r = .7f; m.e = v3(0, 0, 0);
        } else if (gate) {
          // Karanlik gecit, icten kor
          m.h = -34; float n = fbm(u * .03f + 4, z * .03f - 9, 4); float gl = expf(-z / 62) * (1 - .55f * fabsf(a) / a0); m.a = v3(.05f, .03f, .05f); m.e = mul(v3(1.5f, .3f, .05f), gl * (.45f + 1.0f * n)); m.r = 1;
          float in = st(0, 9, -D); m.e = mul(m.e, .35f + .65f * in);
          // Kaldirilmis demir parmaklik
          float bz = 84; if (z > bz - 12) { float bx = fr(a / 15.f + .5f) - .5f; bx = fabsf(bx * 15); float w = z < bz ? 2.4f * cl((z - bz + 12) / 12) : 2.4f; float hz = fabsf(fr((z - bz) / 20 - .25f) - .5f) * 20; int bar = bx < w || (z > bz && hz > 10 - 2.1f); if (bar) { float q = bx < w ? sqrtf(1 - (bx / w) * (bx / w)) : .7f; m.h = -16 + 4 * q; m.a = mul(v3(.16f, .15f, .2f), .8f + .4f * n); m.e = v3(0, 0, 0); m.r = .35f; } }
        } else {
          // Vitray: iki ince pencere ve gul
          float d1 = arch(fabsf(a) - 18, z, 13.5f, 86, .8f); d1 = mx(d1, z0 + 5 - z); float dr = sqrtf(a * a + (z - 121) * (z - 121)) - 12.5f; float dp = mn(d1, dr);
          m.h = -4 + 5 * st(-1, 4, dp); m.a = mul(v3(.24f, .24f, .33f), .7f + .5f * fbm(u * .2f, z * .2f, 3)); m.r = .8f; m.e = v3(0, 0, 0);
          if (dp < 0) { m.h = -14; m.a = v3(.05f, .03f, .06f); V g = glass(u, z, k); if (dr < 0) { float an = atan2f(z - 121, a); float sp = fabsf(fr(an / 6.28318f * 8) - .5f) * 2; float rr = dr + 12.5f; g = mul(mixv(v3(1.f, .55f, .16f), v3(1.f, .1f, .14f), st(3, 9, rr)), st(.06f, .16f, 1 - sp) * (rr < 3.6f ? 1.3f : 1)); } m.e = mul(g, 1.05f * st(0, 1.6f, -dp)); m.r = .25f; }
        }
      }
      if (nich && z < z0 && z > z0 - 9 && fabsf(a) < a0 + 15) { m.h = 12 - .5f * (z0 - z); m.a = v3(.3f, .3f, .4f); }
    }
  }
  // Demet sutun
  float b = fabsf(fabsf(a) - 100); if (z < 172) {
    float base = z < 24 ? 1 : 0; float w = z < 9 ? 27 : z < 24 ? 23 : z > 156 ? 17 + (z - 156) * .55f : z > 150 ? 20 : 17;
    if (b < w) {
      float h; if (base) h = z < 9 ? 24 : 20; else if (z > 150) h = 17 + (z - 150) * .35f; else { h = 14 * sqrtf(cl(1 - (b / 12) * (b / 12))) + 4; float s1 = fabsf(b - 12.5f); if (s1 < 4.6f) h = mx(h, 6 + 7 * sqrtf(1 - (s1 / 4.6f) * (s1 / 4.6f))); float rg = fr(z / 46 + .1f) * 46; if (rg < 5) h += 2.2f; else if (rg < 6.4f) h -= 1; }
      if (base) { float e = mn(w - b, mn(z < 9 ? 9 - z : 24 - z, 9)); h -= 5 * expf(-e / 2); }
      float n = fbm(u * .14f, z * .1f, 4); m.h = h; m.a = mul(v3(.29f, .3f, .4f), .55f + .75f * n); m.r = .62f; m.e = v3(0, 0, 0);
    }
  }
  // Konsol dizisi, silme, balkon
  if (z >= 160 && z < 176 && b > 21) { float p = fr(u / 20) - .5f; float d = arch(p * 20, z, 6.5f, 164, .5f); m.h = d > 0 ? 11 : 1; m.a = mul(v3(.27f, .28f, .37f), .6f + .7f * fbm(u * .2f, z * .2f, 3)); m.e = v3(0, 0, 0); }
  if (z >= 176 && z < 194) { float q = (z - 176) / 18; m.h = 15 + 8 * (q < .3f ? q / .3f : q < .55f ? 1 - (q - .3f) * 1.4f : q < .62f ? .3f : 1.05f); m.a = mul(v3(.3f, .31f, .41f), .55f + .75f * fbm(u * .1f, z * .25f, 4)); m.r = .6f; m.e = v3(0, 0, 0); }
  if (z >= 194) {
    float p = fr(u / 25) - .5f; float d = arch(p * 25, z, 8, 207, .7f); int ci = (int)floorf(u / 25);
    if (z > 223) { m.h = 20 - 3 * g2(z - 223, 1.5f); m.a = mul(v3(.27f, .28f, .38f), .55f + .7f * fbm(u * .12f, z * .3f, 3)); m.e = v3(0, 0, 0); }
    else if (d < 0 && z > 196) {
      m.h = -10; m.a = v3(.02f, .015f, .035f); m.e = v3(.035f, .008f, .02f); m.r = 1;
      if (h1(ci, 8) > .32f) { float ex = p * 25 - (h1(ci, 9) - .5f) * 4, ez = z - 206 - h1(ci, 10) * 4; float body = sqrtf(ex * ex + (ez + 3) * (ez + 3) * .5f) - 6.2f; if (body < 0) m.e = v3(0, 0, 0); float ey = sqrtf((fabsf(ex) - 2.2f) * (fabsf(ex) - 2.2f) * .5f + (ez - .35f * fabsf(ex)) * (ez - .35f * fabsf(ex)) * 1.8f); m.e = add(m.e, mul(h1(ci, 12) > .3f ? v3(2.f, .4f, .1f) : v3(2.f, .9f, .25f), st(1.35f, .5f, ey))); }
    } else { m.h = 12 + 3 * g2(d - 2, 1.6f); m.a = mul(v3(.27f, .28f, .37f), .55f + .7f * fbm(u * .2f, z * .2f, 3)); m.e = v3(0, 0, 0); }
  }
  // Pas ve is
  float s = st(.5f, .75f, fbm(u * .05f, z * .012f, 4)); m.a = mul(m.a, 1 - .4f * s); m.a = mul(m.a, mix(1, .6f, st(120, 230, z)));
  return m;
}
// Duvar ustu: q ic kenardan uzaklik, s duvar boyunca
static M topM(float q, float s, float len, float x, float y) {
  M m; float L = 58; float t = s / L; int k = (int)floorf(t); float f = fr(t) * L; float mer = mn(mn(f, 38 - f), mn(q - 1, 27 - q));
  if (mer > 0) { m = slab(mn(mer + 1, 12), x, y, f - 19, q - 14, k + 40, 77, 1.12f); m.h = 30 + m.h * .7f; return m; }
  int c = q < 28 ? 0 : 1 + (int)((q - 28) / 31); float cq = c == 0 ? mn(q, 28 - q) : mn(fr((q - 28) / 31), 1 - fr((q - 28) / 31)) * 31; float sL = 66; float a = s / sL + c * .37f; int ka = (int)floorf(a); float d = mn(cq, mn(fr(a), 1 - fr(a)) * sL); m = slab(d, x, y, (fr(a) - .5f) * sL, 0, ka + 10 * c, c + 60, .8f); m.h += 10; (void)len; return m;
}

// Alt duvar: ustten gorunen gezinti yolu, onde disler, altta dis yuz. Saydamlik *op.
static M botM(float x, float y, float *op) {
  float g = fabsf(fabsf(x) - 320); M m; *op = 1; float w = 54;
  if (g < w) { *op = 0; return floorM(x, y); }
  float pd = g - w; float top = 632;
  if (pd < 36) { top = 618; if (y < top) *op = 0; float e = mn(mn(pd, 36 - pd), mn(y - top, 678 - y)); if (y < 678) { m = slab(mn(e, 14), x, y, 0, 0, x > 0, 7, 1.2f); m.h = 14 + 1.2f * m.h - 8 * (1 - st(0, 5, e)); if (e > 11 && e < 15) m.h -= 3; return m; } m = brick(x, -y, 17, 40, .7f, 9); m.h += 3; return m; }
  float t = (x + 20) / 58; int k = (int)floorf(t); float f = fr(t) * 58; float mer = mn(mn(f, 38 - f), mn(y - 612, 640 - y));
  if (mer > 0 && f < 38) { m = slab(mn(mer + .6f, 12), x, y, f - 19, y - 626, k + 90, 71, 1.15f); m.h = 14 + .7f * m.h; return m; }
  if (f < 38 && y >= 640 && y < 652) { m = brick(x, y, 14, 60, .6f, 12); m.h = 8 - (y - 640) * .4f; return m; }
  if (y < top) { *op = 0; return floorM(x, y); }
  if (y < 672) { float a = x / 70 + .3f; int ka = (int)floorf(a); m = slab(mn(mn(y - top + 3, 672 - y), mn(fr(a), 1 - fr(a)) * 70), x, y, (fr(a) - .5f) * 70, 0, ka, 66, .85f); m.h += 4; return m; }
  m = brick(x, -y, 17, 44, .62f, 14); if (y < 680) { m.h = 7; m.a = mul(m.a, 1.3f); } return m;
}

typedef struct { V p, c; float r; int kind; } Lt;
static Lt LT[96]; static int LN = 0;
static void light(float x, float y, float z, V c, float r, int kind) { LT[LN++] = (Lt){v3(x, y / S, z), c, r, kind}; }

static int DAWN = 0;
int main(int ac, char **av) {
  DAWN = getenv("DAWN") != NULL;
  BOT = ac > 4 ? atoi(av[4]) : 0; if (BOT == 1) { Y0 = 600; WH = 150; } if (BOT == 2) { S = 1; X0 = -700; WW = 1400; Y0 = -700; WH = 1400; } if (BOT >= 3) { Y0 = -870; WH = 230; } if (BOT == 4) NOG = 1; if (BOT != 1) FILM = BOT; if (BOT > 1) BOT = 0; float K = ac > 1 ? atof(av[1]) : 1.f; const char *out = ac > 2 ? av[2] : "/tmp/g3/arena.ppm"; int paint = ac > 3 ? atoi(av[3]) : 1;
  int W = (int)(WW * K), H = (int)(WH * K); size_t N = (size_t)W * H;
  FILE *f = fopen("/tmp/g3/sigil_mask.pgm", "rb"); int a, b, c; if (fscanf(f, "P5 %d %d %d", &a, &b, &c) != 3) return 1; fgetc(f); SG = malloc(a * b); if (!fread(SG, 1, a * b, f)) return 1; fclose(f); SGn = a;
  float *hh = malloc(N * 4), *ro = malloc(N * 4); uint8_t *rg = malloc(N); uint8_t *al8 = malloc(N); V *al = malloc(N * sizeof(V)), *em = malloc(N * sizeof(V)), *co = malloc(N * sizeof(V));
#pragma omp parallel for schedule(dynamic, 16)
  for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) {
    float x = X0 + (i + .5f) / K, y = Y0 + (j + .5f) / K; size_t n = (size_t)j * W + i; M m; int g = 0;
    int pass = fabsf(fabsf(y) - 240) < 58;
    if (BOT) { float op; m = botM(x, y, &op); g = 3; al8[n] = (uint8_t)(op * 255); }
    else if (FILM == 2) { m = floorM(x, y); }
    else if (y < -HH) { m = wallM(x, -HH - y); g = 1; }
    else if (fabsf(x) > HW && !pass) {
      float q = fabsf(x) - HW; m = topM(q, y + 700 + (x > 0 ? 13 : 0), 0, x, y); g = 2;
      // Gecidi cevreleyen kule
      float pd = fabsf(fabsf(y) - 240) - 58; if (pd < 34 && q < 92) { float e = mn(mn(pd, 34 - pd), mn(q + 4, 92 - q)); M t = slab(mn(e, 14), x, y, 0, 0, (int)(x > 0) * 9 + (int)(y > 0), 5, 1.15f); t.h = 34 + 1.2f * t.h - 14 * (1 - st(0, 5, e)); if (e > 13 && e < 17) t.h -= 3; m = t; }
    } else { m = floorM(x, y); float o = mx(fabsf(x) - HW, y - HH); if (o > 0) { float k = st(20, 118, o); m.e = add(m.e, mul(v3(1.25f, .27f, .04f), k * k * (.35f + .75f * fbm(x * .035f, y * .05f, 4)))); m.a = mul(m.a, .8f); } }
    hh[n] = m.h; ro[n] = m.r; al[n] = m.a; em[n] = m.e; rg[n] = g;
  }
  // Isiklar
  for (int i = 0; i < 12; i++) light(TX[i], TY[i], 48, v3(1.35f, .56f, .15f), 128, 0);
  for (int i = -5; i <= 5; i += 2) light(i * 100.f, -HH + 26, 104, v3(1.f, .45f, .14f), 105, 0);
  for (int i = 0; i < 9; i++) light(GX[i] + (i > 2 && i < 7 ? (GX[i] > 0 ? 26 : -26) : 0), GY[i] + (i < 3 ? 6 : i > 6 ? 30 : 0), 34, v3(1.25f, .24f, .06f), i < 3 ? 125 : 105, 0);
  for (int i = 0; i < 24; i++) { float t = i * .2617994f, q = i & 1 ? 150 : 74; light(cosf(t) * q, sinf(t) * q * S, 26, v3(.012f, .105f, .165f), 78, 0); }
  for (int i = -3; i <= 3; i += 2) light(i * 200.f, -HH + 40, 96, v3(.75f, .1f, .26f), 90, 0);
  V moon = norm(v3(-.55f, -.5f, .67f)), mc = v3(.34f, .47f, .95f); if (DAWN) { moon = norm(v3(-.72f, -.30f, .62f)); mc = v3(3.7f, 2.3f, 1.02f); for (int i = 0; i < LN; i++) LT[i].c = mul(LT[i].c, i < 18 ? .28f : i < 27 ? .8f : .9f); }
  // Bulanik yukseklik: oyuk golgesi
  float *bl = malloc(N * 4), *tm = malloc(N * 4); memcpy(bl, hh, N * 4); int R = (int)(4 * K + .5f);
  for (int p = 0; p < 2; p++) {
#pragma omp parallel for
    for (int j = 0; j < H; j++) { float s = 0; int n = 0; for (int i = -R; i < W; i++) { if (i + R < W) { s += bl[(size_t)j * W + i + R]; n++; } if (i - R - 1 >= 0) { s -= bl[(size_t)j * W + i - R - 1]; n--; } if (i >= 0) tm[(size_t)j * W + i] = s / n; } }
#pragma omp parallel for
    for (int i = 0; i < W; i++) { float s = 0; int n = 0; for (int j = -R; j < H; j++) { if (j + R < H) { s += tm[(size_t)(j + R) * W + i]; n++; } if (j - R - 1 >= 0) { s -= tm[(size_t)(j - R - 1) * W + i]; n--; } if (j >= 0) bl[(size_t)j * W + i] = s / n; } }
  }
#pragma omp parallel for schedule(dynamic, 16)
  for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) {
    size_t n = (size_t)j * W + i; float x = X0 + (i + .5f) / K, y = Y0 + (j + .5f) / K; int g = rg[n];
    int i0 = i > 0 ? i - 1 : i, i1 = i < W - 1 ? i + 1 : i, j0 = j > 0 ? j - 1 : j, j1 = j < H - 1 ? j + 1 : j; if (rg[(size_t)j0 * W + i] != g) j0 = j; if (rg[(size_t)j1 * W + i] != g) j1 = j;
    float gx = (hh[(size_t)j * W + i1] - hh[(size_t)j * W + i0]) * K / mx(1, i1 - i0), gy = (hh[(size_t)j1 * W + i] - hh[(size_t)j0 * W + i]) * K / mx(1, j1 - j0) * (g == 0 ? S : 1);
    V P, NN, view; if (g == 1) { P = v3(x, -HH / S + hh[n], -HH - y); NN = norm(v3(-gx, 1, gy)); view = norm(v3(0, .85f, .53f)); } else { P = v3(x, y / S, hh[n] + (g == 2 ? 60 : 0)); NN = norm(v3(-gx, -gy, 1)); view = norm(v3(0, .62f, .78f)); }
    float ao = cl(1 - mx(0, bl[n] - hh[n]) * .16f); ao *= ao; V A = al[n]; float gl = 1 - ro[n]; float sp = 8 + 90 * gl * gl;
    V L = mul(DAWN ? v3(.27f, .29f, .47f) : v3(.072f, .088f, .178f), ao * (.7f + .3f * NN.z));
    // Ay
    float md = mx(0, dot(NN, moon)); float sh = 1; { float hx = moon.x, hy = moon.y, hz = moon.z; if (g != 1) for (int s = 1; s < 14; s++) { float t = s * 2.4f; int ii = i + (int)(hx * t * K), jj = j + (int)(hy * t * K * S); if (ii < 0 || jj < 0 || ii >= W || jj >= H) break; size_t q = (size_t)jj * W + ii; if (rg[q] != g) break; sh = mn(sh, 1 - cl((hh[q] - hh[n] - hz * t) * .8f)); } }
    L = add(L, mul(mc, .37f * md * sh * (g == 1 ? .5f : 1))); V spec = v3(0, 0, 0); { V hv = norm(add(moon, view)); spec = add(spec, mul(mc, gl * .5f * sh * powf(mx(0, dot(NN, hv)), sp))); }
    for (int k = 0; k < LN; k++) {
      V d = sub(LT[k].p, P); float q = dot(d, d), rr = LT[k].r; if (q > rr * rr * 9) continue; float dl = sqrtf(q); V ld = mul(d, 1 / dl); float at = 1 / (1 + q / (rr * rr) * 4.2f); at *= st(3.f * rr, 1.2f * rr, dl); if (g == 2) at *= .4f; float nd = mx(0, dot(NN, ld)) * .86f + .14f;
      float s2 = 1; if (g == 0 && dl < rr * 2) { for (int s = 1; s < 8; s++) { float t = s * 1.7f; int ii = i + (int)(ld.x * t * K), jj = j + (int)(ld.y * t * K * S); if (ii < 0 || jj < 0 || ii >= W || jj >= H) break; size_t u = (size_t)jj * W + ii; if (rg[u] != g) break; s2 = mn(s2, 1 - .8f * cl((hh[u] - hh[n] - ld.z * t) * .9f)); } }
      L = add(L, mul(LT[k].c, 1.55f * at * nd * s2 * (.35f + .65f * ao))); V hv = norm(add(ld, view)); spec = add(spec, mul(LT[k].c, gl * 1.1f * at * s2 * powf(mx(0, dot(NN, hv)), sp)));
    }
    if (g == 0 && FILM != 2) {
      // Vitraydan dusen isik
      for (int k = -3; k <= 3; k += 2) { float t = (y + HH) / 300; if (t > 0 && t < 1) { float u = (x - k * 200.f - (y + HH) * .42f) / (1 + .35f * t); float z = 46 + (1 - t) * 0 + t * 92; float d1 = arch(fabsf(u) - 18, z, 13.5f, 86, .8f), dr = sqrtf(u * u + (z - 121) * (z - 121)) - 12.5f; float mk = st(2.f, -3.f, mn(d1, dr)); if (mk > 0) { V gc = mixv(glass(u, z, k), v3(.7f, .12f, .3f), .35f); L = add(L, mul(gc, 1.5f * mk * (1 - t) * st(0, .08f, t))); } } }
      // Duvar dibi golge
      float e = mn(HW - fabsf(x), (y + HH) / S); if (e > 0) L = mul(L, 1 - .5f * expf(-e / 20)); float e2 = HH - y; if (e2 > 0) L = mul(L, 1 - .45f * expf(-e2 / 30));
      // Yan duvarin ay golgesi (sagdan sola degil: sol duvar golge dusurur)
      float sx = x + HW; if (sx > 0 && sx < 95 && fabsf(fabsf(y) - 240) > 50) L = mul(L, .55f + .45f * st(60, 95, sx));
    }
    if (DAWN && g == 0 && FILM != 2) { // SAFAK
      float e = x + HW, Y = y / S; float yy = y - e * .20f, w = fabsf(fabsf(yy) - 240); float k = st(196, 176, e + 14 * (fbm(x * .02f, Y * .02f, 3) - .5f)); k *= st(44, 52, w); float beam = st(52, 40, w) * st(760, 60, e) * st(-40, 30, e); V sh2 = v3(.34f, .36f, .56f); L = mixv(L, mul(sh2, ao), .80f * k); L = add(L, mul(v3(.55f, .34f, .13f), beam * (.4f + .6f * mx(0, dot(NN, moon))))); }
    V col = add(mulv(A, mul(L, DAWN ? 2.05f : 2.35f)), mul(spec, .55f)); co[n] = add(col, em[n]);
  }
  // Isima: parlak yerler genis bulanir
  int dw = W / 4, dh = H / 4; V *g1 = calloc((size_t)dw * dh, sizeof(V)), *g2b = malloc((size_t)dw * dh * sizeof(V));
#pragma omp parallel for
  for (int j = 0; j < dh; j++) for (int i = 0; i < dw; i++) { V s = v3(0, 0, 0); for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { V q = co[(size_t)(j * 4 + y) * W + i * 4 + x]; float l = mx(q.x, mx(q.y, q.z)); float k = cl((l - .42f) / .5f); s = add(s, mul(q, k)); } g1[(size_t)j * dw + i] = mul(s, 1 / 16.f); }
  for (int p = 0; p < 3; p++) { int r = (int)((p == 0 ? 3 : p == 1 ? 6 : 10) * K / 1.5f + 1);
#pragma omp parallel for
    for (int j = 0; j < dh; j++) for (int i = 0; i < dw; i++) { V s = v3(0, 0, 0); int n = 0; for (int q = -r; q <= r; q++) { int u = i + q; if (u < 0 || u >= dw) continue; s = add(s, g1[(size_t)j * dw + u]); n++; } g2b[(size_t)j * dw + i] = mul(s, 1.f / n); }
#pragma omp parallel for
    for (int j = 0; j < dh; j++) for (int i = 0; i < dw; i++) { V s = v3(0, 0, 0); int n = 0; for (int q = -r; q <= r; q++) { int u = j + q; if (u < 0 || u >= dh) continue; s = add(s, g2b[(size_t)u * dw + i]); n++; } g1[(size_t)j * dw + i] = mul(s, 1.f / n); } }
  uint8_t *o8 = malloc(N * 3); V *fin = malloc(N * sizeof(V));
#pragma omp parallel for
  for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) {
    size_t n = (size_t)j * W + i; float u = mx(0, mn(dw - 1.001f, (i + .5f) / 4 - .5f)), v = mx(0, mn(dh - 1.001f, (j + .5f) / 4 - .5f)); int a = (int)u, b = (int)v; float p = u - a, q = v - b; V B = mixv(mixv(g1[(size_t)b * dw + a], g1[(size_t)b * dw + a + 1], p), mixv(g1[(size_t)(b + 1) * dw + a], g1[(size_t)(b + 1) * dw + a + 1], p), q);
    V c = add(co[n], mul(B, 1.05f)); float x = X0 + (i + .5f) / K, y = Y0 + (j + .5f) / K;
    // Yer sisi
    if (rg[n] == 0) { float m = st(.42f, .8f, fbm(x * .006f, y * .011f, 5)); c = add(mul(c, 1 - .12f * m), mul(v3(.05f, .07f, .14f), m * .55f)); }
    // Ton: film egrisi, golgeler lacivert
    c = v3(1 - expf(-c.x * 1.55f), 1 - expf(-c.y * 1.55f), 1 - expf(-c.z * 1.55f)); float l = .3f * c.x + .55f * c.y + .15f * c.z; c = add(c, mul(v3(-.012f, .0f, .028f), 1 - st(0, .4f, l))); c = mixv(v3(l, l, l), c, 1.16f); fin[n] = v3(cl(c.x), cl(c.y), cl(c.z));
  }
  // Boyama suzgeci: 8 dilimli Kuwahara
  if (paint) { int r = paint; float wt[33][33][8]; memset(wt, 0, sizeof wt); for (int y = -r; y <= r; y++) for (int x = -r; x <= r; x++) { float d = sqrtf(x * x + y * y); if (d > r + .3f) continue; float g = expf(-d * d / (2.f * (r * .55f) * (r * .55f))); float an = atan2f(y, x) / 6.2831853f * 8; for (int k = 0; k < 8; k++) { float q = fabsf(an - k); q = mn(q, 8 - q); float w = d < .5f ? .125f : cl(1 - q); wt[y + r][x + r][k] = w * g; } }
    V *src = fin; V *dst = co;
#pragma omp parallel for schedule(dynamic, 8)
    for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) { float sw[8] = {0}; V me[8]; float sq[8] = {0}; memset(me, 0, sizeof me); for (int y = -r; y <= r; y++) { int jj = j + y; if (jj < 0 || jj >= H) continue; for (int x = -r; x <= r; x++) { int ii = i + x; if (ii < 0 || ii >= W) continue; const float *w = wt[y + r][x + r]; V c = src[(size_t)jj * W + ii]; float q = dot(c, c); for (int k = 0; k < 8; k++) if (w[k] > 0) { sw[k] += w[k]; me[k] = add(me[k], mul(c, w[k])); sq[k] += q * w[k]; } } } V s = v3(0, 0, 0); float t = 0; for (int k = 0; k < 8; k++) { if (sw[k] <= 0) continue; V m = mul(me[k], 1 / sw[k]); float va = mx(0, sq[k] / sw[k] - dot(m, m)); float w = 1 / (1 + powf(va * 2600, 3.f) + 1e-6f); s = add(s, mul(m, w)); t += w; } dst[(size_t)j * W + i] = mul(s, 1 / t); }
    fin = dst; }
#pragma omp parallel for
  for (size_t n = 0; n < N; n++) { V c = fin[n]; o8[n * 3] = (uint8_t)(cl(c.x) * 255 + .5f); o8[n * 3 + 1] = (uint8_t)(cl(c.y) * 255 + .5f); o8[n * 3 + 2] = (uint8_t)(cl(c.z) * 255 + .5f); }
  f = fopen(out, "wb"); fprintf(f, "P6 %d %d 255\n", W, H); fwrite(o8, 1, N * 3, f); fclose(f); if (BOT) { f = fopen("/tmp/g3/bot_alpha.pgm", "wb"); fprintf(f, "P5 %d %d 255\n", W, H); fwrite(al8, 1, N, f); fclose(f); } return 0;
}
