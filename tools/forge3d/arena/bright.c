// Aydinlik arenalar: 0 kiraz bahcesi, 1 gok tapinagi. gcc -O3 -march=native -ffast-math -fopenmp bright.c -o bright -lm
// kullanim: bright <sahne> <K> <cikti.ppm> <boya yaricapi> <on katman 0/1>
#include "common.h"
#define S .8f
#define HW 640.f
#define HH 640.f
static float X0 = -760.f, WW = 1520.f, Y0 = -870.f, WH = 1620.f, K = 1;
static int SC = 0, FRONT = 0, W, H;
typedef struct { float h, r; V a, e; int g; } M;
static uint8_t *SG; static int SGn = 1600;
static float sigil(float x, float y) { float u = (x + 200) * 4, v = (y + 200) * 4; int i = (int)u, j = (int)v; if (i < 0 || j < 0 || i >= SGn - 1 || j >= SGn - 1) return 0; float a = u - i, b = v - j; return mix(mix(SG[j * SGn + i], SG[j * SGn + i + 1], a), mix(SG[(j + 1) * SGn + i], SG[(j + 1) * SGn + i + 1], a), b) / 255.f; }
static inline float len(float x, float y) { return sqrtf(x * x + y * y); }
static inline V rgb(int h) { return v3(((h >> 16) & 255) / 255.f, ((h >> 8) & 255) / 255.f, (h & 255) / 255.f); }
static const float GX[9] = {-400, 0, 400, -640, -640, 640, 640, -320, 320}, GY[9] = {-640, -640, -640, -240, 240, -240, 240, 640, 640};
static const float TX[12] = {-250, 250, -250, 250, -520, 520, -520, 520, -520, 520, 0, 0}, TY[12] = {-210, -210, 210, 210, -470, -470, 0, 0, 470, 470, -500, 500};

// Dogru parcasina uzaklik (plan)
static float seg(float px, float py, float ax, float ay, float bx, float by) { float dx = bx - ax, dy = by - ay, t = cl(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)); return len(px - ax - dx * t, py - ay - dy * t); }
// Kapilara giden yollar
static float path(float x, float y) {
  float Y = y / S; float d = seg(x, Y, 0, -340, 0, -860); float ax = fabsf(x);
  float p[][4] = {{250, -260, 385, -470}, {385, -470, 400, -860}, {340, -110, 470, -235}, {470, -235, 760, -300}, {340, 110, 470, 235}, {470, 235, 760, 300}, {190, 300, 300, 480}, {300, 480, 320, 860}};
  for (int i = 0; i < 8; i++) d = mn(d, seg(ax, Y, p[i][0], p[i][1], p[i][2], p[i][3])); return d;
}

