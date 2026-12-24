// Acik dunyanin donguyle dosenen zeminleri: 0 kiraz bahcesi, 1 golge kalesi, 2 gok tapinagi, 3 kul diyari.
// gcc -O3 -march=native -ffast-math -fopenmp ground.c -o ground -lm ; kullanim: ground <yer> <piksel> <cikti.ppm> <boya yaricapi>
#include "common.h"
static int SC = 0, N0 = 1536;
// Donem: capraz dosemenin (92) sekiz ve on kati; ekranda kare
#define Q 92.f
#define R2 1.41421356f
static const float TX = Q * R2 * 8, TY = Q * R2 * 10; // plan
typedef struct { float h, r; V a, e; } M;
static inline V rgb(int h) { return v3(((h >> 16) & 255) / 255.f, ((h >> 8) & 255) / 255.f, (h & 255) / 255.f); }
static inline float len(float x, float y) { return sqrtf(x * x + y * y); }
static inline int wr(int a, int n) { a %= n; return a < 0 ? a + n : a; }
// Donemli gurultu: x,y hucre biriminde, px,py hucre sayisi
static float vnp(float x, float y, int px, int py, int sd) {
  int i = (int)floorf(x), j = (int)floorf(y); float a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); int i0 = wr(i, px) + sd, i1 = wr(i + 1, px) + sd, j0 = wr(j, py), j1 = wr(j + 1, py);
  return mix(mix(h1(i0, j0), h1(i1, j0), a), mix(h1(i0, j1), h1(i1, j1), a), b);
}
// nx: donemdeki hucre sayisi (x), y orantili
static float fb(float X, float Y, int nx, int ny, int o, int sd) { float s = 0, a = .5f, n = 0; for (int i = 0; i < o; i++) { s += a * vnp(X / TX * nx + .37f * i, Y / TY * ny + .61f * i, nx, ny, sd + i * 911); n += a; a *= .5f; nx *= 2; ny *= 2; } return s / n; }
static float vorop(float x, float y, int px, int py, int sd, int *ci, int *cj, float *f1, float *cx, float *cy) {
  int I = (int)floorf(x), J = (int)floorf(y); float md = 9, mrx = 0, mry = 0; int mi = 0, mj = 0;
#define RX(a, b) (.15f + .7f * h1(wr(I + (a), px) + sd, wr(J + (b), py)))
#define RY(a, b) (.15f + .7f * h1(wr(J + (b), py) + 91 + sd, wr(I + (a), px) + 37))
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { float rx = i + RX(i, j) - (x - I), ry = j + RY(i, j) - (y - J); float d = rx * rx + ry * ry; if (d < md) { md = d; mrx = rx; mry = ry; mi = i; mj = j; } }
  float e = 9; for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { int a = mi + i, b = mj + j; float rx = a + RX(a, b) - (x - I), ry = b + RY(a, b) - (y - J); float dx = rx - mrx, dy = ry - mry, q = dx * dx + dy * dy; if (q > 1e-5f) e = mn(e, (.5f * (mrx + rx) * dx + .5f * (mry + ry) * dy) / sqrtf(q)); }
  *ci = wr(I + mi, px); *cj = wr(J + mj, py); if (f1) *f1 = sqrtf(md); if (cx) { *cx = mrx; *cy = mry; } return e;
}

