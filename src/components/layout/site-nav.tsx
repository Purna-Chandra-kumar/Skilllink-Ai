import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Menu, X } from "lucide-react";

import { Wordmark } from "@/components/brand/wordmark";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const LINKS = [
  { label: "Home", to: "/" },
  { label: "About", to: "/about" },
  { label: "Services", to: "/services" },
] as const;

export function SiteNav() {
  const [open, setOpen] = useState(false);

  return (
    <header className="bg-background/85 sticky top-0 z-40 border-b backdrop-blur">
      <div className="mx-auto flex h-18 max-w-6xl items-center justify-between px-5 sm:px-8">
        <Wordmark />

        <nav className="hidden items-center gap-8 md:flex">
          {LINKS.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              activeOptions={{ exact: l.to === "/" }}
              activeProps={{ className: "text-foreground" }}
              className="text-muted-foreground hover:text-foreground text-sm font-medium transition-colors"
            >
              {l.label}
            </Link>
          ))}
          <Link
            to="/auth"
            search={{ mode: "login" as const }}
            className="text-muted-foreground hover:text-foreground text-sm font-medium transition-colors"
          >
            Login
          </Link>
          <Button asChild size="sm" className="rounded-full px-5">
            <Link to="/auth" search={{ mode: "register" as const }}>
              Create Account
            </Link>
          </Button>
        </nav>

        <button
          type="button"
          aria-label={open ? "Close menu" : "Open menu"}
          className="text-foreground md:hidden"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>

      <div className={cn("border-t md:hidden", open ? "block" : "hidden")}>
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-5 py-4">
          {LINKS.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              onClick={() => setOpen(false)}
              className="text-muted-foreground hover:bg-muted rounded-xl px-3 py-2.5 text-sm font-medium"
            >
              {l.label}
            </Link>
          ))}
          <Link
            to="/auth"
            search={{ mode: "login" as const }}
            onClick={() => setOpen(false)}
            className="text-muted-foreground hover:bg-muted rounded-xl px-3 py-2.5 text-sm font-medium"
          >
            Login
          </Link>
          <Button asChild className="mt-2 rounded-full">
            <Link to="/auth" search={{ mode: "register" as const }} onClick={() => setOpen(false)}>
              Create Account
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
