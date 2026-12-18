import clsx from "clsx";

type Variant = "primary" | "secondary" | "ghost";

export function Button({
  variant = "secondary",
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      className={clsx(
        "tok-press h-9 px-3.5 rounded-md text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed",
        variant === "primary" && "bg-emph text-on-emph hover:bg-emph-hover shadow-[0_3px_0_0_rgba(0,0,0,0.45)] [--press-edge:rgba(0,0,0,0.45)]",
        variant === "secondary" && "border border-border-strong bg-surface text-text-primary hover:bg-surface-muted shadow-[0_2px_0_0_var(--slab)]",
        variant === "ghost" && "text-text-secondary hover:bg-surface-muted",
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
