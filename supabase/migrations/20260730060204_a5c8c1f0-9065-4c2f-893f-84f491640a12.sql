-- Allow signed-in users to create notifications for the counterparty of a booking
DROP POLICY IF EXISTS notifications_own ON public.notifications;

CREATE POLICY notifications_select_own ON public.notifications
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY notifications_update_own ON public.notifications
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY notifications_delete_own ON public.notifications
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE POLICY notifications_insert_authenticated ON public.notifications
  FOR INSERT TO authenticated WITH CHECK (true);

-- Keep worker rating aggregates in sync with reviews
CREATE OR REPLACE FUNCTION public.sync_worker_rating()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target uuid := COALESCE(NEW.worker_id, OLD.worker_id);
BEGIN
  UPDATE public.worker_profiles w
  SET rating = COALESCE((SELECT ROUND(AVG(r.rating)::numeric, 2) FROM public.reviews r WHERE r.worker_id = target), 0),
      reviews_count = (SELECT COUNT(*) FROM public.reviews r WHERE r.worker_id = target),
      updated_at = now()
  WHERE w.id = target;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS reviews_sync_worker_rating ON public.reviews;
CREATE TRIGGER reviews_sync_worker_rating
AFTER INSERT OR UPDATE OR DELETE ON public.reviews
FOR EACH ROW EXECUTE FUNCTION public.sync_worker_rating();

-- Realtime
ALTER TABLE public.bookings REPLICA IDENTITY FULL;
ALTER TABLE public.notifications REPLICA IDENTITY FULL;
ALTER TABLE public.chat_messages REPLICA IDENTITY FULL;
