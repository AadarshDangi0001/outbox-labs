export const HOUR_MS = 60 * 60 * 1000

/** Start (ms) of the clock hour that contains `at`. */
export function hourWindowStart(at: number): number {
  return Math.floor(at / HOUR_MS) * HOUR_MS
}

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}
