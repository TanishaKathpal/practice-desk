import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn("animate-pulse rounded-control bg-[#EAE8E2]", className)}
      aria-hidden="true"
    />
  );
}
