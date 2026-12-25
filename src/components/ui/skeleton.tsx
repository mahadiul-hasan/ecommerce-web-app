import { cn } from "@/lib/utils";

// shadcn/ui-style skeleton for loading states (UI rule: page/section loads
// show skeletons, never a blank screen or a lone spinner).
function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("animate-pulse rounded-md bg-muted", className)}
      aria-hidden
      {...props}
    />
  );
}

export { Skeleton };
