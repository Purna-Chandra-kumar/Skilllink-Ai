import { zodResolver } from "@hookform/resolvers/zod";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Loader2, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Set a new SkillLink AI password" },
      {
        name: "description",
        content: "Choose a new password to regain access to your SkillLink AI account.",
      },
      { property: "og:title", content: "SkillLink AI — Set new password" },
      {
        property: "og:description",
        content: "Complete your password reset and get back to booking trusted local pros.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ResetPassword,
});

const schema = z
  .object({
    password: z.string().min(6, "Password must be at least 6 characters").max(72),
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

function ResetPassword() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") setReady(true);
    });
    supabase.auth.getSession().then(({ data: s }) => {
      if (s.session) setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <div className="bg-card rounded-2xl border p-8 shadow-xl">
          <span className="bg-primary-soft text-primary mb-4 flex size-12 items-center justify-center rounded-full">
            <ShieldCheck className="size-6" />
          </span>
          <h1 className="text-2xl font-bold tracking-tight">Set a new password</h1>
          {!ready ? (
            <p className="text-muted-foreground mt-2 text-sm">
              Open this page from the reset link in your email.{" "}
              <Link to="/forgot-password" className="text-primary font-medium hover:underline">
                Request a new link
              </Link>
              .
            </p>
          ) : (
            <form
              className="mt-4 space-y-4"
              onSubmit={handleSubmit(async (values) => {
                const { error } = await supabase.auth.updateUser({ password: values.password });
                if (error) {
                  toast.error(error.message);
                  return;
                }
                toast.success("Password updated");
                navigate({ to: "/dashboard", replace: true });
              })}
            >
              <div className="space-y-1.5">
                <Label htmlFor="password">New password</Label>
                <Input id="password" type="password" {...register("password")} />
                {errors.password && (
                  <p className="text-destructive text-xs">{errors.password.message}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirm">Confirm password</Label>
                <Input id="confirm" type="password" {...register("confirmPassword")} />
                {errors.confirmPassword && (
                  <p className="text-destructive text-xs">{errors.confirmPassword.message}</p>
                )}
              </div>
              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting && <Loader2 className="size-4 animate-spin" />}
                Update password
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
