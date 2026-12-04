import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

export type PublicWorker = {
  id: string;
  user_id: string;
  full_name: string;
  avatar_url: string | null;
  phone: string | null;
  profession: string;
  skills: string[];
  experience_years: number;
  hourly_rate: number;
  rating: number;
  reviews_count: number;
  jobs_completed: number;
  is_available: boolean;
  is_verified: boolean;
  location: string | null;
  working_hours: string | null;
  created_at: string;
};

/** Every worker profile saved by a worker, joined with their public profile. */
export function useWorkers() {
  return useQuery({
    queryKey: ["workers"],
    staleTime: 15_000,
    refetchOnWindowFocus: true,
    queryFn: async (): Promise<PublicWorker[]> => {
      const { data, error } = await supabase
        .from("worker_profiles")
        .select(
          "id, user_id, profession, headline, skills, experience_years, hourly_rate, rating, reviews_count, jobs_completed, is_available, is_verified, service_area, working_hours, created_at",
        )
        .order("rating", { ascending: false });
      if (error) throw error;

      const ids = data.map((w) => w.user_id);
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_url, location, phone")
        .in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);

      const byId = new Map((profiles ?? []).map((p) => [p.id, p]));

      return data.map((w) => {
        const p = byId.get(w.user_id);
        return {
          id: w.id,
          user_id: w.user_id,
          full_name: p?.full_name?.trim() || "SkillLink Professional",
          avatar_url: p?.avatar_url ?? null,
          phone: p?.phone ?? null,
          profession: (w.profession || w.headline || "Service Professional").trim(),
          skills: (w.skills as string[] | null) ?? [],
          experience_years: w.experience_years ?? 0,
          hourly_rate: Number(w.hourly_rate ?? 0),
          rating: Number(w.rating ?? 0),
          reviews_count: w.reviews_count ?? 0,
          jobs_completed: w.jobs_completed ?? 0,
          is_available: Boolean(w.is_available),
          is_verified: Boolean(w.is_verified),
          location: p?.location ?? w.service_area ?? null,
          working_hours: w.working_hours ?? null,
          created_at: w.created_at,
        };
      });
    },
  });
}

export function filterWorkers(workers: PublicWorker[], query: string, location: string) {
  const q = query.trim().toLowerCase();
  const l = location.trim().toLowerCase();
  return workers.filter((w) => {
    const haystack = [w.profession, w.full_name, ...w.skills].join(" ").toLowerCase();
    const matchesQuery = !q || haystack.includes(q);
    const matchesLocation = !l || (w.location ?? "").toLowerCase().includes(l);
    return matchesQuery && matchesLocation;
  });
}
