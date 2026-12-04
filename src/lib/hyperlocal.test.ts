import { describe, expect, it } from "bun:test";

import {
  distanceInMeters,
  isLocationFresh,
  isValidCoordinates,
  radiusToMeters,
  sortByDistance,
  WORKER_LOCATION_STALE_MS,
} from "@/lib/hyperlocal";

describe("hyperlocal worker discovery", () => {
  it("accepts only the requested 2, 5, 10, and 20 km radii", () => {
    expect([2, 5, 10, 20].map(radiusToMeters)).toEqual([2000, 5000, 10000, 20000]);
    expect(radiusToMeters(3)).toBeNull();
  });

  it("rejects coordinates outside valid latitude and longitude ranges", () => {
    expect(isValidCoordinates({ latitude: 0, longitude: 0 })).toBe(true);
    expect(isValidCoordinates({ latitude: 91, longitude: 0 })).toBe(false);
    expect(isValidCoordinates({ latitude: 0, longitude: 181 })).toBe(false);
    expect(isValidCoordinates({ latitude: Number.NaN, longitude: 0 })).toBe(false);
  });

  it("calculates one degree of longitude at the equator to about 111.2 km", () => {
    expect(distanceInMeters({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 1 })).toBeCloseTo(
      111_195,
      -1,
    );
  });

  it("orders nearby workers from nearest to farthest", () => {
    const workers = [
      { id: "far", distance_meters: 900 },
      { id: "near", distance_meters: 120 },
      { id: "middle", distance_meters: 500 },
    ];
    expect(sortByDistance(workers).map((worker) => worker.id)).toEqual(["near", "middle", "far"]);
  });

  it("treats a worker location as stale at the three-minute boundary", () => {
    const now = Date.parse("2026-12-02T07:00:00.000Z");
    expect(isLocationFresh(new Date(now - WORKER_LOCATION_STALE_MS + 1).toISOString(), now)).toBe(
      true,
    );
    expect(isLocationFresh(new Date(now - WORKER_LOCATION_STALE_MS).toISOString(), now)).toBe(false);
  });
});