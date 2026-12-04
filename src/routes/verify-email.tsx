import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { CheckCircle2, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

import { Wordmark } from "@/components/brand/wordmark";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/verify-email")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Email verified — SkillLink AI" },
      {
        name: "description",
        content:
          "Your SkillLink AI email address has been verified. Sign in to continue to your dashboard.",
      },
      { property: "og:title", content: "Email verified — SkillLink AI" },
      {
        property: "og:description",
        content: "Confirm your SkillLink AI account and sign in to book or offer local services.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: VerifyEmailPage,
});

/**
 * Landing page for the verification link in the confirmation email.
 * Supabase consumes the token in the URL, we clear that temporary session and
 * send the user to the sign-in page with a success message.
 */
function VerifyEmailPage() {
  const navigate = useNavigate();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const hash = typeof window !== "undefined" ? window.location.hash : "";
    const hasError = hash.includes("error");

    const finish = async (ok: boolean) => {
      if (!active) return;
      if (!ok) {
        setFailed(true);
        return;
      }
      await supabase.auth.signOut();
      navigate({ to: "/auth", search: { verified: true }, replace: true });
    };

    if (hasError) {
      void finish(false);
      return;
    }

    // Give the Supabase client a moment to exchange the token in the URL.
    const timer = setTimeout(async () => {
      const { data } = await supabase.auth.getSession();
      void finish(Boolean(data.session) || !hash);
    }, 700);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [navigate]);

  return (
    <div className="bg-background flex min-h-screen flex-col">
      <header className="flex h-18 items-center px-5 sm:px-8">
        <Wordmark />
      </header>
      <main className="flex flex-1 items-center justify-center px-5 pb-20">
        <div className="bg-card w-full max-w-md rounded-3xl border p-8 text-center">
          {failed ? (
            <>
              <h1 className="text-xl font-bold">Verification link expired</h1>
              <p className="text-muted-foreground mt-2 text-sm">
                Please create your account again or request a new link from the sign-in page.
              </p>
            </>
          ) : (
            <>
              <span className="bg-primary-soft text-primary mx-auto flex size-12 items-center justify-center rounded-full">
                <CheckCircle2 className="size-6" />
              </span>
              <h1 className="mt-4 text-xl font-bold">Verifying your email…</h1>
              <p className="text-muted-foreground mt-2 flex items-center justify-center gap-2 text-sm">
                <Loader2 className="size-4 animate-spin" /> Taking you to sign in
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