// ---------- Bahce ----------
static V grassC(float x, float Y, float *h) {
  float n = fbm(x * .008f, Y * .008f, 4), n2 = fbm(x * .03f + 7, Y * .03f, 4), n3 = fbm(x * .16f, Y * .11f + 3, 3);
  V c = mixv(rgb(0x569447), rgb(0x86b84e), st(.32f, .7f, n)); c = mixv(c, rgb(0xb4cf62), .42f * st(.55f, .8f, n2)); c = mixv(c, rgb(0x3f8552), .42f * st(.52f, .3f, n2));
  // Ot tutamlari: kisa egri firca izleri
  float w = 13; int a, b; float f; float bx = x / w + n3 * .5f, by = Y / (w * 1.7f) + n2 * .6f; float e = voro(bx, by, &a, &b, &f); float t = h1(a, b); float bl = fabsf(sinf((x + (Y * .35f) * (t - .5f) * 2 + t * 40) * (.75f + .3f * t))); float up = st(.5f, .0f, f);
  c = mul(c, .92f + .11f * t + .10f * bl * up + .12f * (n3 - .5f)); *h = 1.3f * up * bl + 3 * (n2 - .5f) + .7f * t; (void)e; return c;
}
static V petal(float x, float Y, V c, float dens, float *h) {
  for (int o = 0; o < 3; o++) {
    float q = o == 0 ? 9.f : o == 1 ? 6.5f : 13.f; int I = (int)floorf(x / q), J = (int)floorf(Y / q);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      int a = I + i + o * 977, b = J + j; if (h1(a, b + 31) > dens * (o == 2 ? .5f : 1)) continue; float cx = (I + i + h1(a + 3, b)) * q, cy = (J + j + h1(a, b + 5)) * q; float an = h1(a + 9, b + 2) * 6.283f, sz = 1.7f + 1.5f * h1(b, a); float dx = x - cx, dy = (Y - cy); float u = (dx * cosf(an) + dy * sinf(an)) / (sz * 1.35f), v = (-dx * sinf(an) + dy * cosf(an)) / (sz * .8f); float d = len(u, v);
      if (d < 1) { V p = mixv(rgb(0xffd9e4), rgb(0xf79ab8), h1(a + 1, b + 8)); p = mixv(p, rgb(0xffffff), .35f * st(.5f, -.6f, v)); c = mixv(c, p, st(1.f, .72f, d)); *h += .8f * (1 - d); }
    }
  }
  return c;
}
static V flower(float x, float Y, V c, float dens, float *h) {
  float q = 11; int I = (int)floorf(x / q), J = (int)floorf(Y / q); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { int a = I + i, b = J + j; if (h1(a + 500, b) > dens) continue; float cx = (a + .2f + .6f * h1(a, b + 77)) * q, cy = (b + .2f + .6f * h1(a + 77, b)) * q; float dx = x - cx, dy = Y - cy, r = len(dx, dy), an = atan2f(dy, dx); float R = 2.6f * (.78f + .3f * cosf(an * 5 + h1(a, b) * 6)); if (r < R) { float t = h1(b, a + 9); V k = t < .45f ? rgb(0xffffff) : t < .75f ? rgb(0xffe46a) : rgb(0xb9a2ff); c = r < .95f ? rgb(0xffb52e) : k; *h += 1.4f; } }
  return c;
}
// Tas: d kenar uzakligi
static M stone(float d, float px, float py, float dx, float dy, int ia, int ib, V lo, V hi, float moss) {
  M m; float n = fbm(px * .05f, py * .05f, 4), nf = fbm(px * .3f, py * .3f, 3); d += (fbm(px * .1f + 40, py * .1f, 3) - .5f) * 4.5f; float t1 = h1(ia, ib), t2 = h1(ib + 7, ia - 3), t3 = h1(ia * 3 + 1, ib * 5);
  m.h = (1 - expf(-mx(d, 0) / 2.4f)) * 4.4f + ((t1 - .5f) * .045f * dx + (t2 - .5f) * .045f * dy) * st(0, 6, d) + (n - .5f) * 2 + (nf - .5f) * .6f + (t3 - .5f) * 1.4f;
  m.a = mul(mixv(lo, hi, .15f + .7f * t1), .84f + .3f * n + .1f * nf); m.r = .75f; m.g = 0; m.e = v3(0, 0, 0);
  if (t3 > .7f) { float w = 34 + 26 * t1; float e = voro(px / w + (nf - .5f) * .22f + n * .5f, py / w, 0, 0, 0) * w; float c = (1 - st(.2f, 1.4f, e)) * st(.44f, .56f, fbm(px * .03f + 70, py * .03f, 2)); m.h -= 2.2f * c; m.a = mul(m.a, 1 - .45f * c); }
  float gap = 1 - st(-.4f, 1.8f, d); m.h -= gap * 2.4f; float mo = moss * st(.42f, .66f, fbm(px * .035f + 3, py * .035f, 4) + .22f * gap); m.a = mixv(m.a, mul(lo, .5f), gap); m.a = mixv(m.a, mixv(rgb(0x5c9a3a), rgb(0x93c24a), nf), cl(mo)); m.h += 1.2f * mo * nf; return m;
}
static M dais(float x, float y, V lo, V hi, V gold, V seal, V line, float moss) {
  float X = x, Y = y / S, r = len(X, Y), th = atan2f(Y, X); M m; const float R0 = 184, R1 = 194, R2 = 262, R3 = 270, R4 = 346, R5 = 358; memset(&m, 0, sizeof m);
  if (r < R0) { m = stone(mn(R0 - r, 40), X, Y, 0, 0, 1, 1, seal, mul(seal, 1.08f), 0); m.h = 3.5f + (fbm(X * .05f, Y * .05f, 4) - .5f) * 1.2f; m.r = .3f; float g = st(.5f, .85f, sigil(X, Y)); m.h -= 2.4f * g; m.a = mixv(m.a, line, .85f * g); float gp = 1 - st(.3f, 2.4f, R0 - r); m.h -= 3 * gp; m.a = mul(m.a, 1 - .6f * gp); return m; }
  if (r < R1 || (r > R2 && r < R3) || r > R4) { float a = r < R1 ? R0 : r < R3 ? R2 : R4, b = r < R1 ? R1 : r < R3 ? R3 : R5; int nn = r < R1 ? 24 : r < R3 ? 32 : 48; float d = mn(r - a, b - r), t = fr((th / 6.2831853f + .5f) * nn), jd = mn(t, 1 - t) * r * 6.2831853f / nn; m.h = 5.4f * (1 - expf(-mx(0, d) / 1.6f)) - 2 * (1 - st(.2f, 1.4f, jd)); m.a = mul(r > R4 ? hi : gold, .82f + .36f * fbm(X * .12f, Y * .12f, 3)); m.r = r > R4 ? .6f : .22f; float gp = 1 - st(0, 1.4f, d); m.a = mul(m.a, 1 - .6f * gp); return m; }
  int out = r > R2; float a = out ? R3 : R1, b = out ? R4 : R2; int n = out ? 34 : 22; float u = (th / 6.2831853f + .5f) * n + (out ? .5f : 0); int k = (int)floorf(u); float f = u - k, arc = r * 6.2831853f / n, dr = r - .5f * (a + b), da = (f - .5f) * arc;
  return stone(mn(mn(r - a, b - r), mn(f, 1 - f) * arc), X, Y, cosf(th) * dr - sinf(th) * da, sinf(th) * dr + cosf(th) * da, k + (out ? 900 : 500), out + 3, lo, hi, moss);
}
static V waterC(float x, float Y, float *h, V *e) {
  float n = fbm(x * .02f, Y * .012f, 4), l = fabsf(sinf((Y * .16f + 5 * fbm(x * .03f, Y * .03f, 3)) + x * .02f)); V c = mixv(rgb(0x2f9fb4), rgb(0x7fdcd2), st(.3f, .7f, n)); c = mixv(c, rgb(0xe8fbff), .5f * st(.9f, .99f, l) * st(.45f, .6f, fbm(x * .06f, Y * .06f + 8, 3))); *h = 0; float sp = st(.77f, .82f, vn(x * .55f, Y * .4f)) * st(.5f, .7f, n); *e = mul(v3(1, 1, .95f), .5f * sp);
  // Nilufer
  float q = 30; int I = (int)floorf(x / q), J = (int)floorf(Y / q); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { int a = I + i, b = J + j; if (h1(a + 40, b + 3) > .3f) continue; float cx = (a + .5f + .3f * (h1(a, b) - .5f)) * q, cy = (b + .5f + .3f * (h1(b, a) - .5f)) * q, R = 7 + 5 * h1(a + 1, b); float dx = x - cx, dy = Y - cy, r = len(dx, dy), an = atan2f(dy, dx) - h1(a, b + 6) * 6.28f; an = atan2f(sinf(an), cosf(an)); if (r < R && fabsf(an) > .28f) { c = mixv(rgb(0x3f9a48), rgb(0x86c84e), h1(a, b + 1) * .6f + .4f * r / R); *h = 1.5f; *e = v3(0, 0, 0); if (h1(a, b + 12) > .6f) { float d = len(dx, dy + 1); if (d < 4.2f * (.8f + .25f * cosf(atan2f(dy, dx) * 6))) c = d < 1.3f ? rgb(0xffe07a) : rgb(0xffc4da); } } }
  return c;
}
// Kizil kopru: x kanal boyunca, v genislik
static int bridge(float x, float y, M *m) {
  float ax = fabsf(x), v = fabsf(fabsf(y) - 240); if (ax < 622 || v > 60) return 0; float u = ax - 622; float bow = 10 * sinf(cl(u / 150) * 3.1416f);
  if (v < 46) { float q = 11, t = fr(u / q), d = mn(t, 1 - t) * q; int k = (int)floorf(u / q); m->h = 9 + bow + 1.5f * (1 - expf(-d / .8f)); m->a = mul(mixv(rgb(0xb8794f), rgb(0xd79a68), h1(k, 3)), .85f + .3f * fbm(u * .5f, y * .05f, 3)); m->a = mul(m->a, 1 - .55f * (1 - st(.1f, 1.1f, d))); m->r = .7f; m->g = 2; m->e = v3(0, 0, 0); return 1; }
  if (v < 56) { float p = fr((u + 9) / 34) * 34; float w = (v - 51) / 5; m->h = 26 + bow + 4 * sqrtf(cl(1 - w * w)); m->a = p < 8 ? rgb(0xc7361f) : rgb(0xe8492a); if (p < 7 && p > 1) { m->h += 5; if (fabsf(w) < .7f) m->a = rgb(0xf3c14b); } m->a = mul(m->a, .9f + .2f * fbm(u * .2f, y * .2f, 2)); m->r = .35f; m->g = 2; m->e = v3(0, 0, 0); return 1; }
  return 0;
}
static M gardenM(float x, float y) {
  M m; memset(&m, 0, sizeof m); m.r = .9f; float Y = y / S, r = len(x, Y), ax = fabsf(x);
  if (r < 358) return dais(x, y, rgb(0xa39a8c), rgb(0xd6cab4), rgb(0xe0a63c), rgb(0x8fb3bf), rgb(0x2f7f9c), .6f);
  if (bridge(x, y, &m)) return m;
  float bank = 648 + 5 * (fbm(Y * .03f, x > 0 ? 4.f : 9.f, 3) - .5f);
  if (ax > bank) {
    float q = ax - bank; if (q < 13 || ax > 744) { float s = (ax > 744 ? ax - 744 : q); float t = Y / 19 + (x > 0 ? .4f : 0) + (ax > 744 ? .5f : 0); int k = (int)floorf(t); float f = fr(t); float d = mn(mn(s, 13 - s), mn(f, 1 - f) * 19); if (ax > 744 && s > 13) { m.a = grassC(x, Y, &m.h); m.h += 6; return m; } m = stone(d, x, Y, s - 6, (f - .5f) * 19, k + (x > 0 ? 300 : 0), 17 + (ax > 744), rgb(0x9c9a92), rgb(0xd6d2c4), .6f); m.h += 7; return m; }
    m.a = waterC(x, Y, &m.h, &m.e); m.h -= 8; m.r = .1f; m.g = 4; m.a = petal(x, Y, m.a, .10f, &m.h); m.a = mixv(m.a, mul(m.a, .55f), st(22, 12, q)); return m;
  }
  float d = path(x, y) + 9 * (fbm(x * .02f, Y * .02f, 3) - .5f);
  float dens = .05f + .45f * st(.5f, .74f, fbm(x * .006f + 3, Y * .009f - 2, 4)) + .25f * st(470, 640, mx(ax, fabsf(y)));
  if (d < 47) {
    // Duzensiz kaldirim taslari, aralarinda cim
    float w = 37; int a, b; float f; float e = voro(x / w, Y / w, &a, &b, &f) * w; e = mn(e, (47 - d) * .8f); M s = stone(e - 2.2f, x, Y, 0, 0, a, b, rgb(0xa79e90), rgb(0xd9cdb8), .3f); float gh; V gc = grassC(x, Y, &gh); float k = st(-1.6f, .8f, e - 2.6f); m = s; m.a = mixv(gc, s.a, k); m.h = mix(gh - 1, s.h, k); m.a = petal(x, Y, m.a, dens * .8f, &m.h); return m;
  }
  m.a = grassC(x, Y, &m.h); m.a = flower(x, Y, m.a, .02f + .16f * st(.52f, .7f, fbm(x * .011f - 9, Y * .011f, 3)), &m.h);
  // Daisin cevresi: cicekli bordur
  if (r < 378) { m.a = flower(x, Y, mul(m.a, .8f), .55f, &m.h); m.h += 3; }
  m.a = petal(x, Y, m.a, dens, &m.h); return m;
}
// Ust duvar: ak siva, kiremit, uc torii; arkasi gok
static M gardenW(float u, float z) {
  M m; memset(&m, 0, sizeof m); m.r = .8f; m.g = 1; float t = u / 400; int k = (int)floorf(t + .5f); float a = u - k * 400.f, A = fabsf(a); int gate = k >= -1 && k <= 1; float n = fbm(u * .05f, z * .05f, 4), nf = fbm(u * .3f, z * .3f, 3);
  // Gok ve uzak tepeler
  { float q = cl((z - 80) / 150); m.a = v3(0, 0, 0); m.e = mixv(rgb(0xe6f6fb), rgb(0x79c0ee), q); float hl = 118 + 26 * fbm(u * .008f + 5, 1, 4) + 8 * fbm(u * .05f, 3, 3); if (z < hl) m.e = mixv(rgb(0xa9d4dd), rgb(0x86bfd0), st(90, 130, z)); m.g = 5; }
  if (gate && A < 98) {
    float R = 0; V red = rgb(0xe5452a);
    float lean = (1 - z / 140) * 5, px = A - 53 - lean; // hafif acilan ayaklar
    if (z < 132 && fabsf(px) < 9.5f) { float w = px / 9.5f; R = 1; m.h = 16 + 10 * sqrtf(1 - w * w); m.a = red; if (z < 17) { m.a = rgb(0x2b2a35); m.h += 2; } if (z > 100 && z < 104) m.h += 2; }
    if (z > 98 && z < 110 && A < 76) { R = 1; m.h = 26 + 2 * (1 - expf(-mn(z - 98, 110 - z) / 1.5f)); m.a = mul(red, .95f); }
    float cur = A * A * .0021f; if (z > 122 + cur && z < 136 + cur && A < 90) { R = 1; m.h = 28; m.a = red; } if (z >= 136 + cur && z < 147 + cur * 1.1f && A < 96) { R = 1; m.h = 33 - (z - 136 - cur) * .3f; m.a = rgb(0x34323f); }
    if (A < 9 && z > 106 && z < 126) { R = 1; m.h = 32; m.a = A < 6.5f && z > 109 && z < 123 ? rgb(0x27324a) : rgb(0xf0bf4a); }
    if (R) { m.g = 1; m.e = v3(0, 0, 0); m.r = .35f; m.a = mul(m.a, .84f + .32f * n); return m; }
    if (A < 53 + lean && z < 100) {
      // Iblis yarigi: mor-kara girdap
      float dx = a / 46, dz = (z - 44) / 52, rr = len(dx, dz), an = atan2f(dz, dx) + 3.2f * rr; float s = fbm(cosf(an) * 2.2f + 5, sinf(an) * 2.2f + rr * 2.4f, 4); if (rr < 1.02f + .16f * (s - .5f)) { V c = mixv(rgb(0x12061f), rgb(0x5b1a86), st(.42f, .7f, s)); c = mixv(c, rgb(0xff4a6e), st(.62f, .8f, s) * st(.2f, .8f, rr)); c = add(c, mul(rgb(0xff6a3a), .9f * g2(rr - .96f, .07f))); m.g = 5; m.e = c; return m; }
    }
  }
  // Duvar
  if (z < 20) { float bw = 34; int r = (int)floorf(z / 10); float o = (r & 1) * .5f, s = u / bw + o; int q = (int)floorf(s); float d = mn(mn(fr(s), 1 - fr(s)) * bw, mn(fr(z / 10), 1 - fr(z / 10)) * 10); M b = stone(d * 1.1f, u, z, 0, 0, q, r + 60, rgb(0x8f8d8a), rgb(0xc9c4b6), .5f); b.h = b.h * .6f + 5; b.g = 1; return b; }
  if (z < 66) { m.e = v3(0, 0, 0); m.g = 1; m.h = 2 + (n - .5f) * 2; m.a = mul(rgb(0xf6efe2), .88f + .2f * n); float p = fabsf(fr(u / 100 + .5f) - .5f) * 100; if (p < 4.5f) { m.h = 6; m.a = mul(rgb(0x6d4432), .8f + .4f * nf); } if (z > 60) { m.a = rgb(0x5c3a2c); m.h = 6; } m.a = mixv(m.a, rgb(0x7fae4c), .5f * st(.55f, .75f, n) * st(34, 20, z)); return m; }
  if (z < 90) { // kiremit
    float q = (z - 66) / 24, p = fr(u / 12) - .5f; m.e = v3(0, 0, 0); m.g = 1; m.h = 20 - 14 * q + 4 * sqrtf(cl(1 - (p * 2.4f) * (p * 2.4f))); m.a = mul(mixv(rgb(0x3d5876), rgb(0x5d7f9d), h1((int)floorf(u / 12), (int)(q * 3))), .85f + .3f * nf); m.r = .4f; if (q < .16f) { m.h = 22; float c = len(p * 12, (z - 68.5f)); m.a = c < 4 ? rgb(0x86a5bb) : rgb(0x33495f); } if (q > .86f) { m.h = 14; m.a = rgb(0x33495f); } return m; }
  return m;
}

