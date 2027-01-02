import * as React from "react";
import { cn } from "@/lib/format";

const FLECHA_SELECT =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='m6 9 6 6 6-6'/></svg>\")";

export function Select({
  className,
  style,
  ...props
}: React.ComponentProps<"select">) {
  return (
    <select
      className={cn(
        "flex h-9 w-full min-w-0 appearance-none rounded-lg border border-input bg-card/80 py-1 pr-9 pl-3 text-sm shadow-xs backdrop-blur-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      style={{
        backgroundImage: FLECHA_SELECT,
        backgroundRepeat: "no-repeat",
        backgroundPosition: "right 0.7rem center",
        backgroundSize: "1rem 1rem",
        ...style,
      }}
      {...props}
    />
  );
}
