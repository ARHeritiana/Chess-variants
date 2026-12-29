/* The Maia-3 network's forward pass, compiled to WebAssembly with SIMD (build: tools/maia3/build.sh).
   The model is CSSLab/maia3 (maia3/models.py), a small transformer whose 64 tokens are the squares; this is the same
   arithmetic in C, without PyTorch. No libc: every buffer is handed in by js/maia3.js. */
#include <wasm_simd128.h>

#define T 64 /* tokens: the squares, a1=0 .. h8=63 */

typedef struct { /* all pointers into linear memory; matrices are row-major (rows = outputs) */
  int d, heads, blocks, ff, gi, gen, in;
  float *tok_w, *tok_b, *gab;
  float *blk; /* blocks, one after another: in_proj, out_proj, sm2w, sm2b, ln1w, ln1b, sm3w, sm3b, ln2w, ln2b,
                 l1w, l1b, l2w, l2b, n1, n2 */
  float *tn_w, *tn_b, *ln_w, *ln_b, *vh_w, *vh_b, *v_w, *v_b, *from_w, *to_w, *promo_w;
  float *work;
} Net;

static inline float dot(const float *a, const float *b, int n) {
  v128_t s0 = wasm_f32x4_splat(0), s1 = s0, s2 = s0, s3 = s0;
  int i = 0;
  for (; i + 16 <= n; i += 16) {
    s0 = wasm_f32x4_add(s0, wasm_f32x4_mul(wasm_v128_load(a + i), wasm_v128_load(b + i)));
    s1 = wasm_f32x4_add(s1, wasm_f32x4_mul(wasm_v128_load(a + i + 4), wasm_v128_load(b + i + 4)));
    s2 = wasm_f32x4_add(s2, wasm_f32x4_mul(wasm_v128_load(a + i + 8), wasm_v128_load(b + i + 8)));
    s3 = wasm_f32x4_add(s3, wasm_f32x4_mul(wasm_v128_load(a + i + 12), wasm_v128_load(b + i + 12)));
  }
  s0 = wasm_f32x4_add(wasm_f32x4_add(s0, s1), wasm_f32x4_add(s2, s3));
  float r = wasm_f32x4_extract_lane(s0, 0) + wasm_f32x4_extract_lane(s0, 1) +
            wasm_f32x4_extract_lane(s0, 2) + wasm_f32x4_extract_lane(s0, 3);
  for (; i < n; i++) r += a[i] * b[i];
  return r;
}

/* out[t][o] = x[t] . w[o] + b[o], four outputs at a time */
static void linear(const float *x, int rows, int in, const float *w, const float *b, int out, float *y) {
  int o = 0;
  for (; o + 4 <= out; o += 4) {
    const float *w0 = w + (long)o * in, *w1 = w0 + in, *w2 = w1 + in, *w3 = w2 + in;
    for (int t = 0; t < rows; t++) {
      const float *a = x + t * in;
      v128_t s0 = wasm_f32x4_splat(0), s1 = s0, s2 = s0, s3 = s0;
      int i = 0;
      for (; i + 4 <= in; i += 4) {
        v128_t v = wasm_v128_load(a + i);
        s0 = wasm_f32x4_add(s0, wasm_f32x4_mul(v, wasm_v128_load(w0 + i)));
        s1 = wasm_f32x4_add(s1, wasm_f32x4_mul(v, wasm_v128_load(w1 + i)));
        s2 = wasm_f32x4_add(s2, wasm_f32x4_mul(v, wasm_v128_load(w2 + i)));
        s3 = wasm_f32x4_add(s3, wasm_f32x4_mul(v, wasm_v128_load(w3 + i)));
      }
#define SUM(s) (wasm_f32x4_extract_lane(s, 0) + wasm_f32x4_extract_lane(s, 1) + wasm_f32x4_extract_lane(s, 2) + wasm_f32x4_extract_lane(s, 3))
      float r0 = SUM(s0), r1 = SUM(s1), r2 = SUM(s2), r3 = SUM(s3);
      for (; i < in; i++) { r0 += a[i] * w0[i]; r1 += a[i] * w1[i]; r2 += a[i] * w2[i]; r3 += a[i] * w3[i]; }
      float *p = y + t * out + o;
      p[0] = r0 + (b ? b[o] : 0); p[1] = r1 + (b ? b[o + 1] : 0); p[2] = r2 + (b ? b[o + 2] : 0); p[3] = r3 + (b ? b[o + 3] : 0);
    }
  }
  for (; o < out; o++)
    for (int t = 0; t < rows; t++) y[t * out + o] = dot(x + t * in, w + (long)o * in, in) + (b ? b[o] : 0);
}

