import type { Distribution } from "./cdf.js";
import type { Brand } from "./brand.js";
import { vdc } from "./vdc.js";
import { prf64, unitRand01, fracGolden } from "./rng.js";
import { buildInverseFromPiecewise } from "./cdf.js";
import { toUnixNs } from "./time.js";

export type UserId = Brand<string, "UserId">;
export type Platform = Brand<string, "Platform">;

export type PijEntry = {
  userId: UserId;
  platform: Platform;
  distribution: Distribution;
};

export type ScheduledPost = {
  userId: UserId;
  platform: Platform;
  atUnixNs: bigint;
};

function feistelPermute(index: number, size: number, seed: bigint): number {
  const mask = 0xffff;
  const k1 = Number(seed & 0xffffffffn);
  const k2 = Number((seed >> 32n) & 0xffffffffn);

  let left = (index >>> 16) & mask;
  let right = index & mask;

  const round = (x: number, k: number) => ((x ^ k) * 2654435761) & mask;

  [left, right] = [right, (left ^ round(right, k1)) & mask];
  [left, right] = [right, (left ^ round(right, k2)) & mask];

  const out = ((left & mask) << 16) | (right & mask);
  return out % size;
}

function uniqueIndex(
  userId: UserId,
  platform: Platform,
  dayKey: string,
  population: number
): number {
  const seed = prf64(`${dayKey}|${platform}`);
  const raw = Number(prf64(`${dayKey}|${platform}|${userId}`) & 0xffffffffn);
  return feistelPermute(raw % Math.max(population, 1), Math.max(population, 1), seed);
}

export function scheduleDay(
  entries: PijEntry[],
  dayKey: string,
  epochBaseSec: number
): ScheduledPost[] {
  const size = entries.length;

  const scrambledIndex: number[] = new Array(size);
  for (let i = 0; i < size; i++) {
    scrambledIndex[i] = uniqueIndex(entries[i].userId, entries[i].platform, dayKey, size);
  }

  const result: ScheduledPost[] = new Array(size);
  for (let i = 0; i < size; i++) {
    const e = entries[i];

    const idx = scrambledIndex[i] + 1;
    const baseU = vdc(idx);
    const u = fracGolden(baseU + unitRand01(`${dayKey}|${e.platform}`));

    const inv =
      e.distribution.kind === "inverse"
        ? e.distribution.inv
        : buildInverseFromPiecewise(e.distribution);

    let tSec = inv(u);

    const eps = 1e-6 * unitRand01(`${dayKey}|${e.platform}|${e.userId}|eps`);
    tSec += eps;

    result[i] = {
      userId: e.userId,
      platform: e.platform,
      atUnixNs: toUnixNs(epochBaseSec, tSec),
    };
  }

  result.sort((a, b) => {
    if (a.atUnixNs < b.atUnixNs) return -1;
    if (a.atUnixNs > b.atUnixNs) return 1;
    const userCmp = a.userId.localeCompare(b.userId);
    if (userCmp !== 0) return userCmp;
    return a.platform.localeCompare(b.platform);
  });

  for (let i = 1; i < result.length; i++) {
    if (result[i].atUnixNs <= result[i - 1].atUnixNs) {
      result[i].atUnixNs = result[i - 1].atUnixNs + 1n;
    }
  }

  return result;
}
