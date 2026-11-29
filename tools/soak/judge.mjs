// Whether a soak run stayed flat: the last windows against the first, for memory and for time.
/** Heap growth allowed from the first window to the last, in KB. A leak of one round's worth would pass it in a few hundred rounds. */
export const HEAP_GROWTH_KB = 2048;
/** How much slower the last window's 95th percentile may be than the first's, as a ratio, plus a floor for timer noise in ms. */
export const P95_RATIO = 2;
export const P95_FLOOR_MS = 1;

/** { ok, summary } for samples [{ heapKB, p95 }], comparing the mean of the first third with the mean of the last third. */
export function flat(samples) {
  if (samples.length < 3) return { ok: false, summary: `only ${samples.length} windows; at least 3 are needed` };
  const third = Math.max(1, Math.floor(samples.length / 3));
  const mean = (list, key) => list.reduce((n, s) => n + s[key], 0) / list.length;
  const first = samples.slice(0, third);
  const last = samples.slice(-third);
  const grew = mean(last, "heapKB") - mean(first, "heapKB");
  const p95First = mean(first, "p95");
  const p95Last = mean(last, "p95");
  const heapOk = grew <= HEAP_GROWTH_KB;
  const timeOk = p95Last <= p95First * P95_RATIO + P95_FLOOR_MS;
  return {
    ok: heapOk && timeOk,
    summary: `heap ${grew >= 0 ? "+" : ""}${grew.toFixed(0)} KB from the first windows to the last (allowed ${HEAP_GROWTH_KB})${heapOk ? "" : " FAIL"}; ` +
      `p95 of an action ${p95First.toFixed(2)} ms then ${p95Last.toFixed(2)} ms (allowed ${P95_RATIO}x + ${P95_FLOOR_MS} ms)${timeOk ? "" : " FAIL"}`,
  };
}