// ---------- Kiraz bahcesi ----------
static M garden(float X, float Y) {
  M m; memset(&m, 0, sizeof m); m.r = .9f;
  float n = fb(X, Y, 7, 9, 4, 1), n2 = fb(X, Y, 26, 33, 4, 50), n3 = fb(X, Y, 160, 140, 3, 90), n4 = fb(X, Y, 5, 6, 3, 777);
  V c = mixv(rgb(0x4f9048), rgb(0x86b84e), st(.32f, .68f, n)); c = mixv(c, rgb(0xb8d266), .5f * st(.55f, .8f, n2)); c = mixv(c, rgb(0x3a7f50), .5f * st(.52f, .28f, n2)); c = mixv(c, rgb(0x6fae8a), .28f * st(.55f, .75f, n4));
  // Ot tutamlari
  int a, b; float f, cx, cy; vorop(X / TX * 80 + n3 * .5f, Y / TY * 59 + n2 * .6f, 80, 59, 3, &a, &b, &f, &cx, &cy); float t = h1(a, b + 700); float lx = cx * TX / 80, ly = cy * TY / 59; float bl = fabsf(sinf((lx + ly * .35f * (t - .5f) * 2 + t * 40) * (.75f + .3f * t))); float up = st(.5f, 0, f);
  c = mul(c, .9f + .13f * t + .13f * bl * up + .14f * (n3 - .5f)); m.h = 1.4f * up * bl + 3 * (n2 - .5f) + .7f * t;
  // Toprak gorunen seyrek yerler
  float so = st(.66f, .74f, fb(X, Y, 11, 14, 4, 333)); c = mixv(c, mixv(rgb(0x8a7a52), rgb(0xa9976a), n3), .34f * so); m.h -= 1.0f * so;
  // Cicekler
  float fd = .015f + .2f * st(.55f, .72f, fb(X, Y, 9, 11, 3, 1234)); { int nx = 95, ny = 118; float u = X / TX * nx, v = Y / TY * ny; int I = (int)floorf(u), J = (int)floorf(v); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { int p = wr(I + i, nx), q = wr(J + j, ny); if (h1(p + 500, q) > fd) continue; float dx = (u - (I + i + .2f + .6f * h1(p, q + 77))) * TX / nx, dy = (v - (J + j + .2f + .6f * h1(p + 77, q))) * TY / ny, r = len(dx, dy), an = atan2f(dy, dx); float R = 2.8f * (.78f + .3f * cosf(an * 5 + h1(p, q) * 6)); if (r < R) { float k = h1(q, p + 9); c = r < .95f ? rgb(0xffb52e) : k < .45f ? rgb(0xffffff) : k < .75f ? rgb(0xffe46a) : rgb(0xb9a2ff); m.h += 1.4f; } } }
  // Yapraklar
  float dens = .05f + .42f * st(.52f, .74f, fb(X, Y, 6, 7, 4, 4321)); for (int o = 0; o < 3; o++) { int nx = o == 0 ? 116 : o == 1 ? 160 : 80, ny = o == 0 ? 145 : o == 1 ? 200 : 100; float u = X / TX * nx, v = Y / TY * ny; int I = (int)floorf(u), J = (int)floorf(v);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { int p = wr(I + i, nx) + o * 977, q = wr(J + j, ny); if (h1(p, q + 31) > dens * (o == 2 ? .5f : 1)) continue; float dx = (u - (I + i + h1(p + 3, q))) * TX / nx, dy = (v - (J + j + h1(p, q + 5))) * TY / ny; float an = h1(p + 9, q + 2) * 6.283f, sz = 1.7f + 1.6f * h1(q, p); float uu = (dx * cosf(an) + dy * sinf(an)) / (sz * 1.35f), vv = (-dx * sinf(an) + dy * cosf(an)) / (sz * .8f), d = len(uu, vv); if (d < 1) { V k = mixv(rgb(0xffd9e4), rgb(0xf79ab8), h1(p + 1, q + 8)); k = mixv(k, rgb(0xffffff), .35f * st(.5f, -.6f, vv)); c = mixv(c, k, st(1.f, .72f, d)); m.h += .8f * (1 - d); } } }
  m.a = c; return m;
}

