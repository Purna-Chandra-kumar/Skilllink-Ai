import { createFileRoute } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";

import { SectionHeader } from "@/components/dashboard/stat-card";
import { WorkerProfileForm } from "@/components/worker/worker-profile-form";
import { FloatingInput } from "@/components/ui/floating-input";
import { useMyWorkerProfile, useSession } from "@/lib/session";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Settings — SkillLink AI" },
      {
        name: "description",
        content:
          "Update your SkillLink AI profile photo, contact details, skills, pricing and working hours.",
      },
      { property: "og:title", content: "Settings — SkillLink AI" },
      {
        property: "og:description",
        content: "Manage your SkillLink AI account details and professional profile.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { data: session, isLoading } = useSession();
  const { data: wp, isLoading: wpLoading } = useMyWorkerProfile(
    session?.role === "worker" ? session.userId : undefined,
  );

  if (isLoading || !session || (session.role === "worker" && wpLoading)) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="text-muted-foreground size-5 animate-spin" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      <SectionHeader
        title="Settings"
        description={
          session.role === "worker"
            ? "Everything you save here is what customers see when they search."
            : "Manage your account details."
        }
      />
      {session.role === "worker" ? (
        <WorkerProfileForm
          userId={session.userId}
          profile={session.profile}
          workerProfile={wp ?? null}
          submitLabel="Save changes"
        />
      ) : (
        <div className="bg-card space-y-4 rounded-3xl border p-5">
          <FloatingInput label="Email" value={session.email ?? ""} readOnly />
          <FloatingInput label="Full name" value={session.profile?.full_name ?? ""} readOnly />
          <FloatingInput label="Phone" value={session.profile?.phone ?? ""} readOnly />
          <FloatingInput label="Location" value={session.profile?.location ?? ""} readOnly />
          <p className="text-muted-foreground text-xs">
            Customer profile editing is coming with the booking release.
          </p>
        </div>
      )}
    </div>
  );
}
