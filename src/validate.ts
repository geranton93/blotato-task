import type { PijEntry } from "./core/schedule.js";
import { scheduleDay } from "./core/schedule.js";
import { uniformDistribution, timeWindowDistribution } from "./core/cdf.js";
import { getDayStartSec } from "./core/time.js";
import { brand } from "./core/brand.js";

let passed = 0;
let failed = 0;

function test(name: string, fn: () => boolean | Promise<boolean>) {
  try {
    const result = fn();
    if (result instanceof Promise) {
      result.then((r) => {
        if (r) {
          passed++;
          console.log(`✓ ${name}`);
        } else {
          failed++;
          console.log(`✗ ${name}`);
        }
      });
    } else {
      if (result) {
        passed++;
        console.log(`✓ ${name}`);
      } else {
        failed++;
        console.log(`✗ ${name}`);
      }
    }
  } catch (e) {
    failed++;
    console.log(`✗ ${name}: ${e}`);
  }
}

console.log("Running validation tests...\n");

const SMALL_SAMPLE_SIZE = 100;
const LARGE_SAMPLE_SIZE = 10000;
const MEDIUM_SAMPLE_SIZE = 50;
const STATISTICAL_RUNS = 10;
const STATISTICAL_ENTRIES_PER_RUN = 1000;

test("Uniqueness with N=100", () => {
  const entries: PijEntry[] = [];
  for (let i = 0; i < SMALL_SAMPLE_SIZE; i++) {
    entries.push({
      userId: brand<string, "UserId">(`user${i}`),
      platform: brand<string, "Platform">("twitter"),
      distribution: uniformDistribution(),
    });
  }
  const schedule = scheduleDay(entries, "2025-01-15@UTC", getDayStartSec("2025-01-15"));
  const timestamps = new Set(schedule.map((s) => s.atUnixNs.toString()));
  return timestamps.size === SMALL_SAMPLE_SIZE;
});

test("Uniqueness with N=10000", () => {
  const entries: PijEntry[] = [];
  for (let i = 0; i < LARGE_SAMPLE_SIZE; i++) {
    entries.push({
      userId: brand<string, "UserId">(`user${i}`),
      platform: brand<string, "Platform">(i % 2 === 0 ? "twitter" : "linkedin"),
      distribution: uniformDistribution(),
    });
  }
  const schedule = scheduleDay(entries, "2025-01-15@UTC", getDayStartSec("2025-01-15"));
  const timestamps = new Set(schedule.map((s) => s.atUnixNs.toString()));
  return timestamps.size === LARGE_SAMPLE_SIZE;
});

test("Determinism - repeated calls produce same results", () => {
  const entries: PijEntry[] = [];
  for (let i = 0; i < MEDIUM_SAMPLE_SIZE; i++) {
    entries.push({
      userId: brand<string, "UserId">(`user${i}`),
      platform: brand<string, "Platform">("twitter"),
      distribution: timeWindowDistribution([
        { startHour: 9, endHour: 11, weight: 0.5 },
        { startHour: 18, endHour: 21, weight: 0.5 },
      ]),
    });
  }

  const schedule1 = scheduleDay(entries, "2025-01-15@UTC", getDayStartSec("2025-01-15"));
  const schedule2 = scheduleDay(entries, "2025-01-15@UTC", getDayStartSec("2025-01-15"));

  if (schedule1.length !== schedule2.length) return false;
  for (let i = 0; i < schedule1.length; i++) {
    if (
      schedule1[i].userId !== schedule2[i].userId ||
      schedule1[i].platform !== schedule2[i].platform ||
      schedule1[i].atUnixNs !== schedule2[i].atUnixNs
    ) {
      return false;
    }
  }
  return true;
});

