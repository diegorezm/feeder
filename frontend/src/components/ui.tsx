import type { ReactNode } from "react";
import { Button, type ButtonProps, Tooltip, TooltipTrigger } from "react-aria-components";
import { cn } from "@/lib/utils";

interface IconButtonProps extends Omit<ButtonProps, "children" | "className"> {
  label: string;
  /** Keybind shown in the tooltip. */
  shortcut?: string;
  active?: boolean;
  className?: string;
  children: ReactNode;
}

export function IconButton({ label, shortcut, active, className, children, ...props }: IconButtonProps) {
  return (
    <TooltipTrigger delay={500} closeDelay={0}>
      <Button
        aria-label={label}
        {...props}
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground outline-none transition-colors",
          "hover:bg-accent hover:text-accent-foreground pressed:bg-accent focus-visible:ring-2 focus-visible:ring-ring",
          "disabled:pointer-events-none disabled:opacity-40",
          active && "text-primary",
          className,
        )}
      >
        {children}
      </Button>
      <Tooltip
        offset={6}
        className="rounded-md border border-border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-lg"
      >
        {label}
        {shortcut && <kbd className="ml-2 font-mono text-muted-foreground">{shortcut}</kbd>}
      </Tooltip>
    </TooltipTrigger>
  );
}

export function PaneHeader({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <header
      className={cn(
        "flex h-12 shrink-0 items-center gap-1 border-b border-border px-2 transition-colors group-focus-within/pane:border-b-primary/70",
        className,
      )}
    >
      {children}
    </header>
  );
}

export function Count({ value, className }: { value: number; className?: string }) {
  if (value === 0) return null;
  return (
    <span
      className={cn(
        "ml-auto min-w-6 rounded-full bg-muted px-1.5 text-center text-xs font-medium tabular-nums text-muted-foreground",
        className,
      )}
    >
      {value}
    </span>
  );
}

/** Feed favicon when cached, falling back to a deterministic colored initial. */
export function FeedIcon({ title, iconData, className }: { title: string; iconData?: string; className?: string }) {
  if (iconData) {
    return <img src={iconData} alt="" aria-hidden className={cn("size-4 shrink-0 rounded-sm object-contain", className)} />;
  }
  let hash = 0;
  for (const ch of title) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  const hue = Math.abs(hash) % 360;
  return (
    <span
      aria-hidden
      className={cn("grid size-4 shrink-0 place-items-center rounded-sm text-[10px] font-bold text-white", className)}
      style={{ background: `hsl(${hue} 45% 45%)` }}
    >
      {title[0]?.toUpperCase() ?? "?"}
    </span>
  );
}

/** Shortcut text for tooltips, taken from keybinds.yaml. */
export function shortcutOf(keybinds: Record<string, string[] | null | undefined> | null | undefined, action: string) {
  return keybinds?.[action]?.[0];
}
