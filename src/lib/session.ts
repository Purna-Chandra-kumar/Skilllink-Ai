import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

export type AppRole = "customer" | "worker" | "admin";

export type SessionData = {
  userId: string;
  email: string | null;
  role: AppRole;
  profile: {
    id: string;
    full_name: string | null;
    email: string | null;
    phone: string | null;
    location: string | null;
    avatar_url: string | null;
    bio: string | null;
  } | null;
};

/**
 * Single source of truth for the signed-in user, their role and profile.
 * Every dashboard screen reads this one cached query — no duplicate calls.
 */
export function useSession() {
  return useQuery({
    queryKey: ["session"],
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    queryFn: async (): Promise<SessionData | null> => {
      const { data } = await supabase.auth.getUser();
      const user = data.user;
      if (!user) return null;

      const [rolesRes, profileRes] = await Promise.all([
        supabase.from("user_roles").select("role").eq("user_id", user.id),
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      ]);

      const roles = (rolesRes.data ?? []).map((r) => r.role as AppRole);
      const role: AppRole = roles.includes("admin")
        ? "admin"
        : roles.includes("worker")
          ? "worker"
          : "customer";

      return { userId: user.id, email: user.email ?? null, role, profile: profileRes.data };
    },
  });
}

export type WorkerProfileRow = {
  id: string;
  user_id: string;
  profession: string;
  headline: string;
  skills: string[];
  experience_years: number;
  hourly_rate: number;
  rating: number;
  reviews_count: number;
  jobs_completed: number;
  is_available: boolean;
  is_verified: boolean;
  service_area: string | null;
  working_hours: string | null;
};

/** The signed-in worker's own profile row (null when they have not created one). */
export function useMyWorkerProfile(userId?: string) {
  return useQuery({
    queryKey: ["my-worker-profile", userId],
    enabled: Boolean(userId),
    staleTime: 30_000,
    queryFn: async (): Promise<WorkerProfileRow | null> => {
      const { data, error } = await supabase
        .from("worker_profiles")
        .select("*")
        .eq("user_id", userId!)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return {
        ...data,
        skills: (data.skills as string[] | null) ?? [],
        hourly_rate: Number(data.hourly_rate ?? 0),
        rating: Number(data.rating ?? 0),
      } as WorkerProfileRow;
    },
  });
}

/** A worker profile counts as complete once the customer-facing essentials exist. */
export function isWorkerProfileComplete(
  wp: WorkerProfileRow | null | undefined,
  profile: SessionData["profile"],
) {
  if (!wp) return false;
  return Boolean(
    (wp.profession || "").trim() &&
    wp.skills.length > 0 &&
    (wp.service_area || profile?.location || "").trim() &&
    (profile?.full_name || "").trim(),
  );
}

export function workerProfileCompletion(
  wp: WorkerProfileRow | null | undefined,
  profile: SessionData["profile"],
) {
  const checks = [
    profile?.full_name,
    profile?.phone,
    profile?.avatar_url,
    profile?.bio,
    wp?.profession,
    wp?.skills?.length ? "y" : "",
    wp?.experience_years ? "y" : "",
    wp?.hourly_rate ? "y" : "",
    wp?.working_hours,
    wp?.service_area || profile?.location,
  ];
  const filled = checks.filter((v) => String(v ?? "").trim().length > 0).length;
  return Math.round((filled / checks.length) * 100);
}