static float expf_(float x) {
  if (x < -87.f) return 0.f;
  if (x > 88.f) x = 88.f;
  float k = __builtin_floorf(x * 1.44269504f + 0.5f), r = x - k * 0.693359375f + k * 2.12194440e-4f;
  float p = 1.f + r * (1.f + r * (0.5f + r * (0.16666667f + r * (0.041666668f + r * (0.0083333333f + r * 0.0013888889f)))));
  union { float f; int i; } u;
  u.i = ((int)k + 127) << 23;
  return p * u.f;
}

/* exact GELU, x * Phi(x) (error below 2e-7) */
static float gelu(float x) {
  float z = x * 0.70710678f, a = z < 0 ? -z : z, t = 1.f / (1.f + 0.3275911f * a);
  float e = 1.f - t * (0.254829592f + t * (-0.284496736f + t * (1.421413741f + t * (-1.453152027f + t * 1.061405429f)))) * expf_(-a * a);
  return 0.5f * x * (1.f + (z < 0 ? -e : e));
}

static void layernorm(float *x, int rows, int n, const float *w, const float *b) {
  for (int t = 0; t < rows; t++) {
    float *v = x + t * n, m = 0, q = 0;
    for (int i = 0; i < n; i++) m += v[i];
    m /= n;
    for (int i = 0; i < n; i++) q += (v[i] - m) * (v[i] - m);
    float s = 1.f / __builtin_sqrtf(q / n + 1e-5f);
    for (int i = 0; i < n; i++) v[i] = (v[i] - m) * s * w[i] + b[i];
  }
}

static void rmsnorm(float *x, int n, const float *w) {
  for (int t = 0; t < T; t++) {
    float *v = x + t * n, q = dot(v, v, n), s = 1.f / __builtin_sqrtf(q / n + 1e-8f);
    for (int i = 0; i < n; i++) v[i] *= s * w[i];
  }
}