// ---------- Tas levha: donem levhanin merkezine gore sarilir ----------
typedef struct { float X, Y, fu, fv; int i, j; } Slab;
static Slab lattice(float X, float Y) {
  float u = (X + Y) / (R2 * Q), v = (X - Y) / (R2 * Q); int i = (int)floorf(u), j = (int)floorf(v); Slab s; s.fu = u - i; s.fv = v - j; float Xc = (i + j + 1) * Q / R2, Yc = (i - j) * Q / R2; int kx = (int)floorf(Xc / TX + 1e-4f), ky = (int)floorf(Yc / TY + 1e-4f); s.X = X - kx * TX; s.Y = Y - ky * TY; s.i = i - 8 * kx - 10 * ky; s.j = j - 8 * kx + 10 * ky; return s;
}
static M keepM(float X0, float Y0) {
  Slab s = lattice(X0, Y0); float X = s.X, Y = s.Y, fu = s.fu, fv = s.fv; int i = s.i, j = s.j; float ct = h1(i + 31, j + 217); float d = mn(mn(fu, 1 - fu), mn(fv, 1 - fv)) * Q; float du = (fu - .5f) * Q, dv = (fv - .5f) * Q; int ia = i * 2 + 100, ib = j * 2 + 300;
  if (ct > .72f) { d = mn(d, fabsf(fu - .5f) * Q); ia += fu > .5f; du = (fr(fu * 2) - .5f) * Q * .5f; } else if (ct > .5f) { d = mn(d, fabsf(fv - .5f) * Q); ib += fv > .5f; dv = (fr(fv * 2) - .5f) * Q * .5f; } else if (ct > .36f) { d = mn(d, mn(fabsf(fv - .5f), fabsf(fu - .5f)) * Q); ib += fv > .5f; ia += fu > .5f; dv = (fr(fv * 2) - .5f) * Q * .5f; du = (fr(fu * 2) - .5f) * Q * .5f; }
  M m; memset(&m, 0, sizeof m); float px = X, py = Y, dx = (du + dv) * .7f, dy = (du - dv) * .7f; float n = fbm(px * .055f, py * .055f, 4), nf = fbm(px * .33f, py * .33f, 3), nc = fbm(px * .11f + 40, py * .11f, 3); d += (nc - .5f) * 5.f - mx(0, nf - .62f) * 7; float t1 = h1(ia, ib), t2 = h1(ib + 7, ia + 3), t3 = h1(ia * 3 + 1, ib * 5);
  m.h = (1 - expf(-mx(d, 0) / 2.2f)) * 4.2f + ((t1 - .5f) * .055f * dx + (t2 - .5f) * .055f * dy) * st(0, 6, d) + (n - .5f) * 2.4f + (nf - .5f) * .8f + (t3 - .5f) * 1.6f;
  V a = mixv(v3(.19f, .20f, .27f), v3(.35f, .36f, .43f), .12f + .66f * t1); a = mixv(a, v3(.36f, .30f, .36f), .6f * t2 * t2); m.a = mul(a, (.66f + .66f * n) * (.86f + .28f * nf)); m.r = mix(.78f, .35f, st(.47f, .66f, fbm(px * .014f + 20, py * .014f + 11, 4)));
  if (t3 > .62f) { float w = 34 + 26 * t1; float e = voro(px / w + (nf - .5f) * .22f + n * .5f, py / w + (nc - .5f) * .3f, 0, 0, 0) * w; float c = (1 - st(.25f, 1.7f, e)) * st(.42f, .56f, fbm(px * .03f + 70, py * .03f, 2)); m.h -= 2.8f * c; m.a = mul(m.a, 1 - .7f * c); }
  float gap = 1 - st(-.4f, 1.6f, d); m.h -= gap * 2.5f; m.a = mixv(m.a, v3(.035f, .04f, .075f), gap); m.r = mix(m.r, .95f, gap); m.a = mul(m.a, 1 + .5f * g2(d - 2.4f, 1.3f) * (.4f + nf));
  // Eksik levha: altindan toprak ve ot cikar
  float mo = fb(X0, Y0, 6, 7, 4, 555); float hole = st(.60f, .66f, mo + .10f * (h1(ia, ib + 9) - .5f) + .12f * gap); { V soil = mixv(rgb(0x1f2434), rgb(0x343a4c), fb(X0, Y0, 90, 110, 3, 71)); V moss = mixv(rgb(0x2c5a4c), rgb(0x4d8a5c), fb(X0, Y0, 150, 150, 2, 72)); V g = mixv(soil, moss, st(.42f, .6f, fb(X0, Y0, 22, 27, 3, 73))); float k = hole * (gap > .3f ? 1 : t2 > .55f ? 1 : .22f); m.a = mixv(m.a, g, .85f * k); m.h = mix(m.h, -1 + 3 * fb(X0, Y0, 120, 150, 3, 74), .8f * k); m.r = mix(m.r, .9f, k); }
  return m;
}
static V marble(float x, float Y, float t) { float n = fbm(x * .012f + t * 9, Y * .012f, 5); float v = fabsf(fbm(x * .02f + 3 + t * 5, Y * .02f + n * 2, 5) - .5f); V c = mixv(rgb(0x7f9ccc), rgb(0xd3def2), .08f + .82f * t); c = mixv(c, rgb(0x6f8cc4), .7f * st(.035f, .0f, v)); return mul(c, .92f + .16f * n); }
static M skyM(float X0, float Y0) {
  Slab s = lattice(X0, Y0); M m; memset(&m, 0, sizeof m); m.r = .25f; V gold = rgb(0xf0bd4e); float fu = s.fu, fv = s.fv, d = mn(mn(fu, 1 - fu), mn(fv, 1 - fv)) * Q, t = h1(s.i + 31, s.j + 117); int odd = (s.i + s.j) & 1;
  m.a = marble(s.X, s.Y, odd ? .05f + .2f * t : .55f + .25f * t); m.h = 3 * (1 - expf(-mx(0, d - 1.6f) / 1.2f)) + (t - .5f) * .8f; if (d < 2.4f) { m.a = mul(gold, .8f + .3f * fbm(s.X * .1f, s.Y * .1f, 2)); m.h = 1.2f; }
  { float cu = fabsf(fu - .5f) * Q, cv = fabsf(fv - .5f) * Q; if (!odd && t > .45f && sqrtf(cu) + sqrtf(cv) < 4.2f) { m.a = mul(gold, .95f); m.h += .5f; } if (odd && t > .8f) { float r = len(cu, cv); if (fabsf(r - 26) < 1.5f || fabsf(r - 20) < .8f) { m.a = mul(gold, .9f); m.h += .6f; } } }
  // Kirik kose ve catlak
  if (t < .22f) { float e = voro(s.X / 40 + t * 9, s.Y / 40, 0, 0, 0) * 40; float c = (1 - st(.2f, 1.3f, e)) * st(.42f, .56f, fbm(s.X * .03f + 70, s.Y * .03f, 2)); m.h -= 2 * c; m.a = mul(m.a, 1 - .4f * c); }
  float cl2 = st(.60f, .74f, fb(X0, Y0, 5, 6, 4, 99)); m.a = mixv(m.a, rgb(0xeaf3ff), .35f * cl2); return m;
}
// ---------- Kul diyari: catlak kor toprak ----------
static M ashM(float X, float Y) {
  M m; memset(&m, 0, sizeof m); m.r = .85f; float n = fb(X, Y, 8, 10, 5, 11), n2 = fb(X, Y, 40, 50, 4, 21), n3 = fb(X, Y, 170, 200, 3, 31); int a, b; float f; float wx = n2 * 1.1f, wy = fb(X, Y, 34, 42, 3, 41) * 1.1f;
  float e = vorop(X / TX * 17 + wx, Y / TY * 21 + wy, 17, 21, 5, &a, &b, &f, 0, 0) * TX / 17; float t = h1(a, b + 60); int a2, b2; float e2 = vorop(X / TX * 46 + wx, Y / TY * 57 + wy, 46, 57, 9, &a2, &b2, 0, 0, 0) * TX / 46;
  V c = mixv(rgb(0x353040), rgb(0x625a6a), st(.3f, .7f, n) * .7f + .3f * t); c = mixv(c, rgb(0x7f7480), .35f * st(.55f, .75f, n2)); c = mixv(c, rgb(0x262233), .5f * st(.45f, .25f, n)); c = mul(c, .84f + .32f * n3);
  float bev = 1 - expf(-mx(0, e - 1) / 5); m.h = 6 * bev + 4 * (n2 - .5f) + 1.4f * (n3 - .5f) + 3 * (t - .5f); float c2 = 1 - st(.3f, 1.8f, e2); c2 *= st(.45f, .62f, fb(X, Y, 12, 15, 3, 66)); m.h -= 2.4f * c2; c = mul(c, 1 - .55f * c2);
  float gap = 1 - st(.6f, 3.6f, e); c = mixv(c, v3(.05f, .02f, .03f), gap); m.h -= 4 * gap;
  // Kor: catlaklarin bir kisminda
  float hot = st(.58f, .76f, fb(X, Y, 6, 7, 4, 808)); float g = (1 - st(.2f, 2.6f, e)) * hot; m.e = add(mul(v3(1.9f, .52f, .08f), g * (.6f + .6f * n2)), mul(v3(.55f, .10f, .03f), .55f * hot * g2(e, 9)));
  // Kul serpintisi ve cakil
  c = mixv(c, rgb(0xb9a6a6), .30f * st(.62f, .8f, fb(X, Y, 60, 44, 3, 902))); { int p, q; float f1; vorop(X / TX * 90, Y / TY * 112, 90, 112, 77, &p, &q, &f1, 0, 0); float k = h1(p + 4, q + 2); if (k < .10f) { float rr = .2f + .22f * h1(q, p); float w = 1 - f1 / rr; if (w > 0) { m.h += 5 * sqrtf(w); c = mixv(c, mul(mixv(rgb(0x4a3a44), rgb(0x8d7470), h1(p, q)), .7f + .6f * n3), st(0, .2f, w)); m.e = mul(m.e, 1 - st(0, .2f, w)); } } }
  m.a = c; return m;
}
static M at(float X, float Y) { return SC == 0 ? garden(X, Y) : SC == 1 ? keepM(X, Y) : SC == 2 ? skyM(X, Y) : ashM(X, Y); }

