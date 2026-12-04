import { createFileRoute } from "@tanstack/react-router";
import { motion } from "framer-motion";

import { SiteNav } from "@/components/layout/site-nav";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About SkillLink AI — Hyperlocal skilled work, done right" },
      {
        name: "description",
        content:
          "SkillLink AI connects households with verified local professionals. Learn how we verify workers, rank results and keep pricing transparent.",
      },
      { property: "og:title", content: "About SkillLink AI" },
      {
        property: "og:description",
        content: "How SkillLink AI verifies professionals and keeps local hiring simple.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: About,
});

const POINTS = [
  {
    title: "Verified professionals",
    body: "Every worker completes their profile with identity, profession, experience and service area before appearing in search.",
  },
  {
    title: "Honest ratings",
    body: "Ratings come from real completed bookings only — no purchased reviews, no inflated scores.",
  },
  {
    title: "Direct contact",
    body: "Call or message a professional before you commit. No middlemen, no hidden commissions.",
  },
];

function About() {
  return (
    <div className="bg-background flex min-h-screen flex-col">
      <SiteNav />
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-20 sm:px-8">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
        >
          <h1 className="text-foreground text-4xl font-bold tracking-tight sm:text-5xl">
            About SkillLink AI
          </h1>
          <p className="text-muted-foreground mt-6 text-base leading-relaxed sm:text-lg">
            Finding a reliable plumber or electrician should not depend on luck or word of mouth.
            SkillLink AI gives every skilled worker a proper professional profile, and gives every
            household a clear, honest way to find them.
          </p>

          <div className="mt-14 space-y-10">
            {POINTS.map((p) => (
              <div key={p.title}>
                <h2 className="text-foreground text-lg font-semibold tracking-tight">{p.title}</h2>
                <p className="text-muted-foreground mt-2 text-sm leading-relaxed">{p.body}</p>
              </div>
            ))}
          </div>
        </motion.div>
      </main>
      <footer className="border-t">
        <div className="text-muted-foreground mx-auto max-w-6xl px-5 py-8 text-xs sm:px-8">
          © {new Date().getFullYear()} SkillLink AI
        </div>
      </footer>
    </div>
  );
}
