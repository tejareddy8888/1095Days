import {
  haversineDistance,
  totalPathDistance,
  calculateElevationChange,
  altitudeFromPressure,
  shouldAcceptGpsPoint,
  formatDistance,
  formatDistanceWithUnit,
  formatPace,
  formatPaceWithUnit,
  formatElevation,
  elevationUnit,
  formatSpeed,
  speedUnit,
  formatDuration,
  calculatePace,
} from '../gps';

describe('GPS Utility Functions', () => {
  describe('haversineDistance', () => {
    it('should return 0 for the same coordinates', () => {
      const lat = 51.5074;
      const lon = -0.1278;
      expect(haversineDistance(lat, lon, lat, lon)).toBeCloseTo(0, 1);
    });

    it('should calculate distance correctly between two points', () => {
      // London to Paris is approx 344 km (344,000 meters)
      const lat1 = 51.5074; // London
      const lon1 = -0.1278;
      const lat2 = 48.8566; // Paris
      const lon2 = 2.3522;
      const dist = haversineDistance(lat1, lon1, lat2, lon2);
      expect(dist / 1000).toBeCloseTo(344, 0); // roughly 344 km
    });
  });

  describe('totalPathDistance', () => {
    it('should calculate total distance along a path', () => {
      const points = [
        { latitude: 51.5074, longitude: -0.1278 }, // London
        { latitude: 48.8566, longitude: 2.3522 },  // Paris
        { latitude: 50.8503, longitude: 4.3517 },  // Brussels
      ];
      const dist1 = haversineDistance(points[0].latitude, points[0].longitude, points[1].latitude, points[1].longitude);
      const dist2 = haversineDistance(points[1].latitude, points[1].longitude, points[2].latitude, points[2].longitude);
      expect(totalPathDistance(points)).toBe(dist1 + dist2);
    });
  });

  describe('calculateElevationChange', () => {
    it('should ignore changes below the dead-band threshold', () => {
      const result = calculateElevationChange(100, 102, 3); // 2m difference, threshold 3m
      expect(result).toEqual({
        gain: 0,
        loss: 0,
        significantChange: false,
      });
    });

    it('should record elevation gain when above dead-band', () => {
      const result = calculateElevationChange(100, 105, 3); // 5m gain, threshold 3m
      expect(result).toEqual({
        gain: 5,
        loss: 0,
        significantChange: true,
      });
    });

    it('should record elevation loss when above dead-band', () => {
      const result = calculateElevationChange(100, 95, 3); // 5m loss, threshold 3m
      expect(result).toEqual({
        gain: 0,
        loss: 5,
        significantChange: true,
      });
    });
  });

  describe('altitudeFromPressure', () => {
    it('should calculate approximate altitude from hPa', () => {
      // 1013.25 hPa is standard sea level
      expect(altitudeFromPressure(1013.25)).toBeCloseTo(0, 1);
      // Lower pressure should result in higher altitude
      expect(altitudeFromPressure(900)).toBeGreaterThan(0);
    });
  });

  describe('shouldAcceptGpsPoint', () => {
    it('should reject points with poor accuracy', () => {
      expect(shouldAcceptGpsPoint(0, 0, 35, 1)).toBe(false); // accuracy > 30m
    });

    it('should reject points with impossible speeds', () => {
      expect(shouldAcceptGpsPoint(0, 0, 10, 15)).toBe(false); // speed > 13.9 m/s (50 km/h)
    });

    it('should reject points that are too close to the last point', () => {
      const lastPoint = { latitude: 51.5074, longitude: -0.1278 };
      // Move by a tiny fraction of a degree (roughly 0.1 meters)
      const lat = 51.507400001;
      const lon = -0.1278;
      expect(shouldAcceptGpsPoint(lat, lon, 5, 1, lastPoint)).toBe(false);
    });

    it('should accept accurate and distinct points', () => {
      const lastPoint = { latitude: 51.5074, longitude: -0.1278 };
      // Move by approx 10 meters
      const lat = 51.5075;
      const lon = -0.1278;
      expect(shouldAcceptGpsPoint(lat, lon, 5, 1, lastPoint)).toBe(true);
    });
  });

  describe('formatDistance', () => {
    it('should format meters to kilometers correctly', () => {
      expect(formatDistance(1500, 'km')).toBe('1.50');
      expect(formatDistance(342, 'km')).toBe('0.34');
    });

    it('should format meters to miles correctly', () => {
      expect(formatDistance(1609.344, 'mi')).toBe('1.00');
    });
  });

  describe('formatPace', () => {
    it('should format pace in seconds/km correctly', () => {
      expect(formatPace(300, 'km')).toBe('5:00'); // 5:00/km
      expect(formatPace(325, 'km')).toBe('5:25');
    });

    it('should handle zero or invalid pace gracefully', () => {
      expect(formatPace(0, 'km')).toBe('--:--');
      expect(formatPace(-10, 'km')).toBe('--:--');
    });
  });

  describe('formatElevation', () => {
    it('should format elevation in meters to meters', () => {
      expect(formatElevation(152.4, 'km')).toBe('152');
    });

    it('should format elevation in meters to feet', () => {
      expect(formatElevation(100, 'mi')).toBe('328'); // 100m * 3.28084 ≈ 328ft
    });
  });

  describe('formatSpeed', () => {
    it('should format m/s to km/h correctly', () => {
      expect(formatSpeed(10, 'km')).toBe('36.0'); // 10 m/s = 36 km/h
    });

    it('should format m/s to mph correctly', () => {
      expect(formatSpeed(10, 'mi')).toBe('22.4'); // 10 m/s ≈ 22.4 mph
    });
  });

  describe('formatDuration', () => {
    it('should format seconds to MM:SS', () => {
      expect(formatDuration(45)).toBe('0:45');
      expect(formatDuration(65)).toBe('1:05');
    });

    it('should format seconds to HH:MM:SS', () => {
      expect(formatDuration(3600)).toBe('1:00:00');
      expect(formatDuration(3665)).toBe('1:01:05');
    });
  });
});
