import { useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useEffect, type ReactNode } from "react";

import { useSession, type AppRole } from "@/lib/session";

/**
 * Blocks a page for the wrong role. Workers never reach customer pages and
 * customers never reach worker pages — both land back on their own dashboard.
 */
export function RequireRole({ role, children }: { role: AppRole; children: ReactNode }) {
  const { data: session, isLoading } = useSession();
  const navigate = useNavigate();
  const allowed = session?.role === role;

  useEffect(() => {
    if (!isLoading && session && !allowed) {
      void navigate({ to: "/dashboard", replace: true });
    }
  }, [isLoading, session, allowed, navigate]);

  if (isLoading || !session || !allowed) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="text-muted-foreground size-5 animate-spin" />
      </div>
    );
  }

  return <>{children}</>;
}
