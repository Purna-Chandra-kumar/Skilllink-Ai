import { useMutation, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { FloatingInput } from "@/components/ui/floating-input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import type { SessionData, WorkerProfileRow } from "@/lib/session";

/**
 * Single editor used both for first-time worker onboarding and for Settings.
 * Writes to `profiles` + `worker_profiles` so the customer search updates live.
 */
export function WorkerProfileForm({
  userId,
  profile,
  workerProfile,
  submitLabel = "Save profile",
  onSaved,
}: {
  userId: string;
  profile: SessionData["profile"];
  workerProfile: WorkerProfileRow | null;
  submitLabel?: string;
  onSaved?: () => void;
}) {
  const qc = useQueryClient();
  const wp = workerProfile;

  const [state, setState] = useState({
    full_name: profile?.full_name ?? "",
    phone: profile?.phone ?? "",
    location: profile?.location ?? wp?.service_area ?? "",
    avatar_url: profile?.avatar_url ?? "",
    profession: wp?.profession || wp?.headline || "",
    skills: (wp?.skills ?? []).join(", "),
    experience_years: wp?.experience_years ? String(wp.experience_years) : "",
    hourly_rate: wp?.hourly_rate ? String(wp.hourly_rate) : "",
    working_hours: wp?.working_hours ?? "",
    bio: profile?.bio ?? "",
    is_available: wp?.is_available ?? true,
  });

  const set = (patch: Partial<typeof state>) => setState((s) => ({ ...s, ...patch }));

  const completionChecks = [
    state.full_name,
    state.phone,
    state.location,
    state.avatar_url,
    state.profession,
    state.skills,
    state.experience_years,
    state.hourly_rate,
    state.working_hours,
    state.bio,
  ];
  const completion = Math.round(
    (completionChecks.filter((v) => String(v).trim().length > 0).length / completionChecks.length) *
      100,
  );

  const save = useMutation({
    mutationFn: async () => {
      if (!state.full_name.trim()) throw new Error("Please add your full name.");
      if (!state.profession.trim()) throw new Error("Please add your profession.");
      if (!state.skills.trim()) throw new Error("Please add at least one skill.");
      if (!state.location.trim()) throw new Error("Please add your service area.");

      const skills = state.skills
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 20);

      const { error: pErr } = await supabase
        .from("profiles")
        .update({
          full_name: state.full_name.trim(),
          phone: state.phone.trim() || null,
          location: state.location.trim() || null,
          avatar_url: state.avatar_url || null,
          bio: state.bio.trim() || null,
        })
        .eq("id", userId);
      if (pErr) throw pErr;

      const payload = {
        user_id: userId,
        profession: state.profession.trim(),
        headline: state.profession.trim(),
        skills,
        experience_years: Number(state.experience_years) || 0,
        hourly_rate: Number(state.hourly_rate) || 0,
        working_hours: state.working_hours.trim() || null,
        service_area: state.location.trim() || null,
        is_available: state.is_available,
      };

      const { error: wErr } = wp
        ? await supabase.from("worker_profiles").update(payload).eq("id", wp.id)
        : await supabase.from("worker_profiles").insert(payload);
      if (wErr) throw wErr;
    },
    onSuccess: () => {
      toast.success("Profile saved — customers see it instantly.");
      qc.invalidateQueries({ queryKey: ["my-worker-profile", userId] });
      qc.invalidateQueries({ queryKey: ["session"] });
      qc.invalidateQueries({ queryKey: ["workers"] });
      onSaved?.();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <div className="bg-card rounded-3xl border p-5">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium">Profile completion</span>
          <span className="text-muted-foreground">{completion}%</span>
        </div>
        <div className="bg-muted mt-3 h-2 overflow-hidden rounded-full">
          <motion.div
            className="bg-primary h-full rounded-full"
            initial={{ width: 0 }}
            animate={{ width: `${completion}%` }}
            transition={{ duration: 0.5 }}
          />
        </div>
      </div>

      <div className="bg-card flex items-center gap-4 rounded-3xl border p-5">
        <div className="bg-primary-soft text-primary flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl text-xs">
          {state.avatar_url ? (
            <img src={state.avatar_url} alt="" className="size-full object-cover" />
          ) : (
            "Photo"
          )}
        </div>
        <div className="min-w-0 flex-1">
          <Label htmlFor="avatar" className="text-sm">
            Profile photo
          </Label>
          <input
            id="avatar"
            type="file"
            accept="image/*"
            className="text-muted-foreground mt-1.5 block w-full text-xs"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              if (file.size > 400 * 1024) {
                toast.error("Image must be smaller than 400KB");
                return;
              }
              const reader = new FileReader();
              reader.onload = () => set({ avatar_url: String(reader.result) });
              reader.readAsDataURL(file);
            }}
          />
        </div>
      </div>

      <FloatingInput
        label="Full name"
        value={state.full_name}
        onChange={(e) => set({ full_name: e.target.value })}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <FloatingInput
          label="Phone"
          value={state.phone}
          onChange={(e) => set({ phone: e.target.value })}
        />
        <FloatingInput
          label="Location / service area"
          value={state.location}
          onChange={(e) => set({ location: e.target.value })}
        />
      </div>
      <FloatingInput
        label="Profession (e.g. Electrician)"
        value={state.profession}
        onChange={(e) => set({ profession: e.target.value })}
      />
      <FloatingInput
        label="Skills (comma separated)"
        value={state.skills}
        onChange={(e) => set({ skills: e.target.value })}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <FloatingInput
          label="Years of experience"
          type="number"
          min={0}
          max={70}
          value={state.experience_years}
          onChange={(e) => set({ experience_years: e.target.value })}
        />
        <FloatingInput
          label="Hourly rate (₹)"
          type="number"
          min={0}
          value={state.hourly_rate}
          onChange={(e) => set({ hourly_rate: e.target.value })}
        />
      </div>
      <FloatingInput
        label="Working hours (e.g. Mon–Sat, 9am–7pm)"
        value={state.working_hours}
        onChange={(e) => set({ working_hours: e.target.value })}
      />

      <div className="space-y-1.5">
        <Label htmlFor="bio">About your work</Label>
        <Textarea
          id="bio"
          rows={4}
          className="rounded-2xl"
          value={state.bio}
          onChange={(e) => set({ bio: e.target.value })}
        />
      </div>

      <div className="bg-card flex items-center justify-between rounded-3xl border p-5">
        <div>
          <p className="text-sm font-medium">Available for new jobs</p>
          <p className="text-muted-foreground text-xs">
            Turn off when you are fully booked — customers see this instantly.
          </p>
        </div>
        <Switch checked={state.is_available} onCheckedChange={(v) => set({ is_available: v })} />
      </div>

      <Button type="submit" size="lg" className="w-full rounded-2xl" disabled={save.isPending}>
        {save.isPending && <Loader2 className="size-4 animate-spin" />}
        {submitLabel}
      </Button>
    </form>
  );
}
