// Number and unit formatting for the interface. Plain words, no em dashes.

export function formatYears(years: number): string {
  const y = Math.abs(years);
  if (y >= 1e6) return `${trim(years / 1e6, y >= 1e7 ? 0 : 2)} million years`;
  return `${Math.round(years).toLocaleString('en-US')} years`;
}

/** Short form for tight spaces: 1.34 Myr, 340 kyr. */
export function formatYearsShort(years: number): string {
  const y = Math.abs(years);
  if (y >= 1e6) return `${trim(years / 1e6, 2)} Myr`;
  if (y >= 1e3) return `${Math.round(years / 1e3)} kyr`;
  return `${Math.round(years)} yr`;
}

export function formatRate(yearsPerSecond: number): string {
  if (yearsPerSecond >= 1e6) return `${trim(yearsPerSecond / 1e6, 2)} million years per second`;
  return `${Math.round(yearsPerSecond).toLocaleString('en-US')} years per second`;
}

export function formatLength(cm: number): string {
  if (cm < 0.095) return `${trim(cm * 10, 1)} mm`;
  if (cm < 1) return `${Math.round(cm * 10)} mm`;
  return `${trim(cm, 1)} cm`;
}

export const percent = (f: number, digits = 0) => `${(f * 100).toFixed(digits)}%`;

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
}

/** Fixed digits without trailing zeros. */
export function trim(v: number, digits: number): string {
  return String(Number(v.toFixed(digits)));
}

/** A parameter value with sensible digits for its range. */
export function formatValue(v: number, min: number, max: number): string {
  const span = max - min;
  if (Math.abs(v) >= 1000) return Math.round(v).toLocaleString('en-US');
  if (span >= 100) return trim(v, 0);
  if (span >= 10) return trim(v, 1);
  if (span >= 1) return trim(v, 2);
  return trim(v, 3);
}
