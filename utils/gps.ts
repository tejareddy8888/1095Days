/**
 * GPS utility functions for the hiking feature.
 * 
 * Pure functions for distance calculation (Haversine), elevation processing
 * with dead-band filtering, and display formatting.
 */

// ─── Distance Calculation ─────────────────────────────────────────

/**
 * Calculate the great-circle distance between two GPS coordinates
 * using the Haversine formula.
 * @returns Distance in meters
 */
export function haversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000; // Earth's radius in meters
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;

  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Calculate cumulative distance from an array of { latitude, longitude } points.
 * @returns Total distance in meters
 */
export function totalPathDistance(
  points: Array<{ latitude: number; longitude: number }>
): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += haversineDistance(
      points[i - 1].latitude,
      points[i - 1].longitude,
      points[i].latitude,
      points[i].longitude
    );
  }
  return total;
}

// ─── Elevation Processing ─────────────────────────────────────────

/** Default dead-band threshold to filter GPS altitude noise (meters). */
export const ELEVATION_DEAD_BAND = 3;

/**
 * Calculate elevation gain and loss between two altitude readings,
 * applying a dead-band filter to suppress GPS noise.
 *
 * The dead-band approach: only count an altitude change if it exceeds
 * the threshold. This prevents noisy GPS readings from inflating
 * cumulative elevation values.
 */
export function calculateElevationChange(
  prevAltitude: number | null,
  currAltitude: number | null,
  deadBand: number = ELEVATION_DEAD_BAND
): { gain: number; loss: number; significantChange: boolean } {
  if (prevAltitude == null || currAltitude == null) {
    return { gain: 0, loss: 0, significantChange: false };
  }

  const diff = currAltitude - prevAltitude;

  if (Math.abs(diff) < deadBand) {
    return { gain: 0, loss: 0, significantChange: false };
  }

  return {
    gain: diff > 0 ? diff : 0,
    loss: diff < 0 ? Math.abs(diff) : 0,
    significantChange: true,
  };
}

/**
 * Convert barometric pressure (hPa) to altitude (meters) using the
 * international barometric formula.
 *
 * Note: This gives an approximate altitude based on the standard
 * atmosphere (sea-level pressure 1013.25 hPa). Actual altitude will
 * drift with weather. Use only for *relative* elevation changes
 * by comparing against a reference pressure.
 */
export function altitudeFromPressure(
  pressureHPa: number,
  referencePressureHPa: number = 1013.25
): number {
  return 44330 * (1 - Math.pow(pressureHPa / referencePressureHPa, 1 / 5.255));
}

// ─── Data Quality Filtering ──────────────────────────────────────

/**
 * Determine whether a GPS reading is accurate enough to use.
 * Filters out poor-accuracy fixes, impossible speeds (for hiking),
 * and near-duplicate points.
 */
export function shouldAcceptGpsPoint(
  latitude: number,
  longitude: number,
  accuracy: number | null,
  speed: number | null,
  lastPoint?: { latitude: number; longitude: number } | null
): boolean {
  // Reject inaccurate readings (>30m horizontal accuracy)
  if (accuracy != null && accuracy > 30) return false;

  // Reject impossible speeds for hiking (>15 km/h ≈ 4.17 m/s is very fast hiking)
  // Allow up to 50 km/h (13.9 m/s) to avoid filtering trail running
  if (speed != null && speed > 13.9) return false;

  // Reject near-duplicate points (less than 2m movement = GPS noise)
  if (lastPoint) {
    const dist = haversineDistance(
      lastPoint.latitude,
      lastPoint.longitude,
      latitude,
      longitude
    );
    if (dist < 2) return false;
  }

  return true;
}

// ─── Formatting Utilities ─────────────────────────────────────────

/**
 * Format distance in meters to a human-readable string.
 * @example formatDistance(3420, 'km') → "3.42"
 * @example formatDistance(3420, 'mi') → "2.13"
 */
export function formatDistance(meters: number, unit: 'km' | 'mi'): string {
  if (unit === 'mi') {
    return (meters / 1609.344).toFixed(2);
  }
  return (meters / 1000).toFixed(2);
}

/**
 * Format distance with unit suffix.
 * @example formatDistanceWithUnit(3420, 'km') → "3.42 km"
 */
export function formatDistanceWithUnit(
  meters: number,
  unit: 'km' | 'mi'
): string {
  return `${formatDistance(meters, unit)} ${unit}`;
}

/**
 * Format pace as min:sec per unit (km or mi).
 * @param secondsPerKm Pace in seconds per kilometer
 * @example formatPace(512, 'km') → "8:32"
 */
export function formatPace(
  secondsPerKm: number,
  unit: 'km' | 'mi' = 'km'
): string {
  if (!secondsPerKm || !isFinite(secondsPerKm) || secondsPerKm <= 0) {
    return '--:--';
  }

  // Convert to seconds per mile if needed
  const paceSeconds = unit === 'mi' ? secondsPerKm * 1.60934 : secondsPerKm;

  const minutes = Math.floor(paceSeconds / 60);
  const seconds = Math.floor(paceSeconds % 60);

  // Cap at 99:59 to avoid absurd displays when standing still
  if (minutes > 99) return '--:--';

  return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
}

/**
 * Format pace with unit suffix.
 * @example formatPaceWithUnit(512, 'km') → "8:32 /km"
 */
export function formatPaceWithUnit(
  secondsPerKm: number,
  unit: 'km' | 'mi' = 'km'
): string {
  return `${formatPace(secondsPerKm, unit)} /${unit}`;
}

/**
 * Format elevation in meters to a display string.
 * @example formatElevation(245, 'km') → "245" (meters)
 * @example formatElevation(245, 'mi') → "804" (feet)
 */
export function formatElevation(meters: number | null, unit: 'km' | 'mi'): string {
  if (meters == null) return '--';
  if (unit === 'mi') {
    return Math.round(meters * 3.28084).toString();
  }
  return Math.round(meters).toString();
}

/**
 * Get the elevation unit label.
 */
export function elevationUnit(distanceUnit: 'km' | 'mi'): string {
  return distanceUnit === 'mi' ? 'ft' : 'm';
}

/**
 * Format speed in m/s to a display string.
 * @example formatSpeed(1.39, 'km') → "5.0" (km/h)
 * @example formatSpeed(1.39, 'mi') → "3.1" (mph)
 */
export function formatSpeed(
  metersPerSecond: number | null,
  unit: 'km' | 'mi'
): string {
  if (metersPerSecond == null || metersPerSecond <= 0) return '0.0';

  if (unit === 'mi') {
    return (metersPerSecond * 2.23694).toFixed(1); // m/s → mph
  }
  return (metersPerSecond * 3.6).toFixed(1); // m/s → km/h
}

/**
 * Get the speed unit label.
 */
export function speedUnit(distanceUnit: 'km' | 'mi'): string {
  return distanceUnit === 'mi' ? 'mph' : 'km/h';
}

/**
 * Format elapsed seconds to HH:MM:SS or MM:SS.
 */
export function formatDuration(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;

  if (h > 0) {
    return `${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  }
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

/**
 * Calculate pace from distance and elapsed time.
 * @returns Pace in seconds per kilometer
 */
export function calculatePace(
  distanceMeters: number,
  elapsedSeconds: number
): number {
  if (distanceMeters <= 0 || elapsedSeconds <= 0) return 0;
  const distanceKm = distanceMeters / 1000;
  return elapsedSeconds / distanceKm;
}
