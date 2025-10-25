export function vdc(index: number, base = 2): number {
  let n = index >>> 0;
  let denom = 1;
  let result = 0;

  while (n > 0) {
    denom *= base;
    result += (n % base) / denom;
    n = Math.floor(n / base);
  }

  return result === 0 ? Number.EPSILON : result;
}