// ---------- Gok tapinagi ----------
static V marble(float x, float Y, float t) { float n = fbm(x * .012f + t * 9, Y * .012f, 5); float v = fabsf(fbm(x * .02f + 3 + t * 5, Y * .02f + n * 2, 5) - .5f); V c = mixv(rgb(0x7f9ccc), rgb(0xd3def2), .08f + .82f * t); c = mixv(c, rgb(0x6f8cc4), .7f * st(.035f, .0f, v)); return mul(c, .92f + .16f * n); }
static M templeM(float x, float y) {
  M m; memset(&m, 0, sizeof m); m.r = .25f; float Y = y / S, r = len(x, Y), ax = fabsf(x); V gold = rgb(0xf0bd4e);
  if (r < 358) { m = dais(x, y, rgb(0x9db1d8), rgb(0xd5dff2), gold, rgb(0x7fa9d6), rgb(0x2a6fb4), 0); if (r > 194 && !(r > 262 && r < 270) && r < 346) m.a = mulv(m.a, mixv(v3(1, 1, 1), marble(x, Y, h1((int)(atan2f(Y, x) * 9), r > 266)), .5f)); m.r = .22f; return m; }
  float pv = fabsf(fabsf(y) - 240); int pass = pv < 58 && ax > 600, low = fabsf(ax - 320) < 62; m.e = v3(0, 0, 0);
  // Yan kopruler
  if (ax > HW + 8) {
    if (!pass) { m.g = 6; m.h = -60; return m; }
    m.g = 2; float q = ax - HW - 8; if (pv > 47) { float p = fr(q / 30) * 30; m.h = 22 + 5 * sqrtf(cl(1 - powf((pv - 52.5f) / 5.5f, 2))); m.a = p < 7 ? gold : rgb(0xdfe7f6); if (p < 7) m.h += 5; m.r = .3f; return m; }
    float t = q / 26; int k = (int)floorf(t); float d = mn(fr(t), 1 - fr(t)) * 26; m.h = 6 + 3 * (1 - expf(-d / 1.1f)); m.a = d < 1.6f ? mul(gold, .9f) : marble(x, Y, h1(k, 5)); return m;
  }
  if (y > HH + 6) {
    if (low) { float t = (y - HH - 6) / 13; int k = (int)floorf(t); float f = fr(t); m.g = 8; if (y > HH + 6 + 13 * 6) { m.g = 6; m.h = -60; return m; } m.h = 20 - k * 6 - (f > .72f ? 5 : 0); m.a = mul(marble(x, Y, .8f), (f > .72f ? .62f : 1.02f) * (1 - .05f * k)); if (f > .64f && f < .72f) m.a = gold; if (fabsf(ax - 320) > 54) { m.a = gold; m.h += 5; } return m; }
    float z = y - HH - 6; if (z > 40) { m.g = 6; m.h = -60; return m; } m.g = 8; float p = fr(x / 40 + .5f) - .5f; m.h = z < 6 ? 12 : z > 34 ? 9 : 4; m.a = mul(rgb(0xb9c8e6), .9f + .2f * fbm(x * .05f, y * .05f, 3)); if (z < 6 || z > 34) m.a = mul(gold, .95f); else if (fabsf(p) < .07f) { m.h = 8; m.a = rgb(0xdfe7f6); } else if (fabsf(p) > .2f && fabsf(p) < .23f) m.a = gold; return m;
  }
  // Alt korkuluk
  if (y > 612 && fabsf(ax - 320) > 66 && ax < HW + 4) { float z = HH + 6 - y, L = 74, f = fr(x / L + .5f) * L, pd = mn(f, L - f); int post = pd < 8; m.g = 8;
    if (post) { m.h = 16 + 6 * sqrtf(cl(1 - (pd / 8) * (pd / 8))); m.a = rgb(0xe6ecf8); if (z > 26) { float d = len(pd, (z - 31) * 1.0f); if (d > 6.5f) goto floor; m.a = gold; m.h = 26 - d; } else if (z > 23 || z < 4) { m.a = gold; m.h += 2; } m.a = mul(m.a, .95f); m.r = .3f; return m; }
    if (z > 18 && z < 25) { m.h = 18 + 3 * (1 - fabsf(z - 21.5f) / 3.5f); m.a = rgb(0xeef2fb); if (z > 23.4f) m.a = gold; return m; } if (z < 5) { m.h = 15; m.a = rgb(0xd7e0f2); return m; }
    if (z >= 5 && z <= 18) { float g = fr(x / 12.33f) - .5f; float w = .16f + .11f * sinf((z - 5) / 13 * 3.1416f); if (fabsf(g) < w) { m.h = 14 + 4 * sqrtf(cl(1 - (g / w) * (g / w))); m.a = rgb(0xe6ecf8); return m; } }
  }
floor:
  m.g = 0; m.r = .25f; float edge = mn(HW + 8 - ax, HH / S + 10 - fabsf(Y));
  if (edge < 26) { float in = edge - 20; if (edge < 9 || edge > 20) { m.a = mul(gold, .85f + .3f * fbm(x * .1f, Y * .1f, 3)); m.h = 5 * (1 - expf(-mn(edge < 9 ? edge : in, edge < 9 ? 9 - edge : 26 - edge) / 1.3f)); m.r = .2f; } else { m.a = mul(rgb(0x5f86c4), .85f + .3f * fbm(x * .05f, Y * .05f, 3)); float s = (ax > fabsf(Y) * .8f ? Y : x) / 26; float p = fabsf(fr(s) - .5f), q = fabsf(edge - 14.5f) / 5.5f; if (p * 2 + q < .8f) m.a = gold; m.h = 2; } return m; }
  float q = 92, u = (x + Y) * .70710678f / q, v = (x - Y) * .70710678f / q; int i = (int)floorf(u), j = (int)floorf(v); float fu = u - i, fv = v - j, d = mn(mn(fu, 1 - fu), mn(fv, 1 - fv)) * q; float t = h1(i + 31, j - 17); d = mn(d, mx(0, r - 358)); d = mn(d, mx(0, edge - 26));
  m.a = marble(x, Y, ((i + j) & 1) ? .05f + .2f * t : .55f + .25f * t); m.h = 3 * (1 - expf(-mx(0, d - 1.6f) / 1.2f)) + (t - .5f) * .8f; if (d < 2.4f) { m.a = mul(gold, .8f + .3f * fbm(x * .1f, Y * .1f, 2)); m.h = 1.2f; m.r = .25f; }
  // Kucuk altin yildiz kakma
  { float cu = fabsf(fu - .5f) * q, cv = fabsf(fv - .5f) * q; if (((i + j) & 1) == 0 && t > .45f) { float s = sqrtf(cu) + sqrtf(cv); if (s < 4.2f) { m.a = mul(gold, .95f); m.h += .5f; } } }
  return m;
}
static M templeW(float u, float z) {
  M m; memset(&m, 0, sizeof m); m.r = .4f; m.g = 6; m.h = -60; V gold = rgb(0xf0bd4e); float t = (u + 100) / 200; int k = (int)floorf(t); float a = u - k * 200.f, A = fabsf(a); int gate = (k & 1) == 0 && k >= -2 && k <= 2; float n = fbm(u * .06f, z * .06f, 4); float b = fabsf(A - 100);
  // Kaide
  if (z < 12) { m.g = 1; m.h = 16 - z * .3f; m.a = mul(rgb(0xdfe7f7), .85f + .25f * n); if (z > 8.5f) { m.a = gold; m.h = 17; } return m; }
  // Yivli sutun
  float w = z < 22 ? 21 : z > 158 ? 16 + (z - 158) * .55f : 15.f - 1.6f * (z / 158); if (z < 176 && b < w) { m.g = 1; float q = b / w; m.h = 26 * sqrtf(cl(1 - q * q * .96f)); if (z > 22 && z < 158) { float fl = fabsf(fr(asinf(cl(q)) / 1.5708f * 4 + .5f) - .5f) * 2; m.h -= 3 * st(.55f, 0, fl); m.a = mul(rgb(0xeef2fc), .86f + .2f * n - .12f * st(.5f, 0, fl)); } else { m.a = mul(z < 22 ? rgb(0xe2e9f8) : gold, .85f + .25f * n); m.h += z < 22 ? 5 : 3 * fabsf(sinf(z * .7f)); m.r = .3f; } if (z > 60 && z < 66) { m.a = gold; m.h += 2.5f; } return m; }
  // Kemer ve ustluk
  float ar = len(A, mx(0, z - 92)) - 84; if (z < 176 && z > 92 && ar > 0) { m.g = 1; m.h = 14 + 3 * g2(ar - 5, 3); m.a = ar < 10 ? mul(gold, .85f + .3f * n) : mul(rgb(0xdbe4f6), .86f + .24f * n); if (ar < 10) m.h += 3; return m; }
  if (z >= 176 && z < 204) { m.g = 1; float q = z - 176; m.h = 24 + (q < 6 ? q * .6f : q > 21 ? 6 : 2); float p = fr(u / 40) - .5f; m.a = mul(rgb(0xe4ebf9), .86f + .24f * n); if (q < 5 || q > 22) m.a = mul(gold, .85f + .3f * n); else if (fabsf(p) < .3f && q > 8 && q < 19) { m.a = rgb(0x5e8ed0); m.h = 20; if (fabsf(p) * 40 + fabsf(q - 13.5f) * 1.1f < 5.5f) { m.a = gold; m.h = 23; } } return m; }
  if (gate && A < 62 && z < 128) { float dx = a / 52, dz = (z - 62) / 60, rr = len(dx, dz), an = atan2f(dz, dx) + 3.2f * rr; float s = fbm(cosf(an) * 2.2f + 5 + k, sinf(an) * 2.2f + rr * 2.4f, 4); if (rr < 1.02f + .16f * (s - .5f)) { V c = mixv(rgb(0x180828), rgb(0x6a2090), st(.42f, .7f, s)); c = mixv(c, rgb(0xff4a6e), st(.62f, .8f, s) * st(.2f, .8f, rr)); c = add(c, mul(rgb(0xff8a4a), .9f * g2(rr - .96f, .07f))); m.g = 5; m.e = c; return m; } }
  return m;
}

