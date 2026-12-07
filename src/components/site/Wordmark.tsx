import clsx from "clsx";

/** The name as text, set in the display serif, written normally. */
export function Wordmark({ className }: { className?: string }) {
  return <span className={clsx("font-canela font-normal leading-none tracking-normal text-text-primary", className)}>tokener</span>;
}
