import { zodResolver } from "@hookform/resolvers/zod";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Loader2, MailCheck } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { title: "Reset your SkillLink AI password" },
      {
        name: "description",
        content:
          "Forgot your password? Enter your email and we'll send a secure reset link for your SkillLink AI account.",
      },
      { property: "og:title", content: "SkillLink AI — Forgot password" },
      {
        property: "og:description",
        content: "Request a secure password reset link for your SkillLink AI account.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ForgotPassword,
});

const schema = z.object({ email: z.string().trim().email("Enter a valid email").max(255) });

function ForgotPassword() {
  const [sent, setSent] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <div className="bg-card rounded-2xl border p-8 shadow-xl">
          {sent ? (
            <div className="space-y-4 text-center">
              <span className="bg-secondary-soft text-secondary-foreground mx-auto flex size-12 items-center justify-center rounded-full">
                <MailCheck className="size-6" />
              </span>
              <h1 className="text-xl font-bold">Check your inbox</h1>
              <p className="text-muted-foreground text-sm">
                If an account exists for that email, we've sent a password reset link.
              </p>
              <Button variant="outline" className="w-full" asChild>
                <Link to="/auth">Back to sign in</Link>
              </Button>
            </div>
          ) : (
            <form
              className="space-y-4"
              onSubmit={handleSubmit(async (values) => {
                const { error } = await supabase.auth.resetPasswordForEmail(values.email, {
                  redirectTo: `${window.location.origin}/reset-password`,
                });
                if (error) {
                  toast.error(error.message);
                  return;
                }
                setSent(true);
              })}
            >
              <h1 className="text-2xl font-bold tracking-tight">Forgot password</h1>
              <p className="text-muted-foreground text-sm">
                Enter the email linked to your account and we'll send a reset link.
              </p>
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  {...register("email")}
                />
                {errors.email && <p className="text-destructive text-xs">{errors.email.message}</p>}
              </div>
              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting && <Loader2 className="size-4 animate-spin" />}
                Send reset link
              </Button>
              <Button variant="ghost" className="w-full" asChild>
                <Link to="/auth">
                  <ArrowLeft className="size-4" /> Back to sign in
                </Link>
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