/* tokens: 64 x in (the last eight positions, then both ratings' embeddings). pol: 4352 logits. val: loss, draw, win. */
__attribute__((export_name("forward"))) void forward(const Net *n, const float *tokens, float *pol, float *val) {
  const int d = n->d, H = n->heads, hd = d / H, ff = n->ff, gi = n->gi, gen = n->gen;
  float *w = n->work;
  float *x = w;          w += T * d;
  float *qkv = w;        w += T * 3 * d;
  float *att = w;        w += T * d;
  float *tmp = w;        w += T * (ff > d ? ff : d);
  float *tmp2 = w;       w += T * d;
  float *bias = w;       w += H * T * T;
  float *sq = w;         w += 2 * gi + H * gen + 2 * d;
  float *biasT = w;      w += T * T * H;

  linear(tokens, T, n->in, n->tok_w, n->tok_b, d, x);
  const float *p = n->blk;
  for (int bl = 0; bl < n->blocks; bl++) {
    const float *in_w = p; p += 3 * d * d;
    const float *out_w = p; p += d * d;
    const float *s2w = p; p += gi * d;
    const float *s2b = p; p += gi;
    const float *l1w = p; p += gi;
    const float *l1b = p; p += gi;
    const float *s3w = p; p += H * gen * gi;
    const float *s3b = p; p += H * gen;
    const float *l2w = p; p += H * gen;
    const float *l2b = p; p += H * gen;
    const float *f1w = p; p += ff * d;
    const float *f1b = p; p += ff;
    const float *f2w = p; p += d * ff;
    const float *f2b = p; p += d;
    const float *n1 = p; p += d;
    const float *n2 = p; p += d;

    /* geometric attention bias: the position, averaged over the squares, chooses how squares look at each other */
    float *mean = sq, *a = sq + d, *b = a + gi;
    for (int i = 0; i < d; i++) { float s = 0; for (int t = 0; t < T; t++) s += x[t * d + i]; mean[i] = s / T; }
    linear(mean, 1, d, s2w, s2b, gi, a);
    for (int i = 0; i < gi; i++) a[i] = gelu(a[i]);
    layernorm(a, 1, gi, l1w, l1b);
    linear(a, 1, gi, s3w, s3b, H * gen, b);
    for (int i = 0; i < H * gen; i++) b[i] = gelu(b[i]);
    layernorm(b, 1, H * gen, l2w, l2b);
    linear(n->gab, T * T, gen, b, 0, H, biasT); /* biasT[pair][head] = gab[pair] . y[head] */
    for (int h = 0; h < H; h++) for (int i = 0; i < T * T; i++) bias[h * T * T + i] = biasT[i * H + h];

    linear(x, T, d, in_w, 0, 3 * d, qkv);
    const float scale = 1.f / __builtin_sqrtf((float)hd);
    for (int h = 0; h < H; h++) {
      for (int q = 0; q < T; q++) {
        float s[T], m = -1e30f, sum = 0;
        const float *qv = qkv + q * 3 * d + h * hd, *bb = bias + h * T * T + q * T;
        for (int k = 0; k < T; k++) { s[k] = dot(qv, qkv + k * 3 * d + d + h * hd, hd) * scale + bb[k]; if (s[k] > m) m = s[k]; }
        for (int k = 0; k < T; k++) { s[k] = expf_(s[k] - m); sum += s[k]; }
        float *o = att + q * d + h * hd;
        for (int i = 0; i < hd; i++) o[i] = 0;
        for (int k = 0; k < T; k++) {
          const float c = s[k] / sum, *v = qkv + k * 3 * d + 2 * d + h * hd;
          const v128_t cv = wasm_f32x4_splat(c);
          int i = 0;
          for (; i + 4 <= hd; i += 4) wasm_v128_store(o + i, wasm_f32x4_add(wasm_v128_load(o + i), wasm_f32x4_mul(cv, wasm_v128_load(v + i))));
          for (; i < hd; i++) o[i] += c * v[i];
        }
      }
    }
    linear(att, T, d, out_w, 0, d, tmp2);
    for (int i = 0; i < T * d; i++) x[i] += tmp2[i];
    rmsnorm(x, d, n1);
    linear(x, T, d, f1w, f1b, ff, tmp);
    for (int i = 0; i < T * ff; i++) tmp[i] = gelu(tmp[i]);
    linear(tmp, T, ff, f2w, f2b, d, tmp2);
    for (int i = 0; i < T * d; i++) x[i] += tmp2[i];
    rmsnorm(x, d, n2);
  }
  layernorm(x, T, d, n->tn_w, n->tn_b);

  /* moves: from-square . to-square */
  float *from = att, *to = tmp2;
  linear(x, T, d, n->from_w, 0, d, from);
  linear(x, T, d, n->to_w, 0, d, to);
  const float rd = __builtin_sqrtf((float)d);
  linear(from, T, d, to, 0, T, pol);
  for (int i = 0; i < T * T; i++) pol[i] /= rd;
  float promo[8 * 4];
  linear(to + 56 * d, 8, d, n->promo_w, 0, 4, promo);
  for (int f = 0; f < 8; f++)
    for (int g = 0; g < 8; g++)
      for (int k = 0; k < 4; k++) pol[T * T + f * 32 + g * 4 + k] = pol[(48 + f) * T + 56 + g] + promo[g * 4 + k] * rd;

  /* value: the mean square */
  float *m = sq, *h = sq + d;
  for (int i = 0; i < d; i++) { float s = 0; for (int t = 0; t < T; t++) s += x[t * d + i]; m[i] = s / T; }
  layernorm(m, 1, d, n->ln_w, n->ln_b);
  linear(m, 1, d, n->vh_w, n->vh_b, d, h);
  for (int i = 0; i < d; i++) h[i] = h[i] > 0 ? h[i] : 0;
  linear(h, 1, d, n->v_w, n->v_b, 3, val);
}