test("Time window distribution adherence", () => {
  const entries: PijEntry[] = [];
  for (let i = 0; i < SMALL_SAMPLE_SIZE; i++) {
    entries.push({
      userId: brand<string, "UserId">(`user${i}`),
      platform: brand<string, "Platform">("twitter"),
      distribution: timeWindowDistribution([{ startHour: 9, endHour: 11, weight: 1 }]),
    });
  }

  const schedule = scheduleDay(entries, "2025-01-15@UTC", getDayStartSec("2025-01-15"));
  const startOfDay = getDayStartSec("2025-01-15");
  const nineAM = BigInt((startOfDay + 9 * 3600) * 1e9);
  const elevenAM = BigInt((startOfDay + 11 * 3600) * 1e9);

  for (const post of schedule) {
    if (post.atUnixNs < nineAM || post.atUnixNs >= elevenAM) {
      return false;
    }
  }
  return true;
});

test("Schedule maintains sorted order", () => {
  const entries: PijEntry[] = [];
  for (let i = 0; i < SMALL_SAMPLE_SIZE; i++) {
    entries.push({
      userId: brand<string, "UserId">(`user${i}`),
      platform: brand<string, "Platform">("twitter"),
      distribution: uniformDistribution(),
    });
  }

  const schedule = scheduleDay(entries, "2025-01-15@UTC", getDayStartSec("2025-01-15"));

  for (let i = 1; i < schedule.length; i++) {
    if (schedule[i].atUnixNs <= schedule[i - 1].atUnixNs) {
      return false;
    }
  }
  return true;
});

test("Atomic distributions produce unique timestamps", () => {
  const entries: PijEntry[] = [];
  const atomicDist = {
    kind: "piecewise" as const,
    bins: [{ startSec: 9 * 3600, endSec: 9 * 3600 + 1, weight: 1 }],
  };

  for (let i = 0; i < SMALL_SAMPLE_SIZE; i++) {
    entries.push({
      userId: brand<string, "UserId">(`user${i}`),
      platform: brand<string, "Platform">("twitter"),
      distribution: atomicDist,
    });
  }

  const schedule = scheduleDay(entries, "2025-01-15@UTC", getDayStartSec("2025-01-15"));
  const timestamps = new Set(schedule.map((s) => s.atUnixNs.toString()));
  return timestamps.size === SMALL_SAMPLE_SIZE;
});

test("Multiple platforms all get unique timestamps", () => {
  const entries: PijEntry[] = [];
  const platforms = ["twitter", "linkedin", "instagram", "facebook"];

  for (let i = 0; i < SMALL_SAMPLE_SIZE; i++) {
    entries.push({
      userId: brand<string, "UserId">(`user${i}`),
      platform: brand<string, "Platform">(platforms[i % platforms.length]),
      distribution: uniformDistribution(),
    });
  }

  const schedule = scheduleDay(entries, "2025-01-15@UTC", getDayStartSec("2025-01-15"));
  const timestamps = new Set(schedule.map((s) => s.atUnixNs.toString()));
  return timestamps.size === SMALL_SAMPLE_SIZE;
});

test("Zero collisions across multiple runs", () => {
  let totalCollisions = 0;

  for (let run = 0; run < STATISTICAL_RUNS; run++) {
    const entries: PijEntry[] = [];
    for (let i = 0; i < STATISTICAL_ENTRIES_PER_RUN; i++) {
      entries.push({
        userId: brand<string, "UserId">(`user${i}`),
        platform: brand<string, "Platform">("twitter"),
        distribution: uniformDistribution(),
      });
    }

    const schedule = scheduleDay(
      entries,
      `2025-01-0${run + 1}@UTC`,
      getDayStartSec(`2025-01-0${run + 1}`)
    );

    const timestamps = new Set(schedule.map((s) => s.atUnixNs.toString()));
    totalCollisions += schedule.length - timestamps.size;
  }

  return totalCollisions === 0;
});

setTimeout(() => {
  console.log(`\n${"=".repeat(50)}`);
  console.log(`Passed: ${passed}/${passed + failed}`);
  console.log(`Failed: ${failed}/${passed + failed}`);
  console.log(`${"=".repeat(50)}`);

  if (failed > 0) {
    process.exit(1);
  }
}, 100);
