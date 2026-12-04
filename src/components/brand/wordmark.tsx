import { Link } from "@tanstack/react-router";

import { cn } from "@/lib/utils";

/** Wordmark only — no icon, no logo mark. */
export function Wordmark({ className, to = "/" }: { className?: string; to?: string }) {
  return (
    <Link
      to={to}
      className={cn(
        "text-primary text-lg font-bold tracking-tight transition-opacity hover:opacity-80",
        className,
      )}
    >
      SkillLink AI
    </Link>
  );
}
