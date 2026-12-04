import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { PublicWorker } from "@/lib/workers";

export const SERVICE_CATEGORIES = [
  "Electrician",
  "Plumber",
  "Carpenter",
  "AC Service",
  "Painter",
  "Cleaner",
  "Mechanic",
  "Tutor",
] as const;

export const RADIUS_OPTIONS_KM = [2, 5, 10, 20] as const;
export type SearchRadiusKm = (typeof RADIUS_OPTIONS_KM)[number];

export const CUSTOMER_LOCATION_STORAGE_KEY = "skilllink-customer-location";
export const WORKER_LOCATION_STALE_MS = 3 * 60 * 1000;
export const WORKER_LOCATION_MIN_MOVE_METERS = 25;
export const WORKER_LOCATION_MIN_UPDATE_MS = 60 * 1000;

export type Coordinates = { latitude: number; longitude: number };

export type CustomerLocation = Coordinates & {
  label: string;
  source: "gps" | "manual";
};

export type NearbyWorker = PublicWorker & { distance_meters: number };

export function isValidCoordinates(value: Coordinates | null | undefined): value is Coordinates {
  return (
    value !== null &&
    value !== undefined &&
    Number.isFinite(value.latitude) &&
    Number.isFinite(value.longitude) &&
    value.latitude >= -90 &&
    value.latitude <= 90 &&
    value.longitude >= -180 &&
    value.longitude <= 180
  );
}

export function radiusToMeters(radiusKm: number): number | null {
  return RADIUS_OPTIONS_KM.includes(radiusKm as SearchRadiusKm) ? radiusKm * 1000 : null;
}

export function distanceInMeters(from: Coordinates, to: Coordinates): number {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeDelta = radians(to.latitude - from.latitude);
  const longitudeDelta = radians(to.longitude - from.longitude);
  const fromLatitude = radians(from.latitude);
  const toLatitude = radians(to.latitude);
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(fromLatitude) * Math.cos(toLatitude) * Math.sin(longitudeDelta / 2) ** 2;

  return 6_371_000 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

export function sortByDistance<T extends { distance_meters: number }>(workers: T[]): T[] {
  return [...workers].sort((a, b) => a.distance_meters - b.distance_meters);
}

export function isLocationFresh(updatedAt: string, now = Date.now()): boolean {
  const timestamp = Date.parse(updatedAt);
  return Number.isFinite(timestamp) && timestamp <= now && now - timestamp < WORKER_LOCATION_STALE_MS;
}

function parseCustomerLocation(value: string | null): CustomerLocation | null {
  if (!value) return null;
  try {
    const parsed: unknown = JSON.parse(value);
    if (typeof parsed !== "object" || parsed === null) return null;
    const candidate = parsed as Partial<CustomerLocation>;
    if (
      !isValidCoordinates(candidate) ||
      typeof candidate.label !== "string" ||
      (candidate.source !== "gps" && candidate.source !== "manual")
    ) {
      return null;
    }
    return candidate as CustomerLocation;
  } catch {
    return null;
  }
}

function geolocationErrorMessage(code: number): string {
  if (code === 1) return "Location permission was denied. Enter coordinates manually instead.";
  if (code === 2) return "Your location is unavailable right now. Try again or enter coordinates manually.";
  if (code === 3) return "Location detection timed out. Try again or enter coordinates manually.";
  return "Could not read your location. Try again or enter coordinates manually.";
}

export function useCustomerLocation() {
  const [location, setLocation] = useState<CustomerLocation | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLocation(parseCustomerLocation(window.sessionStorage.getItem(CUSTOMER_LOCATION_STORAGE_KEY)));
    setIsReady(true);
  }, []);

  const saveLocation = useCallback((next: CustomerLocation) => {
    if (!isValidCoordinates(next)) {
      setError("Enter a valid latitude and longitude.");
      return;
    }
    try {
      window.sessionStorage.setItem(CUSTOMER_LOCATION_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // The selected location remains available in memory if session storage is disabled.
    }
    setLocation(next);
    setError(null);
  }, []);

  const refreshLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setError("This browser does not support GPS. Enter coordinates manually instead.");
      return;
    }
    setIsLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const latitude = coords.latitude;
        const longitude = coords.longitude;
        saveLocation({
          latitude,
          longitude,
          label: `GPS · ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`,
          source: "gps",
        });
        setIsLocating(false);
      },
      (gpsError) => {
        setError(geolocationErrorMessage(gpsError.code));
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 },
    );
  }, [saveLocation]);

  const setManualLocation = useCallback(
    (latitude: number, longitude: number) => {
      if (!isValidCoordinates({ latitude, longitude })) {
        setError("Enter a latitude from −90 to 90 and a longitude from −180 to 180.");
        return;
      }
      saveLocation({
        latitude,
        longitude,
        label: `Manual pin · ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`,
        source: "manual",
      });
    },
    [saveLocation],
  );

  return { location, isReady, isLocating, error, refreshLocation, setManualLocation };
}

export function useNearbyWorkers(
  location: CustomerLocation | null,
  category: string,
  radiusKm: SearchRadiusKm,
  enabled = true,
) {
  return useQuery({
    queryKey: ["nearby-workers", location?.latitude, location?.longitude, category, radiusKm],
    enabled: enabled && isValidCoordinates(location),
    staleTime: 20_000,
    refetchOnWindowFocus: true,
    queryFn: async (): Promise<NearbyWorker[]> => {
      if (!isValidCoordinates(location)) return [];
      const radiusMeters = radiusToMeters(radiusKm);
      if (!radiusMeters) throw new Error("Choose a search radius of 2, 5, 10, or 20 km.");
      const { data, error } = await supabase.rpc("search_nearby_workers", {
        customer_latitude: location.latitude,
        customer_longitude: location.longitude,
        service_category: category || null,
        radius_meters: radiusMeters,
      });
      if (error) throw error;
      return sortByDistance((data ?? []).map((worker) => ({
        ...worker,
        distance_meters: Number(worker.distance_meters),
      })));
    },
  });
}

