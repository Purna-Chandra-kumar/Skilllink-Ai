import type { LucideIcon } from "lucide-react";

export function ComingSoon({
  title,
  description,
  icon: Icon,
  phase,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  phase: string;
}) {
  return (
    <div className="mx-auto max-w-2xl">
      <div className="bg-card rounded-2xl border p-8 text-center">
        <span className="bg-primary-soft text-primary mx-auto flex size-14 items-center justify-center rounded-2xl">
          <Icon className="size-7" />
        </span>
        <h1 className="mt-5 text-2xl font-bold tracking-tight">{title}</h1>
        <p className="text-muted-foreground mx-auto mt-2 max-w-md text-sm">{description}</p>
        <p className="bg-secondary-soft text-secondary-foreground mt-5 inline-flex rounded-full px-3 py-1 text-xs font-semibold">
          {phase}
        </p>
      </div>
    </div>
  );
}