int main(int ac, char **av) {
  SC = atoi(av[1]); N0 = atoi(av[2]); int paint = ac > 4 ? atoi(av[4]) : 2; int W = N0, H = N0; size_t N = (size_t)W * H; float K = W / TX; // piksel / birim (ekran); Y = y / S
  float *hh = malloc(N * 4), *ro = malloc(N * 4), *bl = malloc(N * 4), *tm = malloc(N * 4); V *al = malloc(N * sizeof(V)), *em = malloc(N * sizeof(V)), *co = malloc(N * sizeof(V)), *fin = malloc(N * sizeof(V));
#define P(i, j) ((size_t)wr(j, H) * W + wr(i, W))
#pragma omp parallel for schedule(dynamic, 16)
  for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) { M m = at((i + .5f) / W * TX, (j + .5f) / H * TY); size_t n = (size_t)j * W + i; hh[n] = m.h; ro[n] = m.r; al[n] = m.a; em[n] = m.e; }
  memcpy(bl, hh, N * 4); int R = (int)(4 * K + .5f); for (int p = 0; p < 2; p++) {
#pragma omp parallel for
    for (int j = 0; j < H; j++) { float s = 0; for (int i = -R; i <= R; i++) s += bl[P(i, j)]; for (int i = 0; i < W; i++) { tm[(size_t)j * W + i] = s / (2 * R + 1); s += bl[P(i + R + 1, j)] - bl[P(i - R, j)]; } }
#pragma omp parallel for
    for (int i = 0; i < W; i++) { float s = 0; for (int j = -R; j <= R; j++) s += tm[P(i, j)]; for (int j = 0; j < H; j++) { bl[(size_t)j * W + i] = s / (2 * R + 1); s += tm[P(i, j + R + 1)] - tm[P(i, j - R)]; } } }
  V sun = norm(v3(-.62f, -.2f, .76f)), sc, amb; if (SC == 0) { sc = v3(.90f, .77f, .50f); amb = v3(.33f, .45f, .60f); } else if (SC == 1) { sc = v3(.60f, .62f, .80f); amb = v3(.36f, .36f, .58f); } else if (SC == 2) { sc = v3(.74f, .66f, .52f); amb = v3(.46f, .56f, .76f); } else { sc = v3(.92f, .74f, .62f); amb = v3(.42f, .37f, .54f); }