type SavedWorkerLocation = {
  latitude: number;
  longitude: number;
  is_online: boolean;
  updated_at: string;
};

function workerGpsErrorMessage(code: number): string {
  if (code === 1) return "Location permission was denied; you are offline until it is enabled.";
  if (code === 2) return "Your location is unavailable. Check GPS and try again.";
  if (code === 3) return "Location detection timed out. Try going online again.";
  return "Could not read your location. Try going online again.";
}

export function useWorkerPresence(workerProfileId: string | undefined) {
  const queryClient = useQueryClient();
  const [tracking, setTracking] = useState(false);
  const [persistedOnline, setPersistedOnline] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [isStale, setIsStale] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const offlineRequested = useRef(false);
  const lastSaved = useRef<(Coordinates & { savedAt: number }) | null>(null);

  const savedQuery = useQuery({
    queryKey: ["worker-location", workerProfileId],
    enabled: Boolean(workerProfileId),
    staleTime: 15_000,
    refetchOnWindowFocus: true,
    queryFn: async (): Promise<SavedWorkerLocation | null> => {
      if (!workerProfileId) return null;
      const { data, error: queryError } = await supabase
        .from("worker_locations")
        .select("latitude, longitude, is_online, updated_at")
        .eq("worker_id", workerProfileId)
        .maybeSingle();
      if (queryError) throw queryError;
      return data;
    },
  });

  const markOfflineAt = useCallback(
    async (coordinates: Coordinates) => {
      if (!workerProfileId) return;
      const { error: updateError } = await supabase.rpc("update_worker_location", {
        worker_profile_id: workerProfileId,
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
        is_online: false,
      });
      if (updateError) setError(`Could not set your status offline: ${updateError.message}`);
      void queryClient.invalidateQueries({ queryKey: ["worker-location", workerProfileId] });
    },
    [queryClient, workerProfileId],
  );

  useEffect(() => {
    const saved = savedQuery.data;
    if (!saved) return;
    const fresh = isLocationFresh(saved.updated_at);
    setIsStale(saved.is_online && !fresh);
    if (!saved.is_online || !fresh) {
      setPersistedOnline(false);
      if (offlineRequested.current) offlineRequested.current = false;
      return;
    }
    setPersistedOnline(true);
    if (!offlineRequested.current) setTracking(true);
  }, [savedQuery.data]);

  const persistPosition = useCallback(
    async (coordinates: Coordinates) => {
      const now = Date.now();
      const previous = lastSaved.current;
      if (
        previous &&
        distanceInMeters(previous, coordinates) < WORKER_LOCATION_MIN_MOVE_METERS &&
        now - previous.savedAt < WORKER_LOCATION_MIN_UPDATE_MS
      ) {
        return;
      }
      lastSaved.current = { ...coordinates, savedAt: now };
      if (!workerProfileId) return;
      const { error: updateError } = await supabase.rpc("update_worker_location", {
        worker_profile_id: workerProfileId,
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
        is_online: true,
      });
      if (updateError) {
        lastSaved.current = null;
        setError(`Could not save your location: ${updateError.message}`);
        setIsStarting(false);
        setTracking(false);
        setPersistedOnline(false);
        offlineRequested.current = true;
        return;
      }
      setError(null);
      setPersistedOnline(true);
      setIsStarting(false);
      setIsStale(false);
      void queryClient.invalidateQueries({ queryKey: ["worker-location", workerProfileId] });
    },
    [queryClient, workerProfileId],
  );

  useEffect(() => {
    if (!tracking || !workerProfileId) return;
    if (!navigator.geolocation) {
      setError("This browser does not support GPS; location sharing is unavailable.");
      setTracking(false);
      setIsStarting(false);
      return;
    }
    let active = true;
    const watchId = navigator.geolocation.watchPosition(
      ({ coords }) => {
        if (active) void persistPosition({ latitude: coords.latitude, longitude: coords.longitude });
      },
      (gpsError) => {
        if (!active) return;
        setError(workerGpsErrorMessage(gpsError.code));
        setIsStarting(false);
        setTracking(false);
        setPersistedOnline(false);
        offlineRequested.current = true;
        const previous = lastSaved.current ?? savedQuery.data;
        if (previous) void markOfflineAt(previous);
      },
      { enableHighAccuracy: true, maximumAge: 5_000, timeout: 20_000 },
    );
    return () => {
      active = false;
      navigator.geolocation.clearWatch(watchId);
    };
  }, [markOfflineAt, persistPosition, savedQuery.data, tracking, workerProfileId]);

  const goOnline = useCallback(() => {
    if (!workerProfileId) {
      setError("Complete your professional profile before going online.");
      return;
    }
    offlineRequested.current = false;
    setError(null);
    setIsStarting(true);
    setTracking(true);
  }, [workerProfileId]);

  const goOffline = useCallback(async () => {
    offlineRequested.current = true;
    setTracking(false);
    setPersistedOnline(false);
    setIsStarting(false);
    setIsStale(false);
    const previous = lastSaved.current ?? savedQuery.data;
    if (previous) await markOfflineAt(previous);
  }, [markOfflineAt, savedQuery.data]);

  return {
    isOnline: tracking && persistedOnline,
    isStarting,
    isStale,
    error,
    savedLocation: savedQuery.data ?? null,
    isLoading: savedQuery.isLoading,
    goOnline,
    goOffline,
  };
}