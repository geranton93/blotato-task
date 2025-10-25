export type { PijEntry, ScheduledPost, UserId, Platform } from "./core/schedule.js";
export { scheduleDay } from "./core/schedule.js";

export type { Distribution, InverseCdf, Piecewise, Inverse, Piece } from "./core/cdf.js";
export {
  uniformDistribution,
  timeWindowDistribution,
  buildInverseFromPiecewise,
} from "./core/cdf.js";

export { toUnixNs, getDayStartSec, dayKey } from "./core/time.js";

export type { PublishFn } from "./core/dispatcher.js";
export { runDispatcher, rateToGapNs } from "./core/dispatcher.js";

export type { Brand } from "./core/brand.js";
export { brand } from "./core/brand.js";

export { vdc } from "./core/vdc.js";
export { prf64, unitRand01, fracGolden } from "./core/rng.js";
