REVOKE INSERT (worker_id, latitude, longitude, is_online, is_available) ON public.worker_locations FROM authenticated;
REVOKE UPDATE (latitude, longitude, is_online, is_available) ON public.worker_locations FROM authenticated;

CREATE OR REPLACE FUNCTION public.update_worker_location(
  worker_profile_id UUID,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  is_online BOOLEAN
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
  worker_available BOOLEAN;
BEGIN
  IF NOT public.has_role((SELECT auth.uid()), 'worker'::public.app_role) THEN
    RAISE EXCEPTION 'Worker access is required' USING ERRCODE = '42501';
  END IF;
  IF latitude IS NULL OR latitude < -90 OR latitude > 90
    OR longitude IS NULL OR longitude < -180 OR longitude > 180
    OR is_online IS NULL THEN
    RAISE EXCEPTION 'Invalid worker location update' USING ERRCODE = '22023';
  END IF;

  SELECT wp.is_available
  INTO worker_available
  FROM public.worker_profiles AS wp
  WHERE wp.id = worker_profile_id AND wp.user_id = (SELECT auth.uid());

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Worker profile not found' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.worker_locations (worker_id, latitude, longitude, is_online, is_available)
  VALUES (worker_profile_id, latitude, longitude, is_online, worker_available)
  ON CONFLICT (worker_id) DO UPDATE
    SET latitude = EXCLUDED.latitude,
        longitude = EXCLUDED.longitude,
        is_online = EXCLUDED.is_online,
        is_available = EXCLUDED.is_available;
END;
$$;
REVOKE ALL ON FUNCTION public.update_worker_location(UUID, DOUBLE PRECISION, DOUBLE PRECISION, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_worker_location(UUID, DOUBLE PRECISION, DOUBLE PRECISION, BOOLEAN) TO authenticated, service_role;
