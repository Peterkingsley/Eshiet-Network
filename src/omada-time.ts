export function omadaTimestampMillis(value: number) {
  if (value < 100_000_000_000) return value * 1000;
  if (value < 100_000_000_000_000) return value;
  return value / 1000;
}
