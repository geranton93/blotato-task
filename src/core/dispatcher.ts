import type { ScheduledPost } from "./schedule.js";
import type { UserId, Platform } from "./schedule.js";
import crypto from "node:crypto";

export type PublishFn = (job: {
  userId: UserId;
  platform: Platform;
  body: string;
  idempotencyKey: string;
  atUnixNs: bigint;
}) => Promise<void>;

export async function runDispatcher(
  queue: ScheduledPost[],
  publish: PublishFn,
  minGapNsByPlatform: Map<Platform, bigint> = new Map()
): Promise<void> {
  const lastByPlatform = new Map<Platform, bigint>();

  for (const job of queue) {
    const minGap = minGapNsByPlatform.get(job.platform) ?? 0n;
    const last = lastByPlatform.get(job.platform) ?? -1n;
    let at = job.atUnixNs;

    if (last >= 0n && at - last < minGap) {
      at = last + minGap;
    }

    const idem = crypto
      .createHash("sha256")
      .update(`${job.userId}|${job.platform}|${at.toString()}`)
      .digest("hex");

    await publish({
      userId: job.userId,
      platform: job.platform,
      body: "payload",
      idempotencyKey: idem,
      atUnixNs: at,
    });

    lastByPlatform.set(job.platform, at);
  }
}

export function rateToGapNs(requestsPerSecond: number): bigint {
  return BigInt(Math.ceil(1e9 / requestsPerSecond));
}
