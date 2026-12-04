import { useQueryClient } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { submitReview, type CustomerBooking } from "@/lib/customer-data";
import { cn } from "@/lib/utils";

/** Rating form — only reachable once the booking is completed and paid. */
export function ReviewDialog({
  booking,
  customerId,
  customerName,
  open,
  onOpenChange,
}: {
  booking: CustomerBooking;
  customerId: string;
  customerName: string;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      await submitReview({
        bookingId: booking.id,
        workerId: booking.worker_id,
        workerUserId: booking.worker_user_id,
        customerId,
        customerName,
        rating,
        comment: comment.trim(),
      });
      toast.success("Thanks for your review!");
      onOpenChange(false);
      await queryClient.invalidateQueries({ queryKey: ["customer-bookings"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save review");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Rate {booking.worker_name}</DialogTitle>
          <DialogDescription>
            {booking.service} · {booking.short_id}
          </DialogDescription>
        </DialogHeader>

        <div className="flex justify-center gap-1.5">
          {[1, 2, 3, 4, 5].map((i) => (
            <button key={i} type="button" onClick={() => setRating(i)} aria-label={`${i} stars`}>
              <Star
                className={cn(
                  "size-8 transition",
                  i <= rating ? "fill-warning text-warning" : "text-muted-foreground/40",
                )}
              />
            </button>
          ))}
        </div>

        <Textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          maxLength={600}
          rows={4}
          placeholder="How was the service?"
          className="rounded-2xl"
        />

        <DialogFooter>
          <Button className="w-full rounded-2xl" disabled={busy} onClick={() => void save()}>
            Submit review
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
