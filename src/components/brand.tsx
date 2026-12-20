import type { ReactNode } from "react";
import { BookUser, UserCheck, UserLock, UserPen, UserPlus, UserSearch, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils.ts";

export function AMark({ className, onVest }: { className?: string; onVest?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-7 shrink-0", className)} aria-hidden="true">
      <rect width="32" height="32" rx="8" fill={onVest ? "var(--vest-foreground)" : "var(--vest)"} />
      <path d="M9 25.5 16 7l7 18.5M11.6 19.2h8.8" fill="none" stroke={onVest ? "var(--vest)" : "var(--vest-foreground)"} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export type RoleTone = "white" | "blue" | "green" | "black" | "grey" | "yellow";

export function roleTone(role: string): RoleTone {
  if (/project manager/i.test(role)) return "white";
  if (/supervisor/i.test(role)) return "black";
  if (/client/i.test(role)) return "green";
  if (/reviewer/i.test(role)) return "grey";
  if (/steward/i.test(role)) return "yellow";
  return "blue";
}

const ROLE_GLYPH: Record<RoleTone, LucideIcon> = {
  white: UserPlus,
  blue: UserPen,
  green: UserCheck,
  black: UserLock,
  grey: UserSearch,
  yellow: BookUser,
};

const ROLE_INK: Record<RoleTone, string> = {
  white: "var(--vest-foreground)",
  blue: "#ffffff",
  green: "var(--vest-foreground)",
  black: "#ffffff",
  grey: "var(--vest-foreground)",
  yellow: "var(--vest-foreground)",
};

export const ROLE_NAME: Record<RoleTone, string> = {
  white: "Project manager",
  blue: "Specialist",
  green: "Client",
  black: "Supervisor",
  grey: "Reviewer",
  yellow: "Knowledge steward",
};

export function RoleBadge({ tone, label, decorative, className }: { tone: RoleTone; label?: string; decorative?: boolean; className?: string }) {
  const Glyph = ROLE_GLYPH[tone];
  return (
    <span
      className={cn("grid size-9 shrink-0 place-items-center rounded-full", className)}
      style={{ background: `var(--hat-${tone})`, color: ROLE_INK[tone], boxShadow: `inset 0 0 0 1.5px var(--hat-${tone}-edge)` }}
      {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": label ?? ROLE_NAME[tone] })}
    >
      <Glyph className="size-5" strokeWidth={2.25} aria-hidden="true" />
    </span>
  );
}

export function RoleAvatar({ role, decorative, className }: { role: string; decorative?: boolean; className?: string }) {
  return <RoleBadge tone={roleTone(role)} label={role.split(",")[0]} decorative={decorative} className={className} />;
}

export function BandHeader({ children, demo }: { children?: ReactNode; demo?: boolean }) {
  return (
    <header className="site-glow glow-header sticky top-0 z-20 pt-[env(safe-area-inset-top)] print:hidden">
      <div className="flex h-14 items-center gap-2 pr-2 pl-4 sm:gap-3 sm:pr-4 lg:pl-5">{children ?? <Brand demo={demo} />}</div>
    </header>
  );
}

export function Brand({ demo }: { demo?: boolean }) {
  return (
    <span className="flex shrink-0 items-center gap-2.5 whitespace-nowrap">
      <AMark />
      <span className="text-base font-bold">
        <span className={cn(demo && "hidden sm:inline")}>Asterion </span>Nexus
      </span>
      {demo && (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-vest/40 bg-vest/10 px-2.5 py-0.5 text-xs font-bold text-vest-ink">
          <span className="size-1.5 rounded-full bg-vest" aria-hidden="true" />
          <span>
            Demo<span className="hidden sm:inline"> harness</span>
          </span>
        </span>
      )}
    </span>
  );
}

export function HeaderDivider() {
  return <span className="mx-1.5 hidden h-5 w-px bg-hairline sm:block" aria-hidden="true" />;
}

export function PersonChip({ name, role }: { name: string; role: string }) {
  return (
    <>
      <RoleAvatar role={role} className="size-8" />
      <span className="hidden min-w-0 text-left md:grid">
        <span className="max-w-44 truncate text-sm leading-5 font-semibold">{name}</span>
        {role && <span className="max-w-44 truncate text-xs leading-4 text-muted-foreground">{role.split(",")[0]}</span>}
      </span>
    </>
  );
}