#pragma omp parallel for schedule(dynamic, 16)
  for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) {
    size_t n = (size_t)j * W + i; float gx = (hh[P(i + 1, j)] - hh[P(i - 1, j)]) * K / 2, gy = (hh[P(i, j + 1)] - hh[P(i, j - 1)]) * K / 2 * S; V NN = norm(v3(-gx, -gy, 1)), view = norm(v3(0, .62f, .78f)); float ao = cl(1 - mx(0, bl[n] - hh[n]) * .11f); float sh = 1; for (int s = 1; s < 22; s++) { float t = s * 1.8f; sh = mn(sh, 1 - cl((hh[P(i + (int)(sun.x * t * K), j + (int)(sun.y * S * t * K))] - hh[n] - sun.z * t) * .7f)); }
    float nd = mx(0, dot(NN, sun)), gl = 1 - ro[n]; V L = add(mul(amb, (.55f + .45f * ao) * (.75f + .25f * NN.z)), mul(sc, nd * sh)); V hv = norm(add(sun, view)); float sp = powf(mx(0, dot(NN, hv)), 10 + 80 * gl * gl) * gl * sh; V cc = mulv(al[n], L); cc = add(cc, mul(sc, .55f * sp)); float k = 1 - cl(nd * sh * 1.4f), l = .3f * cc.x + .6f * cc.y + .1f * cc.z; cc = add(v3(l, l, l), mul(sub(cc, v3(l, l, l)), 1 + .22f * k)); co[n] = add(cc, em[n]);
  }
  // Isima (kor)
  if (SC == 3) { V *g = malloc(N * sizeof(V)), *q = malloc(N * sizeof(V)); memcpy(g, em, N * sizeof(V)); int r = (int)(7 * K); for (int p = 0; p < 2; p++) {
#pragma omp parallel for
      for (int j = 0; j < H; j++) { V s = v3(0, 0, 0); for (int i = -r; i <= r; i++) s = add(s, g[P(i, j)]); for (int i = 0; i < W; i++) { q[(size_t)j * W + i] = mul(s, 1.f / (2 * r + 1)); s = add(s, sub(g[P(i + r + 1, j)], g[P(i - r, j)])); } }
#pragma omp parallel for
      for (int i = 0; i < W; i++) { V s = v3(0, 0, 0); for (int j = -r; j <= r; j++) s = add(s, q[P(i, j)]); for (int j = 0; j < H; j++) { g[(size_t)j * W + i] = mul(s, 1.f / (2 * r + 1)); s = add(s, sub(q[P(i, j + r + 1)], q[P(i, j - r)])); } } }
    for (size_t n = 0; n < N; n++) co[n] = add(co[n], mul(g[n], .55f)); }