// ---------- Kabarik obekler: agac tepesi, cali, bulut ----------
typedef struct { float x, y, r; float d; int pal; int sd; float dark; } P;
static P PF[20000]; static int PN = 0;
static void puff(float x, float y, float r, float d, int pal, int sd, float dark) { if (PN < 20000) PF[PN++] = (P){x, y, r, d, pal, sd, dark}; }
static int cmpP(const void *a, const void *b) { float d = ((const P *)a)->d - ((const P *)b)->d; return d < 0 ? -1 : d > 0; }
// Paletler: golge, orta, isik, parlak
static const int PAL[8][4] = {{0xb06aa4, 0xf08fb6, 0xffc4d8, 0xfff1f4}, {0x2f6f5c, 0x4f9a4c, 0x8cc850, 0xd3ea7a}, {0x8fb4ea, 0xbfd9f8, 0xe9f4ff, 0xffffff}, {0x23594f, 0x37784a, 0x62a24c, 0xa3cc5c}, {0xc06a9c, 0xe884ae, 0xffb0cc, 0xffe6ee}, {0x7fa2d8, 0xa9c8f0, 0xdcecff, 0xffffff}, {0x3a7f58, 0x5fae50, 0xa6d65a, 0xe6f29a}, {0x9a5a98, 0xd87aae, 0xf5a6c6, 0xffd9e6}};
typedef struct { float x, y, z, r; } Sh; static Sh SHD[4000]; static int SN = 0;
static void shade(float x, float Y, float z, float r) { if (SN < 4000) SHD[SN++] = (Sh){x, Y, z, r}; }
// Agac: govde dibi (x, plan Y), taç yuksekligi z0, yaricap R. `f` ekranda dikey bakis (1: karsidan)
static void tree(float x, float y, float z0, float R, int pal, int sd, float d0, float squash) {
  int n = (int)(R * .62f); for (int i = 0; i < n; i++) { float a = h1(i, sd) * 6.283f, q = sqrtf(h1(sd, i + 9)), v = h1(i + 5, sd + 3) * 2 - 1; float px = cosf(a) * q * R, pd = sinf(a) * q * R * .5f, pz = v * R * .48f * sqrtf(cl(1.1f - q * q)) + R * .16f * (1 - q); float r = R * (.2f + .15f * h1(i, sd + 40)) * (1.1f - .35f * q); puff(x + px, y - (z0 + pz) * squash + pd * .6f, r, d0 + pd * .01f + pz * .004f + v * .1f, pal, sd * 100 + i, cl(.5f - pz / R)); shade(x + px, y / S + pd, z0 + pz, r); }
}
static V *co; static float *lum; static uint8_t *al8, *rg;
static void drawP(void) {
  qsort(PF, PN, sizeof(P), cmpP); V L = norm(v3(-.55f, -.72f, .5f));
#pragma omp parallel for schedule(dynamic, 8)
  for (int band = 0; band < H; band += 32) for (int k = 0; k < PN; k++) {
    P *p = &PF[k]; float R = p->r * 1.35f; int j0 = (int)((p->y - R - Y0) * K), j1 = (int)((p->y + R - Y0) * K) + 1; if (j1 < band || j0 >= band + 32) continue; j0 = j0 < band ? band : j0; j1 = j1 > band + 31 ? band + 31 : j1; if (j1 >= H) j1 = H - 1; int i0 = (int)((p->x - R - X0) * K), i1 = (int)((p->x + R - X0) * K) + 1; if (i0 < 0) i0 = 0; if (i1 >= W) i1 = W - 1; int cloud = p->pal == 2 || p->pal == 5;
    for (int j = j0; j <= j1; j++) for (int i = i0; i <= i1; i++) {
      float x = X0 + (i + .5f) / K, y = Y0 + (j + .5f) / K, dx = (x - p->x) / p->r, dy = (y - p->y) / p->r, d = len(dx, dy); if (d > 1.34f) continue; float an = atan2f(dy, dx); float lb = cloud ? .05f * sinf(an * 4 + p->sd) + .10f * (vn(x * .07f + p->sd, y * .07f) - .5f) + .05f * (vn(x * .2f, y * .2f) - .5f) : .10f * sinf(an * 7 + p->sd) + .34f * (vn(x * .22f + p->sd, y * .22f) - .5f) + .22f * (vn(x * .55f, y * .55f + p->sd) - .5f);
      float R1 = 1 + lb; if (d > R1) continue; float q = d / R1; V n = v3(dx / R1, dy / R1, sqrtf(cl(1 - q * q))); float l = dot(n, L) * .5f + .5f; l += cloud ? .16f * (fbm(x * .03f + p->sd * .1f, y * .03f, 3) - .5f) : .26f * (vn(x * .3f + 9, y * .3f + p->sd) - .5f) + .16f * (vn(x * .75f, y * .75f) - .5f); l -= .42f * p->dark * (cloud ? .75f : .8f);
      const int *pl = PAL[p->pal]; V c = mixv(rgb(pl[0]), rgb(pl[1]), st(.22f, .34f, l)); c = mixv(c, rgb(pl[2]), st(.44f, .56f, l)); c = mixv(c, rgb(pl[3]), st(.70f, .84f, l) * .9f);
      size_t m = (size_t)j * W + i; float e = cloud ? st(1.f, .72f, q) : 1; co[m] = mixv(co[m], c, e); rg[m] = 7; al8[m] = 255;
    }
  }
  PN = 0;
}
// Govde ve dallar: kalin cizgi
static void limb(float x0, float y0, float x1, float y1, float w0, float w1, V c) {
  int i0 = (int)((mn(x0, x1) - w0 - X0) * K) - 1, i1 = (int)((mx(x0, x1) + w0 - X0) * K) + 2, j0 = (int)((mn(y0, y1) - w0 - Y0) * K) - 1, j1 = (int)((mx(y0, y1) + w0 - Y0) * K) + 2; for (int j = j0 < 0 ? 0 : j0; j < j1 && j < H; j++) for (int i = i0 < 0 ? 0 : i0; i < i1 && i < W; i++) { float x = X0 + (i + .5f) / K, y = Y0 + (j + .5f) / K, dx = x1 - x0, dy = y1 - y0, t = cl(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy)); float ox = x - x0 - dx * t, oy = y - y0 - dy * t; float w = mix(w0, w1, t) * (1 + .2f * (vn(x * .2f, y * .1f) - .5f)); float d = len(ox, oy); if (d < w) { float s = ox / w; V k = mul(c, .62f + .55f * st(.5f, -.7f, s) + .25f * (vn(x * .5f, y * .12f) - .5f)); size_t m = (size_t)j * W + i; co[m] = k; rg[m] = 7; al8[m] = 255; } }
}
static void trunk(float x, float y, float h, float w, int sd) { V c = rgb(0x6b4238); float a = (h1(sd, 1) - .5f) * 40, x1 = x + a * .4f, x2 = x + a; limb(x, y, x1, y - h * .5f, w, w * .7f, c); limb(x1, y - h * .5f, x2, y - h, w * .72f, w * .5f, c); limb(x1, y - h * .5f, x1 - 38, y - h * .95f, w * .5f, w * .25f, c); limb(x1, y - h * .56f, x1 + 42, y - h * .98f, w * .5f, w * .25f, c); }

