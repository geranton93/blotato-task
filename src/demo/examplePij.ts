import type { Distribution } from "../core/cdf.js";
import { timeWindowDistribution, uniformDistribution } from "../core/cdf.js";

export const profiles = {
  uniform: uniformDistribution(),

  morningPerson: timeWindowDistribution([
    { startHour: 7, endHour: 11, weight: 0.7 },
    { startHour: 11, endHour: 23, weight: 0.3 },
  ]),

  nightOwl: timeWindowDistribution([
    { startHour: 0, endHour: 7, weight: 0.3 },
    { startHour: 20, endHour: 24, weight: 0.7 },
  ]),

  businessHours: timeWindowDistribution([
    { startHour: 9, endHour: 18, weight: 0.8 },
    { startHour: 18, endHour: 24, weight: 0.2 },
  ]),

  bimodal: timeWindowDistribution([
    { startHour: 7, endHour: 9, weight: 0.35 },
    { startHour: 9, endHour: 17, weight: 0.3 },
    { startHour: 17, endHour: 21, weight: 0.35 },
  ]),

  lunchBreak: timeWindowDistribution([
    { startHour: 11, endHour: 14, weight: 0.6 },
    { startHour: 14, endHour: 24, weight: 0.4 },
  ]),

  atomicHours: {
    kind: "piecewise" as const,
    bins: [
      { startSec: 9 * 3600, endSec: 9 * 3600 + 60, weight: 0.25 },
      { startSec: 12 * 3600, endSec: 12 * 3600 + 60, weight: 0.25 },
      { startSec: 15 * 3600, endSec: 15 * 3600 + 60, weight: 0.25 },
      { startSec: 18 * 3600, endSec: 18 * 3600 + 60, weight: 0.25 },
    ],
  },
} satisfies Record<string, Distribution>;

export const platformProfiles = {
  twitter: profiles.bimodal,
  linkedin: profiles.businessHours,
  instagram: profiles.nightOwl,
  facebook: profiles.uniform,
  tiktok: profiles.nightOwl,
  reddit: profiles.uniform,
};

export function getRandomProfile(): Distribution {
  const keys = Object.keys(profiles);
  const randomKey = keys[Math.floor(Math.random() * keys.length)] as keyof typeof profiles;
  return profiles[randomKey];
}
