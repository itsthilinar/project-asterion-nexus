"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { CalendarPlus, CheckCheck, ClipboardPen, FileSearch, House, MessageSquareText, ShieldAlert, Upload } from "lucide-react";
import { clearTrail } from "@/api/trail.ts";
import { BandHeader, Brand, HeaderDivider } from "@/components/brand.tsx";
import { ThemeToggle } from "@/components/theme-toggle.tsx";
import { useHref, useMode } from "@/components/mode.tsx";
import { usePersona } from "@/components/session.tsx";
import { Button } from "@/components/ui/button.tsx";
import { type FlowId } from "@/lib/personas.ts";
import { cn } from "@/lib/utils.ts";

export type Route = "home" | FlowId;

export const FLOWS: Record<FlowId, { label: string; short: string; uc: string; icon: typeof House }> = {
  book: { label: "Book a specialist", short: "Book", uc: "UC08, Figure 9", icon: CalendarPlus },
  approvals: { label: "Approve assignments", short: "Approve", uc: "UC10", icon: CheckCheck },
  review: { label: "Review a revision", short: "Review", uc: "UC03, Figure 10", icon: MessageSquareText },
  publish: { label: "Publish a version", short: "Publish", uc: "UC04, Figure 11", icon: Upload },
  record: { label: "Submit inspection record", short: "Record", uc: "UC13, Figure 12", icon: ClipboardPen },
  evidence: { label: "Evidence report", short: "Evidence", uc: "UC14, Figure 13", icon: FileSearch },
  exception: { label: "Grant an exception", short: "Exception", uc: "UC12", icon: ShieldAlert },
};

const ORDER: FlowId[] = ["book", "approvals", "record", "exception", "evidence", "review", "publish"];

export function useRoute(): Route {
  const { base } = useMode();
  const parts = usePathname().split("/").filter(Boolean);
  const segment = (base ? parts[1] : parts[0]) ?? "";
  const route: Route = segment in FLOWS ? (segment as FlowId) : "home";
  useEffect(() => {
    clearTrail();
  }, [route]);
  return route;
}

function NavLink({ to, route, compact }: { to: Route; route: Route; compact?: boolean }) {
  const { demo } = useMode();
  const href = useHref();
  const meta = to === "home" ? { label: demo ? "Persona and demo" : "Home", short: "Home", icon: House } : FLOWS[to];
  const Icon = meta.icon;
  const current = route === to;
  if (compact) {
    return (
      <Link
        href={href(to)}
        aria-current={current ? "page" : undefined}
        className={cn("relative grid min-h-14 justify-items-center gap-0.5 pt-2 pb-1 text-xs transition-colors duration-150", current ? "font-semibold text-vest-ink" : "text-muted-foreground")}
      >
        <Icon className="size-5" aria-hidden="true" />
        {meta.short}
      </Link>
    );
  }
  return (
    <Link
      href={href(to)}
      aria-current={current ? "page" : undefined}
      className={cn("relative flex min-h-10 shrink-0 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors duration-150", current ? "font-semibold text-vest-ink" : "hover:bg-vest/7")}
    >
      <Icon className="size-4" aria-hidden="true" />
      {meta.label}
    </Link>
  );
}

function NavWash({ route, tab }: { route: Route; tab?: boolean }) {
  const wash = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = wash.current;
    const box = el?.parentElement;
    if (!el || !box) return;
    const place = () => {
      const a = box.querySelector<HTMLElement>('[aria-current="page"]');
      el.style.opacity = a ? "1" : "0";
      if (!a) return;
      const w = tab ? Math.min(a.offsetWidth - 12, 72) : a.offsetWidth;
      const h = tab ? a.offsetHeight - 8 : a.offsetHeight;
      const x = a.offsetLeft + (a.offsetWidth - w) / 2;
      const y = tab ? a.offsetTop + 4 : a.offsetTop;
      el.style.width = `${w}px`;
      el.style.height = `${h}px`;
      el.style.transform = `translate(${x}px, ${y}px)`;
    };
    place();
    const frame = requestAnimationFrame(() => el.setAttribute("data-ready", ""));
    const observer = new ResizeObserver(place);
    observer.observe(box);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [route, tab]);
  return (
    <span
      ref={wash}
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute top-0 left-0 bg-vest/12 opacity-0 ring-1 ring-vest/22 ring-inset data-ready:transition-transform data-ready:duration-250 data-ready:ease-snappy motion-reduce:transition-none dark:bg-vest/16",
        tab ? "rounded-xl" : "rounded-lg",
      )}
    />
  );
}

export function AppShell({ route, account, showOthers, children }: { route: Route; account: ReactNode; showOthers: boolean; children: ReactNode }) {
  const href = useHref();
  const { demo } = useMode();
  const persona = usePersona();
  const yours = ORDER.filter((f) => persona.flows.includes(f));
  const others = ORDER.filter((f) => !persona.flows.includes(f));
  const tabs: Route[] = ["home", ...yours.slice(0, 3)];
  if (showOthers && route !== "home" && !tabs.includes(route)) tabs.push(route);

  return (
    <div className="site-glow min-h-dvh text-foreground">
      <a
        href="#main"
        className="sr-only rounded-md bg-background px-3 py-2 text-sm font-medium ring-2 ring-ring focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50"
      >
        Skip to content
      </a>
      <BandHeader>
        <Link href={href("home")} className="rounded-lg">
          <Brand demo={demo} />
        </Link>
        <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
          {demo && (
            <>
              <Button variant="ghost" className="hidden h-9 rounded-lg text-muted-foreground hover:text-foreground md:inline-flex" asChild>
                <Link href="/">Open the client app</Link>
              </Button>
              <span className="hidden md:contents">
                <HeaderDivider />
              </span>
            </>
          )}
          <ThemeToggle />
          {account}
        </div>
      </BandHeader>

      <div className="flex">
        <nav aria-label="Flows" className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-60 shrink-0 flex-col gap-1 overflow-y-auto px-3 py-5 lg:flex print:hidden">
          <NavWash route={route} />
          <NavLink to="home" route={route} />
          <p className="px-2.5 pt-4 pb-1 text-xs text-muted-foreground">{persona.name}&apos;s work</p>
          {yours.map((f) => (
            <NavLink key={f} to={f} route={route} />
          ))}
          {showOthers && (
            <>
              <p className="px-2.5 pt-4 pb-1 text-xs text-muted-foreground">Other flows, expect refusals</p>
              {others.map((f) => (
                <NavLink key={f} to={f} route={route} />
              ))}
            </>
          )}
        </nav>
        <main id="main" tabIndex={-1} className="min-w-0 flex-1 px-4 pt-5 pb-28 outline-none lg:px-10 lg:pt-8 lg:pb-12">
          <div className="max-w-6xl">{children}</div>
        </main>
      </div>

      <nav
        aria-label="Flows"
        className="fixed inset-x-0 bottom-0 z-20 grid border-t border-hairline bg-card/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden print:hidden"
        style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
      >
        <NavWash route={route} tab />
        {tabs.map((t) => (
          <NavLink key={t} to={t} route={route} compact />
        ))}
      </nav>
    </div>
  );
}
