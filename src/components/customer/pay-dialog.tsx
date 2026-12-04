import { useQueryClient } from "@tanstack/react-query";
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
import { payBooking, type CustomerBooking } from "@/lib/customer-data";
import { cn } from "@/lib/utils";

const METHODS = [
  { id: "card", label: "Card" },
  { id: "upi", label: "UPI" },
  { id: "netbanking", label: "Net banking" },
  { id: "cash", label: "Cash on completion" },
] as const;

/** Payment step for a completed booking. The gateway comes later — the record is real. */
export function PayDialog({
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
  const [method, setMethod] = useState<string>("card");
  const [busy, setBusy] = useState(false);

  async function pay() {
    setBusy(true);
    try {
      await payBooking({
        bookingId: booking.id,
        customerId,
        customerName,
        workerUserId: booking.worker_user_id,
        amount: booking.price,
        method,
      });
      toast.success("Payment successful");
      onOpenChange(false);
      await queryClient.invalidateQueries({ queryKey: ["customer-bookings"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Payment failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Complete payment</DialogTitle>
          <DialogDescription>
            {booking.service} with {booking.worker_name} · {booking.short_id}
          </DialogDescription>
        </DialogHeader>

        <div className="bg-muted/60 flex items-center justify-between rounded-2xl px-4 py-3">
          <span className="text-muted-foreground text-sm">Amount payable</span>
          <span className="text-lg font-bold">₹{booking.price.toLocaleString()}</span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {METHODS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMethod(m.id)}
              className={cn(
                "rounded-2xl border px-4 py-3 text-sm font-medium transition",
                method === m.id
                  ? "border-primary bg-primary-soft text-primary"
                  : "text-muted-foreground hover:bg-muted",
              )}
            >
              {m.label}
            </button>
          ))}
        </div>

        <p className="text-muted-foreground text-xs">
          A secure payment gateway will be connected soon. Your transaction is recorded against this
          booking so both dashboards stay in sync.
        </p>

        <DialogFooter>
          <Button className="w-full rounded-2xl" disabled={busy} onClick={() => void pay()}>
            Pay ₹{booking.price.toLocaleString()}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
