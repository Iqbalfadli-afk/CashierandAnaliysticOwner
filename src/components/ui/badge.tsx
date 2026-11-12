import { STATUS_STYLE } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function Badge({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status, label }: { status: string; label: string }) {
  return (
    <Badge className={STATUS_STYLE[status] ?? "bg-slate-100 text-slate-600 ring-slate-200"}>
      {label}
    </Badge>
  );
}
