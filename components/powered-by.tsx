import { cn } from "@/lib/format";

/** Crédito de desarrollo enlazado al sitio de Productivity Labs. */
export function PoweredBy({ className }: { className?: string }) {
  return (
    <a
      href="https://labsproductivity.com"
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex items-center gap-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground",
        className,
      )}
    >
      <span>
        Powered by{" "}
        <span className="font-semibold text-current">Productivity Labs</span>
      </span>
    </a>
  );
}
