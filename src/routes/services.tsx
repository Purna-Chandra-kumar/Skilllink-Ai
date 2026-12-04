import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { Brush, Hammer, PaintRoller, Plug, Snowflake, Sparkles, Wrench, Zap } from "lucide-react";

import { SiteNav } from "@/components/layout/site-nav";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/services")({
  head: () => ({
    meta: [
      { title: "Services on SkillLink AI — Electricians, Plumbers, Cleaners & More" },
      {
        name: "description",
        content:
          "Browse home services available on SkillLink AI: electrical work, plumbing, carpentry, painting, deep cleaning, appliance repair and AC servicing.",
      },
      { property: "og:title", content: "Services on SkillLink AI" },
      {
        property: "og:description",
        content:
          "Electrical, plumbing, carpentry, painting, cleaning and appliance repair near you.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Services,
});

const SERVICES = [
  { icon: Zap, name: "Electrical", desc: "Wiring, fittings, fault finding and safety checks." },
  {
    icon: Wrench,
    name: "Plumbing",
    desc: "Leaks, blockages, taps, geysers and bathroom fittings.",
  },
  {
    icon: Hammer,
    name: "Carpentry",
    desc: "Furniture repair, fittings, doors and custom woodwork.",
  },
  {
    icon: PaintRoller,
    name: "Painting",
    desc: "Interior and exterior painting, patchwork and texture.",
  },
  {
    icon: Sparkles,
    name: "Deep Cleaning",
    desc: "Full home, kitchen, bathroom and move-in cleaning.",
  },
  { icon: Plug, name: "Appliance Repair", desc: "Washing machines, fridges, microwaves and more." },
  { icon: Snowflake, name: "AC Service", desc: "Installation, gas refill, servicing and repairs." },
  { icon: Brush, name: "Pest Control", desc: "Treatment for termites, cockroaches and rodents." },
];

function Services() {
  return (
    <div className="bg-background flex min-h-screen flex-col">
      <SiteNav />
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-20 sm:px-8">
        <div className="max-w-2xl">
          <h1 className="text-foreground text-4xl font-bold tracking-tight sm:text-5xl">
            Services
          </h1>
          <p className="text-muted-foreground mt-5 text-base leading-relaxed sm:text-lg">
            Whatever needs fixing, there is a verified professional nearby. Create an account to see
            available workers, their rates and availability.
          </p>
        </div>

        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((s, i) => (
            <motion.div
              key={s.name}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: i * 0.04 }}
              className="card-lift bg-card rounded-3xl border p-6"
            >
              <div className="bg-primary-soft text-primary flex size-11 items-center justify-center rounded-2xl">
                <s.icon className="size-5" />
              </div>
              <h2 className="text-foreground mt-4 text-base font-semibold tracking-tight">
                {s.name}
              </h2>
              <p className="text-muted-foreground mt-1.5 text-sm leading-relaxed">{s.desc}</p>
            </motion.div>
          ))}
        </div>

        <div className="mt-14">
          <Button asChild size="lg" className="rounded-full px-7">
            <Link to="/auth" search={{ mode: "register" as const }}>
              Create Account
            </Link>
          </Button>
        </div>
      </main>
      <footer className="border-t">
        <div className="text-muted-foreground mx-auto max-w-6xl px-5 py-8 text-xs sm:px-8">
          © {new Date().getFullYear()} SkillLink AI
        </div>
      </footer>
    </div>
  );
}
