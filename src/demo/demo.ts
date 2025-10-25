import type { PijEntry, Platform } from "../core/schedule.js";
import { scheduleDay } from "../core/schedule.js";
import { runDispatcher, rateToGapNs } from "../core/dispatcher.js";
import { getDayStartSec, dayKey } from "../core/time.js";
import { profiles } from "./examplePij.js";
import { brand } from "../core/brand.js";

function formatTime(unixNs: bigint): string {
  const ms = Number(unixNs / 1_000_000n);
  const date = new Date(ms);
  const hours = date.getUTCHours().toString().padStart(2, "0");
  const minutes = date.getUTCMinutes().toString().padStart(2, "0");
  const seconds = date.getUTCSeconds().toString().padStart(2, "0");
  const millis = date.getUTCMilliseconds().toString().padStart(3, "0");
  const micros = ((Number(unixNs) % 1_000_000) / 1000).toFixed(0).padStart(3, "0");
  return `${hours}:${minutes}:${seconds}.${millis}.${micros}`;
}

async function main() {
  console.log("=".repeat(80));
  console.log("Collision-Free Queueing Strategy Demo");
  console.log("=".repeat(80));
  console.log();

  const users = Array.from({ length: 20 }, (_, i) => brand<string, "UserId">(`user${i + 1}`));
  const platforms = ["twitter", "linkedin", "instagram"].map((p) => brand<string, "Platform">(p));

  const entries: PijEntry[] = [];
  const profileKeys = Object.keys(profiles) as (keyof typeof profiles)[];

  for (const user of users) {
    for (const platform of platforms) {
      const profileIndex = entries.length % profileKeys.length;
      const profileKey = profileKeys[profileIndex];

      entries.push({
        userId: user,
        platform,
        distribution: profiles[profileKey],
      });
    }
  }

  console.log(`📊 Configuration:`);
  console.log(`   Users: ${users.length}`);
  console.log(`   Platforms: ${platforms.length}`);
  console.log(`   Total entries: ${entries.length}`);
  console.log(`   Distribution profiles used: ${profileKeys.length}`);
  console.log();

  const today = new Date();
  const key = dayKey(today);
  const epochBase = getDayStartSec(today);

  console.log(`📅 Scheduling day: ${key}`);
  console.log(`   Epoch base: ${epochBase} (${new Date(epochBase * 1000).toISOString()})`);
  console.log();

  console.log("⚙️  Generating collision-free schedule...");
  const start = Date.now();
  const schedule = scheduleDay(entries, key, epochBase);
  const elapsed = Date.now() - start;

  console.log(`✓  Schedule generated in ${elapsed}ms`);
  console.log();

  const timestamps = new Set(schedule.map((s) => s.atUnixNs.toString()));
  console.log(`✓  Uniqueness check: ${timestamps.size}/${schedule.length} unique timestamps`);
  if (timestamps.size !== schedule.length) {
    console.log(`⚠️  WARNING: Found ${schedule.length - timestamps.size} collisions!`);
  }
  console.log();

  console.log("📋 First 30 scheduled posts:");
  console.log("-".repeat(80));
  console.log("Time (UTC)              User      Platform    Distribution");
  console.log("-".repeat(80));

  for (let i = 0; i < Math.min(30, schedule.length); i++) {
    const post = schedule[i];
    const entry = entries.find((e) => e.userId === post.userId && e.platform === post.platform);
    const profileName = entry
      ? Object.entries(profiles).find(([_, v]) => v === entry.distribution)?.[0] || "custom"
      : "unknown";

    console.log(
      `${formatTime(post.atUnixNs)}  ${post.userId.padEnd(9)} ${post.platform.padEnd(11)} ${profileName}`
    );
  }
  console.log("-".repeat(80));
  console.log();

  console.log("📊 Posts per platform:");
  const perPlatform = new Map<Platform, number>();
  for (const post of schedule) {
    perPlatform.set(post.platform, (perPlatform.get(post.platform) || 0) + 1);
  }
  for (const [platform, count] of perPlatform) {
    console.log(`   ${platform.padEnd(11)}: ${count} posts`);
  }
  console.log();

  console.log("🚀 Running dispatcher with rate limits...");
  console.log("   Twitter: 10 posts/second");
  console.log("   LinkedIn: 5 posts/second");
  console.log("   Instagram: 3 posts/second");
  console.log();

  const rateLimits = new Map<Platform, bigint>([
    [brand<string, "Platform">("twitter"), rateToGapNs(10)],
    [brand<string, "Platform">("linkedin"), rateToGapNs(5)],
    [brand<string, "Platform">("instagram"), rateToGapNs(3)],
  ]);

  let publishCount = 0;
  await runDispatcher(
    schedule.slice(0, 20),
    async (_job) => {
      publishCount++;
    },
    rateLimits
  );

  console.log(`✓  Published ${publishCount} posts (simulated)`);
  console.log();

  console.log("=".repeat(80));
  console.log("Demo complete!");
  console.log("=".repeat(80));
}

main().catch(console.error);