int main(int ac, char **av) {
  SC = ac > 1 ? atoi(av[1]) : 0; K = ac > 2 ? atof(av[2]) : 1; const char *out = ac > 3 ? av[3] : "/tmp/g3/bright.ppm"; int paint = ac > 4 ? atoi(av[4]) : 3; FRONT = ac > 5 ? atoi(av[5]) : 0; if (FRONT) { Y0 = 600; WH = 150; }
  W = (int)(WW * K); H = (int)(WH * K); size_t N = (size_t)W * H;
  FILE *f = fopen("/tmp/g3/sigil_mask.pgm", "rb"); int a, b, c; if (!f || fscanf(f, "P5 %d %d %d", &a, &b, &c) != 3) return 1; fgetc(f); SG = malloc(a * b); if (!fread(SG, 1, a * b, f)) return 1; fclose(f); SGn = a;
  float *hh = malloc(N * 4), *ro = malloc(N * 4); rg = calloc(N, 1); al8 = calloc(N, 1); V *al = malloc(N * sizeof(V)), *em = malloc(N * sizeof(V)); co = malloc(N * sizeof(V));
#pragma omp parallel for schedule(dynamic, 16)
  for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) { float x = X0 + (i + .5f) / K, y = Y0 + (j + .5f) / K; size_t n = (size_t)j * W + i; M m; int g; if (y < -HH && !(SC == 0 && 0)) { m = SC ? templeW(x, -HH - y) : gardenW(x, -HH - y); g = m.g; } else { m = SC ? templeM(x, y) : gardenM(x, y); g = m.g; } hh[n] = m.h; ro[n] = m.r; al[n] = m.a; em[n] = m.e; rg[n] = g; }
  // Agaclar (golgeleri once bilinsin)
  P *keep = NULL; int kn = 0; typedef struct { float x, y, h, w; int sd; } T; static T tr[64]; int tn = 0;
  if (SC == 0) {
    int sd = 1; for (float x = -730; x <= 730; x += 118) { float jx = (h1(sd, 4) - .5f) * 40, y = -HH - 60 - 14 * h1(sd, 8); if (!FRONT) { tr[tn++] = (T){x + jx, y, 96, 10, sd}; tree(x + jx, y, 128 + 22 * h1(sd, 2), 84 + 22 * h1(3, sd), sd % 5 == 3 ? 3 : (sd % 3 == 0 ? 7 : 0), sd, sd % 2 ? -2 : -3, .9f); } sd++; }
    for (int s = -1; s <= 1; s += 2) for (float y = -500; y <= 760; y += 160) { sd++; if (fabsf(fabsf(y) - 240) < 78) continue; float x = s * (770 + 14 * h1(sd, 5)); if (!FRONT) { tr[tn++] = (T){x, y + 40, 80, 11, sd}; tree(x, y + 40, 105, 92 + 14 * h1(sd, 6), sd % 4 == 1 ? 3 : 0, sd, (y + 40) * .01f + 20, .72f); } }
    { int k0 = PN; for (float y = -560; y < 700; y += 205) { sd++; tree(-776, y + 60 * h1(sd, 9), 232, 104 + 26 * h1(sd, 3), 0, sd, 0, 1); } for (int k = 0; k < 3; k++) { sd++; tree(-560 + k * 470 + 90 * h1(sd, 2), -HH - 60, 330, 96, 0, sd, 0, 1); } PN = k0; }
    keep = malloc(sizeof(P) * (PN + 1)); memcpy(keep, PF, sizeof(P) * PN); kn = PN; PN = 0;
  }
  V sun = norm(v3(-.62f, -.2f, .76f)), sc = SC ? v3(.74f, .66f, .52f) : v3(.90f, .77f, .50f), amb = SC ? v3(.46f, .56f, .76f) : v3(.33f, .45f, .60f);
  float *bl = malloc(N * 4), *tm = malloc(N * 4); memcpy(bl, hh, N * 4); int R = (int)(4 * K + .5f);
  for (int p = 0; p < 2; p++) {
#pragma omp parallel for
    for (int j = 0; j < H; j++) { float s = 0; int n = 0; for (int i = -R; i < W; i++) { if (i + R < W) { s += bl[(size_t)j * W + i + R]; n++; } if (i - R - 1 >= 0) { s -= bl[(size_t)j * W + i - R - 1]; n--; } if (i >= 0) tm[(size_t)j * W + i] = s / n; } }
#pragma omp parallel for
    for (int i = 0; i < W; i++) { float s = 0; int n = 0; for (int j = -R; j < H; j++) { if (j + R < H) { s += tm[(size_t)(j + R) * W + i]; n++; } if (j - R - 1 >= 0) { s -= tm[(size_t)(j - R - 1) * W + i]; n--; } if (j >= 0) bl[(size_t)j * W + i] = s / n; } }
  }
