/**
 * Simulation arithmetic. Keep operation order stable across JS engines.
 * Distances and angles here come from bounded map coordinates and headings,
 * not arbitrary scientific inputs. Only sqrt delegates to native math.
 */
export const PI = 3.141592653589793;
const HALF_PI = PI / 2;
const QUARTER_PI = PI / 4;

export function square(x: number): number {
  return x * x;
}

export function hypot(x: number, y: number): number {
  return Math.sqrt(x * x + y * y);
}

export function abs(x: number): number {
  return x === 0 ? 0 : x < 0 ? -x : x;
}

export function sign(x: number): number {
  return x > 0 ? 1 : x < 0 ? -1 : x;
}

// At 2^52 the binary64 spacing is 1. Shift positive magnitudes there to
// round to an integer, then correct the direction. No 32-bit truncation.
const INTEGER_BOUND = 4503599627370496;
export function floor(x: number): number {
  if (x === 0 || x >= INTEGER_BOUND || x <= -INTEGER_BOUND) return x;
  const a = abs(x);
  const n = (a + INTEGER_BOUND) - INTEGER_BOUND;
  if (x < 0) return n < a ? -n - 1 : -n;
  return n > a ? n - 1 : n;
}

export function ceil(x: number): number {
  return -floor(-x);
}

export function round(x: number): number {
  if (x === 0 || (x < 0 && x >= -0.5)) return x === 0 ? x : -0;
  const n = floor(x);
  return x - n >= 0.5 ? n + 1 : n;
}

export function min(a: number, b: number, ...rest: number[]): number {
  let best = a < b ? a : b < a ? b : a === b ? (a === 0 && 1 / a < 0 ? a : b) : NaN;
  for (const v of rest) best = min(best, v);
  return best;
}

export function max(a: number, b: number, ...rest: number[]): number {
  let best = a > b ? a : b > a ? b : a === b ? (a === 0 && 1 / a > 0 ? a : b) : NaN;
  for (const v of rest) best = max(best, v);
  return best;
}

// Bit masks and integer hashing only. Discard terms above the low 32 bits.
export function imul(a: number, b: number): number {
  return ((a & 65535) * (b & 65535) + ((((a >>> 16) * (b & 65535)) + ((b >>> 16) * (a & 65535))) << 16)) | 0;
}

export function clz32(x: number): number {
  x >>>= 0;
  if (!x) return 32;
  let count = 0;
  if (x < 65536) { x <<= 16; count += 16; }
  if (!(x >>> 24)) { x <<= 8; count += 8; }
  if (!(x >>> 28)) { x <<= 4; count += 4; }
  if (!(x >>> 30)) { x <<= 2; count += 2; }
  return count + (1 - (x >>> 31));
}

/** HP scaling uses integral wave indices, including the capped endless offset. */
export function powInt(base: number, exponent: number): number {
  if (!Number.isSafeInteger(exponent) || exponent < 0) throw new RangeError('Expected a natural wave index');
  let result = 1;
  while (exponent > 0) {
    const half = floor(exponent / 2);
    if (exponent !== 2 * half) result *= base;
    exponent = half;
    base *= base;
  }
  return result;
}

/** exp(-x) for block easing, normally x = 14/60. Reduce to [0, 1/4]. */
export function decay(x: number): number {
  if (x < 0) throw new RangeError('Negative decay interval');
  if (x > 746) return 0;
  let squares = 0;
  while (x > 0.25) { x /= 2; squares++; }
  let p = 1;
  for (let k = 14; k > 0; k--) p = 1 - x * p / k;
  while (squares-- > 0) p *= p;
  return p;
}

// Taylor polynomials through x^17 and x^16 on [-pi/4, pi/4].
// Splitting pi/2 keeps low bits when subtracting a nearby multiple.
function trig(x: number, cosine: boolean): number {
  if (x === 0) return cosine ? 1 : x;
  const k = round(x / HALF_PI);
  const r = (x - k * 1.5707963267341256) - k * 6.077100506506192e-11;
  const q = k + (cosine ? 1 : 0);
  const z = r * r;
  let p: number;
  if ((q & 1) === 0) {
    p = 1 / 355687428096000;
    p = z * p - 1 / 1307674368000;
    p = z * p + 1 / 6227020800;
    p = z * p - 1 / 39916800;
    p = z * p + 1 / 362880;
    p = z * p - 1 / 5040;
    p = z * p + 1 / 120;
    p = z * p - 1 / 6;
    p = r + r * z * p;
  } else {
    p = 1 / 20922789888000;
    p = z * p - 1 / 87178291200;
    p = z * p + 1 / 479001600;
    p = z * p - 1 / 3628800;
    p = z * p + 1 / 40320;
    p = z * p - 1 / 720;
    p = z * p + 1 / 24;
    p = z * p - 1 / 2;
    p = 1 + z * p;
  }
  return (q & 2) === 0 ? p : -p;
}

export function sin(x: number): number { return trig(x, false); }
export function cos(x: number): number { return trig(x, true); }

export function atan2(y: number, x: number): number {
  if (Number.isNaN(x) || Number.isNaN(y)) return NaN;
  const negativeY = y < 0 || (y === 0 && 1 / y < 0);
  if (y === 0) return x < 0 || 1 / x < 0 ? (negativeY ? -PI : PI) : y;
  const ax = abs(x);
  const ay = abs(y);
  const ratio = ax === ay ? 1 : ay > ax ? ax / ay : ay / ax;
  // The addition identity reduces the series to |u| <= tan(pi/8).
  const shift = ratio > 0.41421356237309503;
  const u = shift ? (ratio - 1) / (ratio + 1) : ratio;
  const z = u * u;
  let p = 1 / 43;
  for (let k = 41; k >= 3; k -= 2) p = 1 / k - z * p;
  let angle = (shift ? QUARTER_PI : 0) + (u - u * z * p);
  if (ay > ax) angle = HALF_PI - angle;
  if (x < 0) angle = PI - angle;
  return negativeY ? -angle : angle;
}
