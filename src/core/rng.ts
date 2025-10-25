export function prf64(input: string): bigint {
  let h = 0n;
  for (let i = 0; i < input.length; i++) {
    h = ((h ^ BigInt(input.charCodeAt(i))) * 0x9e3779b97f4a7c15n) & 0xffffffffffffffffn;
    h = ((h ^ (h >> 27n)) * 0x94d049bb133111ebn) & 0xffffffffffffffffn;
    h = h ^ (h >> 31n);
  }
  return h & 0xffffffffffffffffn;
}

export function unitRand01(seed: string): number {
  const x = Number(prf64(seed) >> 11n) / 2 ** 53;
  return x > 0 ? x : Number.MIN_VALUE;
}

const PHI = (Math.sqrt(5) - 1) / 2;

export function fracGolden(x: number): number {
  const y = x * PHI;
  return y - Math.floor(y);
}