#pragma omp parallel for schedule(dynamic, 16)
  for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) {
    size_t n = (size_t)j * W + i; float x = X0 + (i + .5f) / K, y = Y0 + (j + .5f) / K; int g = rg[n]; if (g == 5) { co[n] = em[n]; al8[n] = 0; continue; } if (g == 6) { co[n] = v3(.5f, .75f, .95f); al8[n] = 0; continue; }
    int i0 = i > 0 ? i - 1 : i, i1 = i < W - 1 ? i + 1 : i, j0 = j > 0 ? j - 1 : j, j1 = j < H - 1 ? j + 1 : j; if (rg[(size_t)j0 * W + i] != g) j0 = j; if (rg[(size_t)j1 * W + i] != g) j1 = j; if (rg[(size_t)j * W + i0] != g) i0 = i; if (rg[(size_t)j * W + i1] != g) i1 = i;
    float gx = (hh[(size_t)j * W + i1] - hh[(size_t)j * W + i0]) * K / mx(1, i1 - i0), gy = (hh[(size_t)j1 * W + i] - hh[(size_t)j0 * W + i]) * K / mx(1, j1 - j0) * (g == 1 ? 1 : S);
    V NN, view, lt = sun; if (g == 1) { NN = norm(v3(-gx, 1, gy)); view = norm(v3(0, .85f, .53f)); lt = norm(v3(-.55f, .5f, .67f)); } else { NN = norm(v3(-gx, -gy, 1)); view = norm(v3(0, .62f, .78f)); }
    float ao = cl(1 - mx(0, bl[n] - hh[n]) * .11f); float sh = 1; for (int s = 1; s < 22; s++) { float t = s * 1.8f; float sx = lt.x, sy = g == 1 ? -lt.z : lt.y * S, sz = g == 1 ? lt.y : lt.z; int ii = i + (int)(sx * t * K), jj = j + (int)(sy * t * K); if (ii < 0 || jj < 0 || ii >= W || jj >= H) break; size_t q = (size_t)jj * W + ii; if (rg[q] >= 5 && rg[q] != 8) continue; if ((rg[q] == 1) != (g == 1)) break; sh = mn(sh, 1 - cl((hh[q] - hh[n] - sz * t) * .7f)); }
    if (g != 1) {
      float Y = y / S; // Duvarin ve agaclarin golgesi
      float dw = (y + HH) / S; if (dw >= 0 && dw < 30) sh *= st(8, 26, dw); float cv = 0; for (int k = 0; k < SN; k++) { Sh *q = &SHD[k]; float z = q->z - hh[n]; if (z < 0) continue; float ox = q->x + z * .816f - x, oy = q->y + z * .26f - Y; float d2 = ox * ox + oy * oy, rr = q->r * 1.05f; if (d2 < rr * rr) cv += 1 - sqrtf(d2) / rr; }
      if (cv > 0) { // Yaprak arasindan suzulen isik: yuvarlak benekler, kenara dogru siklasir
        float hole = 0; for (int o = 0; o < 2; o++) { float q = o ? 11.f : 21.f; int a, b; float f1; voro(x / q + o * 7, Y / q + n * 0, &a, &b, &f1); float t = h1(a + 13, b + 7 * o); if (t < .62f - .22f * cl(cv - .4f)) hole = mx(hole, st(.5f, .30f, f1 / (.55f + .6f * h1(b, a)))); }
        float k = st(.04f, .30f, cv - .35f * mx(0, fbm(x * .05f, Y * .05f, 3) - .45f)); sh *= 1 - .8f * k * (1 - .85f * hole); }
      if (SC == 1) { float e = 0; for (int k = -3; k <= 3; k++) { float cx = k * 200 - 100 + dw * .9f; if (dw > 0 && dw < 170) e = mx(e, st(17, 12, fabsf(x - cx))); } sh *= 1 - .85f * e; }
    }
    float nd = mx(0, dot(NN, lt)); float gl = 1 - ro[n]; V L = add(mul(amb, (.55f + .45f * ao) * (.75f + .25f * NN.z)), mul(sc, nd * sh)); V hv = norm(add(lt, view)); float sp = powf(mx(0, dot(NN, hv)), 10 + 80 * gl * gl) * gl * sh; V cc = mulv(al[n], L); cc = add(cc, mul(sc, .55f * sp)); cc = add(cc, em[n]);
    // Golgede doygunluk artar, maviye kayar
    float k = 1 - cl(nd * sh * 1.4f); float l = .3f * cc.x + .6f * cc.y + .1f * cc.z; cc = add(v3(l, l, l), mul(sub(cc, v3(l, l, l)), 1 + .22f * k)); if (SC == 1 && g == 0) { float cb = st(.45f, .75f, fbm(x * .006f, y * .012f, 5)); cc = mixv(cc, v3(.93f, .97f, 1.f), .16f * cb * gl); }
    co[n] = cc; al8[n] = 0;
  }
  if (SC == 1) {
    // Bulut denizi: uzaktan yakina
    int sd = 0; if (!FRONT) {
      // Uzak kumulus kuleleri, sonra alcak bulutlar
      for (int k = 0; k < 7; k++) { float cx = -690 + k * 232 + 60 * (h1(k, 50) - .5f), hg = 70 + 60 * h1(k, 51), wd = 70 + 40 * h1(k, 52); for (int i = 0; i < 26; i++) { sd++; float v = h1(sd, 11), u = (h1(sd, 12) * 2 - 1) * (1 - .62f * v); puff(cx + u * wd, -664 - v * hg, 34 - 13 * v + 10 * h1(sd, 13), -9 - v * .5f + k * .001f + .2f * h1(sd, 14), 5, sd, .10f + .5f * (1 - v)); } }
      for (float x = -800; x < 800; x += 38) { sd++; puff(x, -650 - 10 * h1(sd, 2), 30 + 16 * h1(sd, 3), -7, 2, sd, .15f); }
    }
    V *bk = malloc(N * sizeof(V)); memcpy(bk, co, N * sizeof(V)); uint8_t *rb = malloc(N); memcpy(rb, rg, N);
#pragma omp parallel for
    for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) { size_t n = (size_t)j * W + i; if (rg[n] == 6) { float y = Y0 + (j + .5f) / K; float q = cl((y + 870) / 230); co[n] = y < -HH ? mixv(rgb(0x4a9fe8), rgb(0xcdeafb), powf(q, .8f)) : rgb(0xa8cdf4); } }
    for (int s = -1; s <= 1; s += 2) for (int c2 = 0; c2 < 3; c2++) for (float y = -680; y < 820; y += 52) { sd++; float x = s * (676 + c2 * 44 + 26 * (h1(sd, 2) - .5f)); puff(x, y + 40 * h1(sd, 4), 44 + 26 * h1(sd, 6), y * .01f + h1(sd, 7) * .6f, c2 == 0 ? 5 : 2, sd, .06f + .34f * h1(sd, 9)); }
    for (int r = 0; r < 3; r++) for (float x = -800; x < 800; x += 58) { sd++; float y = 700 + r * 30; puff(x + 34 * (h1(sd, 1) - .5f), y + 14 * h1(sd, 3), 40 + 22 * h1(sd, 7), 20 + y * .01f + h1(sd, 8) * .3f, r == 0 ? 5 : 2, sd, .05f + .3f * h1(sd, 5)); }
    drawP();
