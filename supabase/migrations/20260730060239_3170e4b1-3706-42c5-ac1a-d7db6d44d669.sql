DROP POLICY IF EXISTS notifications_insert_authenticated ON public.notifications;

CREATE POLICY notifications_insert_related ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1
      FROM public.bookings b
      JOIN public.worker_profiles w ON w.id = b.worker_id
      WHERE (b.customer_id = auth.uid() AND w.user_id = notifications.user_id)
         OR (w.user_id = auth.uid() AND b.customer_id = notifications.user_id)
    )
  );

REVOKE ALL ON FUNCTION public.sync_worker_rating() FROM PUBLIC, anon, authenticated;
