import { type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export function GlassPanel({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("liquid-glass", className)} {...props}>
      <div className="relative z-[1]">{children}</div>
    </div>
  );
}

export function GlassButton({
  className,
  children,
  variant = "default",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "default" | "gold" | "danger" | "ghost";
}) {
  const variants: Record<string, string> = {
    default: "liquid-glass text-fg",
    gold: "gold-cta text-[#1a1408]",
    danger: "liquid-glass text-fg",
    ghost: "liquid-glass text-fg shadow-none",
  };
  const bg: Record<string, string | undefined> = {
    danger: "linear-gradient(135deg, rgba(196,30,58,0.5), rgba(196,30,58,0.18))",
  };
  return (
    <button
      type="button"
      className={cn(
        "relative min-h-11 min-w-11 px-4 py-2.5 text-sm font-semibold tracking-wide",
        "transition-[transform,box-shadow,filter] duration-200 ease-out",
        "hover:enabled:-translate-y-px hover:enabled:scale-[1.02] active:enabled:scale-[0.98]",
        "disabled:cursor-not-allowed disabled:opacity-45",
        variants[variant],
        className,
      )}
      style={bg[variant] ? { backgroundImage: bg[variant] } : undefined}
      {...props}
    >
      <span className="relative z-[1] flex items-center justify-center gap-2">
        {children}
      </span>
    </button>
  );
}

export function GlassBadge({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "liquid-glass inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-fg",
        className,
      )}
    >
      <span className="relative z-[1] flex items-center gap-1.5">{children}</span>
    </span>
  );
}