#pragma omp parallel for
    for (size_t n = 0; n < N; n++) { if (rb[n] != 6) { co[n] = bk[n]; rg[n] = rb[n]; } al8[n] = rb[n] == 6 || rb[n] == 8 ? 255 : 0; }
    free(bk); free(rb);
  }
  if (SC == 0) {
    if (!FRONT) { V *bk = malloc(N * sizeof(V)); memcpy(bk, co, N * sizeof(V)); for (int i = 0; i < tn; i++) trunk(tr[i].x, tr[i].y, tr[i].h * (tr[i].y < -HH ? .9f : .72f) + 20, tr[i].w, tr[i].sd); // ust duvarin arkasindaki govdeler duvarin ustunden cikar
      memcpy(PF, keep, sizeof(P) * kn); PN = kn; drawP();
      // Torii ve duvar agaclarin onunde
#pragma omp parallel for
      for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) { size_t n = (size_t)j * W + i; float x = X0 + (i + .5f) / K, y = Y0 + (j + .5f) / K; if (y >= -HH) continue; M m = gardenW(x, -HH - y); if (m.g == 1 || (m.g == 5 && -HH - y < 100 && fabsf(x - 400 * floorf(x / 400 + .5f)) < 58 && fabsf(x) < 470)) { co[n] = bk[n]; rg[n] = m.g; } }
      free(bk); }
    // Alt calilar: on katman
    int sd = 900; for (float x = -770; x < 770; x += 21) { sd++; if (fabsf(fabsf(x) - 320) < 66) continue; float e = mn(1, (fabsf(fabsf(x) - 320) - 66) / 60); float y = 690 - 26 * e * h1(sd, 2); puff(x, y + 14, 25 + 9 * h1(sd, 3), y * .01f, sd % 3 ? 1 : 6, sd, .35f); puff(x + 6, y - 6, 19 + 7 * h1(sd, 5), y * .01f + .05f, sd % 4 == 0 ? 4 : sd % 4 == 1 ? 6 : 1, sd + 3000, .12f); puff(x, y + 40, 30, y * .01f + .2f, 3, sd + 5000, .6f); }
    drawP();
  }
  // Isima ve hafif pus
  int dw = W / 4, dh = H / 4; V *g1 = calloc((size_t)dw * dh, sizeof(V)), *gb = malloc((size_t)dw * dh * sizeof(V));
