import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { SectionHeader } from "@/components/dashboard/stat-card";
import { RequireRole } from "@/components/layout/require-role";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { FloatingInput } from "@/components/ui/floating-input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/lib/session";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({
    meta: [
      { title: "My Profile — SkillLink AI" },
      {
        name: "description",
        content: "Update your name, phone, location, photo and password on SkillLink AI.",
      },
      { property: "og:title", content: "My Profile — SkillLink AI" },
      { property: "og:description", content: "Manage your SkillLink AI customer account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <RequireRole role="customer">
      <CustomerProfilePage />
    </RequireRole>
  ),
});

function CustomerProfilePage() {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const [avatar, setAvatar] = useState("");
  const [bio, setBio] = useState("");
  const [saving, setSaving] = useState(false);

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (!session?.profile) return;
    setFullName(session.profile.full_name ?? "");
    setPhone(session.profile.phone ?? "");
    setLocation(session.profile.location ?? "");
    setAvatar(session.profile.avatar_url ?? "");
    setBio(session.profile.bio ?? "");
  }, [session?.profile]);

  if (!session) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="text-muted-foreground size-5 animate-spin" />
      </div>
    );
  }

  async function save() {
    if (!fullName.trim()) return toast.error("Enter your full name.");
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: fullName.trim(),
        phone: phone.trim() || null,
        location: location.trim() || null,
        avatar_url: avatar.trim() || null,
        bio: bio.trim() || null,
      })
      .eq("id", session!.userId);
    setSaving(false);
    if (error) return toast.error(error.message);
    await queryClient.invalidateQueries({ queryKey: ["session"] });
    toast.success("Profile saved.");
  }

  async function changePassword() {
    if (password.length < 8) return toast.error("Password must be at least 8 characters.");
    if (password !== confirm) return toast.error("Passwords do not match.");
    setSavingPassword(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSavingPassword(false);
    if (error) return toast.error(error.message);
    setPassword("");
    setConfirm("");
    toast.success("Password updated.");
  }

  const initials = (fullName || session.email || "U").slice(0, 2).toUpperCase();

  return (
    <div className="mx-auto w-full max-w-3xl">
      <SectionHeader title="My profile" description="Keep your contact details up to date." />

      <div className="bg-card space-y-5 rounded-3xl border p-6">
        <div className="flex items-center gap-4">
          <Avatar className="size-16">
            <AvatarImage src={avatar || undefined} alt="" />
            <AvatarFallback className="bg-primary-soft text-primary font-semibold">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1">
            <FloatingInput
              label="Profile picture URL"
              value={avatar}
              onChange={(e) => setAvatar(e.target.value)}
            />
          </div>
        </div>

        <FloatingInput label="Email" value={session.email ?? ""} readOnly />
        <FloatingInput
          label="Full name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <FloatingInput label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <FloatingInput
            label="Location"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
        </div>
        <Textarea
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="A short note about yourself (optional)"
          className="min-h-24 rounded-2xl"
        />

        <Button className="rounded-full" onClick={save} disabled={saving}>
          {saving && <Loader2 className="size-4 animate-spin" />}
          Save changes
        </Button>
      </div>

      <div className="bg-card mt-5 space-y-4 rounded-3xl border p-6">
        <h2 className="text-sm font-semibold">Change password</h2>
        <FloatingInput
          label="New password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <FloatingInput
          label="Confirm new password"
          type="password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
        <Button
          variant="outline"
          className="rounded-full"
          onClick={changePassword}
          disabled={savingPassword}
        >
          {savingPassword && <Loader2 className="size-4 animate-spin" />}
          Update password
        </Button>
      </div>
    </div>
  );
}
