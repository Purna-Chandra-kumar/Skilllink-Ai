import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  Bot,
  CalendarCheck,
  CreditCard,
  History,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Search,
  Settings,
  Star,
  UserRound,
} from "lucide-react";
import { type ReactNode } from "react";

import { Wordmark } from "@/components/brand/wordmark";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { useNotifications } from "@/lib/customer-data";
import { useRealtimeSync } from "@/lib/realtime";
import { useSession } from "@/lib/session";
import { cn } from "@/lib/utils";

const CUSTOMER_NAV = [
  { label: "Dashboard", to: "/dashboard", icon: LayoutDashboard },
  { label: "Find Workers", to: "/find-workers", icon: Search },
  { label: "Booking History", to: "/bookings", icon: History },
  { label: "Messages", to: "/messages", icon: MessageSquare },
  { label: "Payments", to: "/payments", icon: CreditCard },
  { label: "Reviews", to: "/reviews", icon: Star },
  { label: "AI Assistant", to: "/assistant", icon: Bot },
  { label: "Profile", to: "/profile", icon: UserRound },
] as const;

const WORKER_NAV = [
  { label: "Dashboard", to: "/dashboard", icon: LayoutDashboard },
  { label: "Bookings", to: "/bookings", icon: CalendarCheck },
  { label: "Messages", to: "/messages", icon: MessageSquare },
  { label: "Payments", to: "/payments", icon: CreditCard },
  { label: "Reviews", to: "/reviews", icon: Star },
  { label: "Settings", to: "/settings", icon: Settings },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: session } = useSession();

  const isWorker = session?.role === "worker";
  const nav = isWorker ? WORKER_NAV : CUSTOMER_NAV;
  const profile = session?.profile;
  const userId = session?.userId;

  const { data: notifications = [] } = useNotifications(userId);
  const unread = notifications.filter((n) => !n.is_read).length;

  // One shared realtime channel keeps both dashboards in sync automatically.
  useRealtimeSync(userId);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  async function markAllRead() {
    if (!userId || unread === 0) return;
    await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", userId)
      .eq("is_read", false);
    void queryClient.invalidateQueries({ queryKey: ["notifications", userId] });
  }

  const initials = (profile?.full_name || session?.email || "U")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="bg-background min-h-screen">
      <header className="bg-card/85 sticky top-0 z-30 border-b backdrop-blur">
        <div className="flex h-16 items-center gap-4 px-4 sm:px-6">
          <Wordmark to="/dashboard" />
          <span className="bg-primary-soft text-primary hidden rounded-full px-3 py-1 text-xs font-semibold sm:inline-flex">
            {isWorker ? "Professional" : "Customer"}
          </span>
          <div className="ml-auto flex items-center gap-2">
            <DropdownMenu onOpenChange={(o) => o && void markAllRead()}>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Notifications" className="relative">
                  <Bell className="size-5" />
                  {unread > 0 && (
                    <span className="bg-primary text-primary-foreground absolute top-1 right-1 flex size-4 items-center justify-center rounded-full text-[9px] font-bold">
                      {unread > 9 ? "9+" : unread}
                    </span>
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="max-h-96 w-80 overflow-y-auto">
                <DropdownMenuLabel>Notifications</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {notifications.length === 0 ? (
                  <p className="text-muted-foreground p-4 text-center text-xs">Nothing here yet.</p>
                ) : (
                  notifications.map((n) => (
                    <div key={n.id} className="border-b px-3 py-2.5 last:border-0">
                      <p className="text-sm font-medium">{n.title}</p>
                      {n.body && <p className="text-muted-foreground text-xs">{n.body}</p>}
                      <p className="text-muted-foreground mt-1 text-[10px]">
                        {new Date(n.created_at).toLocaleString()}
                      </p>
                    </div>
                  ))
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="hover:ring-primary/30 rounded-full ring-2 ring-transparent transition">
                  <Avatar className="size-9">
                    <AvatarImage src={profile?.avatar_url ?? undefined} alt="" />
                    <AvatarFallback className="bg-primary-soft text-primary text-xs font-semibold">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="truncate">
                  {profile?.full_name || session?.email}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => navigate({ to: isWorker ? "/settings" : "/profile" })}
                >
                  {isWorker ? (
                    <>
                      <Settings className="mr-2 size-4" /> Settings
                    </>
                  ) : (
                    <>
                      <UserRound className="mr-2 size-4" /> Profile
                    </>
                  )}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={signOut}>
                  <LogOut className="mr-2 size-4" /> Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <div className="flex">
        <aside className="bg-card sticky top-16 hidden h-[calc(100vh-4rem)] w-60 shrink-0 flex-col border-r p-4 lg:flex">
          <nav className="space-y-1">
            {nav.map((item) => {
              const active = pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-primary-soft text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <item.icon className="size-4.5" />
                  {item.label}
                </Link>
              );
            })}
            <button
              type="button"
              onClick={signOut}
              className="text-muted-foreground hover:bg-muted hover:text-foreground flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors"
            >
              <LogOut className="size-4.5" />
              Logout
            </button>
          </nav>
        </aside>

        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>

      <nav className="bg-card fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t py-2 lg:hidden">
        {nav.slice(0, 5).map((item) => {
          const active = pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                "flex flex-col items-center gap-1 px-2 text-[10px] font-medium",
                active ? "text-primary" : "text-muted-foreground",
              )}
            >
              <item.icon className="size-5" />
              {item.label.split(" ")[0]}
            </Link>
          );
        })}
      </nav>
      <div className="h-16 lg:hidden" />
    </div>
  );
}
