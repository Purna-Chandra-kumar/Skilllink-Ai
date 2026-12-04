import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { MapPin, Search } from "lucide-react";
import { useState } from "react";

import { SiteNav } from "@/components/layout/site-nav";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SkillLink AI — Find Trusted Skilled Workers Near You" },
      {
        name: "description",
        content:
          "Search verified plumbers, electricians, carpenters, painters and cleaners near you. Real ratings, direct contact and instant booking on SkillLink AI.",
      },
      { property: "og:title", content: "SkillLink AI — Find Trusted Skilled Workers Near You" },
      {
        property: "og:description",
        content: "Search verified local professionals by skill and location, and book instantly.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

function Landing() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [loc, setLoc] = useState("");

  function findWorkers() {
    navigate({ to: "/auth", search: { mode: "login" as const } });
  }

  return (
    <div className="bg-background flex min-h-screen flex-col">
      <SiteNav />

      <main className="flex flex-1 items-center">
        <section className="mx-auto w-full max-w-3xl px-5 py-20 text-center sm:px-8 sm:py-28">
          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-foreground text-4xl leading-[1.08] font-bold tracking-tight text-balance sm:text-6xl"
          >
            Find Trusted Skilled Workers Near You
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="text-muted-foreground mx-auto mt-6 max-w-xl text-base leading-relaxed text-pretty sm:text-lg"
          >
            Verified electricians, plumbers, carpenters and cleaners in your neighbourhood — with
            real ratings, transparent pricing and direct contact.
          </motion.p>

          <motion.form
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.16 }}
            onSubmit={(e) => {
              e.preventDefault();
              findWorkers();
            }}
            className="bg-card shadow-soft mx-auto mt-12 flex w-full max-w-2xl flex-col gap-2 rounded-3xl border p-2 sm:flex-row sm:items-center sm:rounded-full"
          >
            <div className="flex flex-1 items-center gap-3 px-4 py-3">
              <Search className="text-muted-foreground size-4.5 shrink-0" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                aria-label="What service do you need"
                className="text-foreground placeholder:text-muted-foreground w-full bg-transparent text-sm outline-none"
                placeholder="What service do you need?"
              />
            </div>

            <span className="bg-border hidden h-8 w-px sm:block" />

            <div className="flex flex-1 items-center gap-3 px-4 py-3 sm:max-w-56">
              <MapPin className="text-muted-foreground size-4.5 shrink-0" />
              <input
                value={loc}
                onChange={(e) => setLoc(e.target.value)}
                aria-label="Location"
                className="text-foreground placeholder:text-muted-foreground w-full bg-transparent text-sm outline-none"
                placeholder="Location"
              />
            </div>

            <Button type="submit" size="lg" className="rounded-full px-7 sm:shrink-0">
              Find Workers
            </Button>
          </motion.form>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.28 }}
            className="text-muted-foreground mt-8 text-xs"
          >
            Trusted by thousands of households · Every professional is identity-verified
          </motion.p>
        </section>
      </main>

      <footer className="border-t">
        <div className="text-muted-foreground mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-5 py-8 text-xs sm:flex-row sm:px-8">
          <span>© {new Date().getFullYear()} SkillLink AI</span>
          <span>Built for hyperlocal services</span>
        </div>
      </footer>
    </div>
  );
}
