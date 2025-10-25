export type InverseCdf = (u: number) => number;

export type Piece = {
  startSec: number;
  endSec: number;
  weight: number;
};

export type Piecewise = {
  kind: "piecewise";
  bins: Piece[];
};

export type Inverse = {
  kind: "inverse";
  inv: InverseCdf;
};

export type Distribution = Piecewise | Inverse;

export function buildInverseFromPiecewise(p: Piecewise): InverseCdf {
  const bins = [...p.bins];

  let total = 0;
  for (const b of bins) {
    total += b.weight;
  }

  const cdf: Array<{ end: number; c: number; span: number }> = [];
  let acc = 0;

  for (const b of bins) {
    const span = Math.max(0, b.endSec - b.startSec);
    const w = b.weight / (total || 1);
    acc += w;
    cdf.push({ end: b.endSec, c: acc, span });
  }

  return (u: number) => {
    const target = Math.min(Math.max(u, Number.EPSILON), 1 - Number.EPSILON);

    let lo = 0;
    let hi = cdf.length - 1;

    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (target <= cdf[mid].c) {
        hi = mid;
      } else {
        lo = mid + 1;
      }
    }

    const prevC = lo === 0 ? 0 : cdf[lo - 1].c;
    const localU = (target - prevC) / (cdf[lo].c - prevC + Number.EPSILON);
    const end = cdf[lo].end;
    const span = cdf[lo].span;

    return end - span + localU * span;
  };
}

export function uniformDistribution(): Piecewise {
  return {
    kind: "piecewise",
    bins: [{ startSec: 0, endSec: 86400, weight: 1 }],
  };
}

export function timeWindowDistribution(
  windows: Array<{ startHour: number; endHour: number; weight: number }>
): Piecewise {
  return {
    kind: "piecewise",
    bins: windows.map((w) => ({
      startSec: w.startHour * 3600,
      endSec: w.endHour * 3600,
      weight: w.weight,
    })),
  };
}