#pragma omp parallel for
  for (int j = 0; j < dh; j++) for (int i = 0; i < dw; i++) { V s = v3(0, 0, 0); for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { V q = co[(size_t)(j * 4 + y) * W + i * 4 + x]; float l = mx(q.x, mx(q.y, q.z)); s = add(s, mul(q, cl((l - .82f) / .5f))); } g1[(size_t)j * dw + i] = mul(s, 1 / 16.f); }
  for (int p = 0; p < 3; p++) { int r = (int)((p == 0 ? 3 : p == 1 ? 6 : 10) * K / 1.5f + 1);
#pragma omp parallel for
    for (int j = 0; j < dh; j++) for (int i = 0; i < dw; i++) { V s = v3(0, 0, 0); int n = 0; for (int q = -r; q <= r; q++) { int u = i + q; if (u < 0 || u >= dw) continue; s = add(s, g1[(size_t)j * dw + u]); n++; } gb[(size_t)j * dw + i] = mul(s, 1.f / n); }
#pragma omp parallel for
    for (int j = 0; j < dh; j++) for (int i = 0; i < dw; i++) { V s = v3(0, 0, 0); int n = 0; for (int q = -r; q <= r; q++) { int u = j + q; if (u < 0 || u >= dh) continue; s = add(s, gb[(size_t)u * dw + i]); n++; } g1[(size_t)j * dw + i] = mul(s, 1.f / n); } }
  V *fin = malloc(N * sizeof(V));
#pragma omp parallel for
  for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) { size_t n = (size_t)j * W + i; float u = mx(0, mn(dw - 1.001f, (i + .5f) / 4 - .5f)), v = mx(0, mn(dh - 1.001f, (j + .5f) / 4 - .5f)); int a = (int)u, b = (int)v; float p = u - a, q = v - b; V B = mixv(mixv(g1[(size_t)b * dw + a], g1[(size_t)b * dw + a + 1], p), mixv(g1[(size_t)(b + 1) * dw + a], g1[(size_t)(b + 1) * dw + a + 1], p), q); V c = add(co[n], mul(B, .5f)); c = v3(c.x < .7f ? c.x : 1 - .3f * expf(-(c.x - .7f) / .3f), c.y < .7f ? c.y : 1 - .3f * expf(-(c.y - .7f) / .3f), c.z < .7f ? c.z : 1 - .3f * expf(-(c.z - .7f) / .3f)); if (rg[n] == 7 || rg[n] == 5) c = v3(cl(co[n].x + B.x * .12f), cl(co[n].y + B.y * .12f), cl(co[n].z + B.z * .12f)); float l = .3f * c.x + .58f * c.y + .12f * c.z; c = mixv(v3(l, l, l), c, 1.1f); fin[n] = v3(cl(c.x), cl(c.y), cl(c.z)); }
  if (paint) { int r = paint; float wt[33][33][8]; memset(wt, 0, sizeof wt); for (int y = -r; y <= r; y++) for (int x = -r; x <= r; x++) { float d = sqrtf(x * x + y * y); if (d > r + .3f) continue; float g = expf(-d * d / (2.f * (r * .55f) * (r * .55f))); float an = atan2f(y, x) / 6.2831853f * 8; for (int k = 0; k < 8; k++) { float q = fabsf(an - k); q = mn(q, 8 - q); float w = d < .5f ? .125f : cl(1 - q); wt[y + r][x + r][k] = w * g; } }
    V *src = fin, *dst = co;
#pragma omp parallel for schedule(dynamic, 8)
    for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) { float sw[8] = {0}; V me[8]; float sq[8] = {0}; memset(me, 0, sizeof me); for (int y = -r; y <= r; y++) { int jj = j + y; if (jj < 0 || jj >= H) continue; for (int x = -r; x <= r; x++) { int ii = i + x; if (ii < 0 || ii >= W) continue; const float *w = wt[y + r][x + r]; V c = src[(size_t)jj * W + ii]; float q = dot(c, c); for (int k = 0; k < 8; k++) if (w[k] > 0) { sw[k] += w[k]; me[k] = add(me[k], mul(c, w[k])); sq[k] += q * w[k]; } } } V s = v3(0, 0, 0); float t = 0; for (int k = 0; k < 8; k++) { if (sw[k] <= 0) continue; V m = mul(me[k], 1 / sw[k]); float va = mx(0, sq[k] / sw[k] - dot(m, m)); float w = 1 / (1 + powf(va * 1800, 3.f) + 1e-6f); s = add(s, mul(m, w)); t += w; } dst[(size_t)j * W + i] = mul(s, 1 / t); }
    fin = dst; }
  uint8_t *o8 = malloc(N * 3);
#pragma omp parallel for
  for (size_t n = 0; n < N; n++) { V c = fin[n]; o8[n * 3] = (uint8_t)(cl(c.x) * 255 + .5f); o8[n * 3 + 1] = (uint8_t)(cl(c.y) * 255 + .5f); o8[n * 3 + 2] = (uint8_t)(cl(c.z) * 255 + .5f); }
  f = fopen(out, "wb"); fprintf(f, "P6 %d %d 255\n", W, H); fwrite(o8, 1, N * 3, f); fclose(f); if (FRONT) { char nm[256]; snprintf(nm, 256, "%s.a.pgm", out); f = fopen(nm, "wb"); fprintf(f, "P5 %d %d 255\n", W, H); fwrite(al8, 1, N, f); fclose(f); } return 0;
}
