import { zodResolver } from "@hookform/resolvers/zod";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Eye, EyeOff, Loader2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Wordmark } from "@/components/brand/wordmark";
import { Button } from "@/components/ui/button";
import { FloatingInput } from "@/components/ui/floating-input";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

type Role = "customer" | "worker";
type Mode = "login" | "register";

export const Route = createFileRoute("/auth")({
  validateSearch: z.object({
    mode: z.enum(["login", "register"]).optional().catch("login"),
    tab: z.enum(["customer", "worker"]).optional().catch("customer"),
    verified: z.boolean().optional().catch(undefined),
  }),

  head: () => ({
    meta: [
      { title: "Sign in or create your SkillLink AI account" },
      {
        name: "description",
        content:
          "Log in or register as a customer or skilled professional to book and manage hyperlocal services on SkillLink AI.",
      },
      { property: "og:title", content: "SkillLink AI — Sign in" },
      {
        property: "og:description",
        content: "Access your SkillLink AI customer or professional dashboard.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

/* ---------------- password policy ---------------- */

const RULES = [
  { id: "len", label: "At least 8 characters", test: (v: string) => v.length >= 8 },
  { id: "upper", label: "One uppercase letter", test: (v: string) => /[A-Z]/.test(v) },
  { id: "lower", label: "One lowercase letter", test: (v: string) => /[a-z]/.test(v) },
  { id: "num", label: "One number", test: (v: string) => /[0-9]/.test(v) },
  {
    id: "special",
    label: "One special character",
    test: (v: string) => /[^A-Za-z0-9]/.test(v),
  },
] as const;

const strongPassword = z
  .string()
  .max(72, "Password is too long")
  .refine((v) => RULES.every((r) => r.test(v)), {
    message:
      "Password must contain: at least 8 characters, one uppercase letter, one lowercase letter, one number, one special character",
  });

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email").max(255),
  password: z.string().min(1, "Enter your password").max(72),
});

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Enter your full name").max(100),
    email: z.string().trim().email("Enter a valid email").max(255),
    phone: z.string().trim().min(6, "Enter a valid phone number").max(20),
    location: z.string().trim().min(2, "Enter your location").max(120),
    password: strongPassword,
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

/* ---------------- page ---------------- */

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>(search.mode ?? "login");
  const [role, setRole] = useState<Role>(
    search.tab ??
      ((typeof window !== "undefined" && (localStorage.getItem("skilllink:role") as Role)) ||
        "customer"),
  );
  const [checking, setChecking] = useState(true);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);

  useEffect(() => {
    if (search.verified) {
      toast.success("Email verified successfully — please sign in.");
    }
  }, [search.verified]);

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!active) return;
      if (data.user) navigate({ to: "/dashboard", replace: true });
      else setChecking(false);
    });
    return () => {
      active = false;
    };
  }, [navigate]);

  if (checking) {
    return (
      <div className="bg-background flex min-h-screen items-center justify-center">
        <Loader2 className="text-muted-foreground size-5 animate-spin" />
      </div>
    );
  }

  return (
    <div className="bg-background flex min-h-screen flex-col">
      <header className="flex h-18 items-center px-5 sm:px-8">
        <Wordmark />
      </header>

      <main className="flex flex-1 items-start justify-center px-5 pt-4 pb-16 sm:px-8">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="w-full max-w-md"
        >
          <h1 className="text-foreground text-center text-3xl font-bold tracking-tight">
            {mode === "login" ? "Welcome back" : "Create your account"}
          </h1>
          <p className="text-muted-foreground mt-2 text-center text-sm">
            {mode === "login"
              ? "Sign in to continue to SkillLink AI"
              : "Join as a customer or a skilled professional"}
          </p>

          {/* role switch */}
          <div className="bg-muted mt-8 grid grid-cols-2 gap-1 rounded-full p-1">
            {(["customer", "worker"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRole(r)}
                className={cn(
                  "rounded-full py-2.5 text-sm font-medium transition-all",
                  role === r
                    ? "bg-primary text-primary-foreground shadow-soft"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {r === "customer" ? "Customer" : "Worker"}
              </button>
            ))}
          </div>

          {pendingEmail && mode === "login" && (
            <div className="border-primary/25 bg-primary-soft text-primary mt-6 rounded-2xl border p-4 text-sm">
              <p className="font-semibold">Verification email sent</p>
              <p className="text-primary/80 mt-1">
                We sent a verification link to <span className="font-medium">{pendingEmail}</span>.
                Open it to verify your email, then sign in below.
              </p>
            </div>
          )}

          <AnimatePresence mode="wait">
            <motion.div
              key={`${mode}-${role}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="mt-7"
            >
              {mode === "login" ? (
                <LoginForm role={role} />
              ) : (
                <RegisterForm
                  role={role}
                  onDone={(email) => {
                    setPendingEmail(email);
                    setMode("login");
                  }}
                />
              )}
            </motion.div>
          </AnimatePresence>

          <p className="text-muted-foreground mt-7 text-center text-sm">
            {mode === "login" ? "Don't have an account?" : "Already have an account?"}{" "}
            <button
              type="button"
              className="text-primary font-semibold hover:underline"
              onClick={() => setMode(mode === "login" ? "register" : "login")}
            >
              {mode === "login" ? "Create one" : "Sign in"}
            </button>
          </p>
        </motion.div>
      </main>
    </div>
  );
}

/* ---------------- login ---------------- */

function LoginForm({ role }: { role: Role }) {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  return (
    <form
      className="space-y-4"
      onSubmit={handleSubmit(async (values) => {
        const email = values.email.trim().toLowerCase();
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password: values.password,
        });

        if (error) {
          const message = error.message.toLowerCase();
          if (message.includes("not confirmed")) {
            toast.error("Please verify your email before signing in.");
            return;
          }
          // Distinguish "no such account" from a wrong password using the
          // public profiles directory (profiles are publicly readable).
          const { data: existing } = await supabase
            .from("profiles")
            .select("id")
            .eq("email", email)
            .maybeSingle();
          toast.error(
            existing ? "Incorrect password." : "Email not found. Create an account first.",
          );
          return;
        }

        if (data.user && !data.user.email_confirmed_at) {
          await supabase.auth.signOut();
          toast.error("Please verify your email before signing in.");
          return;
        }

        // Strict role gate: a worker can never sign in from the customer tab
        // and a customer can never sign in from the worker tab.
        const { data: roles } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", data.user!.id);
        const list = (roles ?? []).map((r) => r.role as string);
        const accountRole: Role = list.includes("worker") ? "worker" : "customer";

        if (accountRole !== role) {
          await supabase.auth.signOut();
          toast.error(
            accountRole === "worker"
              ? "This account is registered as a Worker. Please use the worker login page."
              : "This account is registered as a customer. Please use the customer login page.",
          );
          return;
        }

        toast.success(accountRole === "worker" ? "Welcome back, professional!" : "Signed in");
        await navigate({ to: "/dashboard", replace: true });
      })}
    >
      <FloatingInput
        label="Email"
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        {...register("email")}
      />

      <FloatingInput
        label="Password"
        type={showPassword ? "text" : "password"}
        autoComplete="current-password"
        error={errors.password?.message}
        endAdornment={
          <button
            type="button"
            aria-label={showPassword ? "Hide password" : "Show password"}
            onClick={() => setShowPassword((s) => !s)}
            className="text-muted-foreground hover:text-foreground"
          >
            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        }
        {...register("password")}
      />

      <div className="flex justify-end">
        <Link to="/forgot-password" className="text-primary text-sm font-medium hover:underline">
          Forgot password?
        </Link>
      </div>

      <Button type="submit" size="lg" className="w-full rounded-2xl" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="size-4 animate-spin" />}
        Sign in
      </Button>
    </form>
  );
}

/* ---------------- register ---------------- */

function RegisterForm({ role, onDone }: { role: Role; onDone: (email: string) => void }) {
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    mode: "onChange",
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      location: "",
      password: "",
      confirmPassword: "",
    },
  });

  const password = watch("password") ?? "";

  return (
    <form
      className="space-y-4"
      onSubmit={handleSubmit(async (values) => {
        const email = values.email.trim().toLowerCase();
        const { error } = await supabase.auth.signUp({
          email,
          password: values.password,
          options: {
            emailRedirectTo: `${window.location.origin}/verify-email`,
            data: {
              full_name: values.fullName,
              phone: values.phone,
              location: values.location,
              role,
            },
          },
        });

        if (error) {
          const message = error.message.toLowerCase();
          if (message.includes("already registered") || message.includes("already been")) {
            toast.error("This email is already registered — sign in instead.");
          } else {
            toast.error(error.message);
          }
          return;
        }

        if (typeof window !== "undefined") localStorage.setItem("skilllink:role", role);
        toast.success(`Verification email sent to ${email}. Verify it, then sign in as a ${role}.`);
        onDone(email);
      })}
    >
      <FloatingInput
        label="Full name"
        autoComplete="name"
        error={errors.fullName?.message}
        {...register("fullName")}
      />
      <FloatingInput
        label="Email"
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        {...register("email")}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <FloatingInput
          label="Phone"
          autoComplete="tel"
          error={errors.phone?.message}
          {...register("phone")}
        />
        <FloatingInput
          label="Location"
          error={errors.location?.message}
          {...register("location")}
        />
      </div>

      <FloatingInput
        label="Password"
        type={showPassword ? "text" : "password"}
        autoComplete="new-password"
        endAdornment={
          <button
            type="button"
            aria-label={showPassword ? "Hide password" : "Show password"}
            onClick={() => setShowPassword((s) => !s)}
            className="text-muted-foreground hover:text-foreground"
          >
            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        }
        {...register("password")}
      />

      <PasswordChecklist value={password} />

      <FloatingInput
        label="Confirm password"
        type="password"
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        {...register("confirmPassword")}
      />

      <p className="text-muted-foreground text-xs">
        Registering as{" "}
        <span className="text-foreground font-semibold">
          {role === "worker" ? "a skilled professional" : "a customer"}
        </span>
        .
      </p>

      <Button
        type="submit"
        size="lg"
        className="w-full rounded-2xl"
        disabled={isSubmitting || !RULES.every((r) => r.test(password))}
      >
        {isSubmitting && <Loader2 className="size-4 animate-spin" />}
        Create account
      </Button>
    </form>
  );
}

function PasswordChecklist({ value }: { value: string }) {
  return (
    <ul className="grid gap-1.5 pl-1 sm:grid-cols-2">
      {RULES.map((r) => {
        const ok = r.test(value);
        return (
          <li
            key={r.id}
            className={cn(
              "flex items-center gap-1.5 text-xs transition-colors",
              ok ? "text-primary" : "text-muted-foreground",
            )}
          >
            {ok ? <Check className="size-3.5" /> : <X className="size-3.5 opacity-50" />}
            {r.label}
          </li>
        );
      })}
    </ul>
  );
}
