import { Link } from "@tanstack/react-router";
import { Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";

export function Logo({
  className,
  showText = true,
  to = "/",
}: {
  className?: string;
  showText?: boolean;
  to?: string;
}) {
  return (
    <Link to={to} className={cn("flex items-center gap-2.5", className)}>
      <span
        className="flex size-9 shrink-0 items-center justify-center rounded-xl text-primary-foreground"
        style={{ backgroundImage: "var(--gradient-brand)" }}
      >
        <Sparkles className="size-5" />
      </span>
      {showText && (
        <span className="text-lg leading-none font-bold tracking-tight">
          SkillLink<span className="text-primary"> AI</span>
        </span>
      )}
    </Link>
  );
}
