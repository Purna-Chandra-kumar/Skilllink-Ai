import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Loader2 } from "lucide-react";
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
import { FloatingInput } from "@/components/ui/floating-input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createBooking } from "@/lib/customer-data";
import type { SessionData } from "@/lib/session";
import type { PublicWorker } from "@/lib/workers";
import { cn } from "@/lib/utils";

const URGENCIES = ["normal", "urgent", "emergency"] as const;

export function BookWorkerDialog({
  worker,
  session,
  open,
  onOpenChange,
}: {
  worker: PublicWorker;
  session: SessionData | null | undefined;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const today = new Date().toISOString().slice(0, 10);

  const [service, setService] = useState(worker.profession);
  const [date, setDate] = useState(today);
  const [time, setTime] = useState("10:00");
  const [address, setAddress] = useState(session?.profile?.location ?? "");
  const [notes, setNotes] = useState("");
  const [hours, setHours] = useState(1);
  const [urgency, setUrgency] = useState<(typeof URGENCIES)[number]>("normal");
  const [saving, setSaving] = useState(false);

  const price = Math.max(0, Math.round((worker.hourly_rate || 0) * hours));

  async function submit() {
    if (!session) return;
    if (!service.trim()) return toast.error("Describe the service you need.");
    if (!date) return toast.error("Pick a booking date.");
    setSaving(true);
    try {
      await createBooking({
        customerId: session.userId,
        customerName: session.profile?.full_name?.trim() || "A customer",
        workerProfileId: worker.id,
        workerUserId: worker.user_id,
        service: service.trim(),
        date,
        time,
        address: address.trim(),
        notes: notes.trim(),
        price,
        urgency,
      });
      await queryClient.invalidateQueries({ queryKey: ["customer-bookings"] });
      await queryClient.invalidateQueries({ queryKey: ["chat-partners"] });
      toast.success(`Booking sent to ${worker.full_name}.`);
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not create the booking.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-3xl sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Book {worker.full_name}</DialogTitle>
          <DialogDescription>
            {worker.profession}
            {worker.hourly_rate > 0 && ` · ₹${worker.hourly_rate}/hr`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <FloatingInput
            label="Service needed"
            value={service}
            onChange={(e) => setService(e.target.value)}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <FloatingInput
              label="Date"
              type="date"
              min={today}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
            <FloatingInput
              label="Time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </div>
          <FloatingInput
            label="Service address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
          <FloatingInput
            label="Estimated hours"
            type="number"
            min={1}
            value={hours}
            onChange={(e) => setHours(Math.max(1, Number(e.target.value) || 1))}
          />

          <div>
            <Label className="text-muted-foreground text-xs">Urgency</Label>
            <div className="mt-2 flex gap-2">
              {URGENCIES.map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUrgency(u)}
                  className={cn(
                    "rounded-full border px-3.5 py-1.5 text-xs font-semibold capitalize transition",
                    urgency === u
                      ? "bg-primary text-primary-foreground border-primary"
                      : "text-muted-foreground hover:bg-muted",
                  )}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Booking notes (optional)"
            className="min-h-24 rounded-2xl"
          />

          <div className="bg-muted flex items-center justify-between rounded-2xl px-4 py-3 text-sm">
            <span className="text-muted-foreground">Estimated total</span>
            <span className="font-bold">₹{price.toLocaleString("en-IN")}</span>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" className="rounded-full" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button className="rounded-full" onClick={submit} disabled={saving}>
            {saving && <Loader2 className="size-4 animate-spin" />}
            Confirm booking
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
