export type QualityInfo = { low: boolean; webgl: boolean };

/** Single unified lightweight mode across all devices. */
export function detectQuality(): QualityInfo {
  return { low: true, webgl: true };
}

export function detectLow() {
  return true;
}