#pragma omp parallel for
  for (size_t n = 0; n < N; n++) { V c = co[n]; c = v3(c.x < .7f ? c.x : 1 - .3f * expf(-(c.x - .7f) / .3f), c.y < .7f ? c.y : 1 - .3f * expf(-(c.y - .7f) / .3f), c.z < .7f ? c.z : 1 - .3f * expf(-(c.z - .7f) / .3f)); float l = .3f * c.x + .58f * c.y + .12f * c.z; c = mixv(v3(l, l, l), c, 1.1f); fin[n] = v3(cl(c.x), cl(c.y), cl(c.z)); }
  if (paint) { int r = paint; float wt[33][33][8]; memset(wt, 0, sizeof wt); for (int y = -r; y <= r; y++) for (int x = -r; x <= r; x++) { float d = sqrtf(x * x + y * y); if (d > r + .3f) continue; float g = expf(-d * d / (2.f * (r * .55f) * (r * .55f))), an = atan2f(y, x) / 6.2831853f * 8; for (int k = 0; k < 8; k++) { float q = fabsf(an - k); q = mn(q, 8 - q); wt[y + r][x + r][k] = (d < .5f ? .125f : cl(1 - q)) * g; } }
#pragma omp parallel for schedule(dynamic, 8)
    for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) { float sw[8] = {0}, sq[8] = {0}; V me[8]; memset(me, 0, sizeof me); for (int y = -r; y <= r; y++) for (int x = -r; x <= r; x++) { const float *w = wt[y + r][x + r]; V c = fin[P(i + x, j + y)]; float q = dot(c, c); for (int k = 0; k < 8; k++) if (w[k] > 0) { sw[k] += w[k]; me[k] = add(me[k], mul(c, w[k])); sq[k] += q * w[k]; } } V s = v3(0, 0, 0); float t = 0; for (int k = 0; k < 8; k++) { if (sw[k] <= 0) continue; V m = mul(me[k], 1 / sw[k]); float va = mx(0, sq[k] / sw[k] - dot(m, m)), w = 1 / (1 + powf(va * 1800, 3.f) + 1e-6f); s = add(s, mul(m, w)); t += w; } co[(size_t)j * W + i] = mul(s, 1 / t); }
    memcpy(fin, co, N * sizeof(V)); }
  uint8_t *o8 = malloc(N * 3); for (size_t n = 0; n < N; n++) { V c = fin[n]; o8[n * 3] = (uint8_t)(cl(c.x) * 255 + .5f); o8[n * 3 + 1] = (uint8_t)(cl(c.y) * 255 + .5f); o8[n * 3 + 2] = (uint8_t)(cl(c.z) * 255 + .5f); }
  FILE *f = fopen(av[3], "wb"); fprintf(f, "P6 %d %d 255\n", W, H); fwrite(o8, 1, N * 3, f); fclose(f); return 0;
}
