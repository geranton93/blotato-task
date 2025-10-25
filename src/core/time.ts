export function toUnixNs(epochBaseSec: number, tSec: number): bigint {
  const total = epochBaseSec + tSec;
  return BigInt(Math.floor(total * 1e9));
}

export function getDayStartSec(date: Date | string): number {
  const d = typeof date === "string" ? new Date(date) : date;
  d.setUTCHours(0, 0, 0, 0);
  return Math.floor(d.getTime() / 1000);
}

export function dayKey(date: Date, timezone = "UTC"): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}@${timezone}`;
}
