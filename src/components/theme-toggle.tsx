"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { cn } from "@/lib/utils.ts";

export function ThemeToggle() {
  const [dark, setDark] = useState(() => typeof document !== "undefined" && document.documentElement.classList.contains("dark"));
  const [toggled, setToggled] = useState(false);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);
  const toggle = () => {
    setToggled(true);
    setDark((d) => {
      try {
        localStorage.setItem("nexus.theme", d ? "light" : "dark");
      } catch {}
      return !d;
    });
  };
  return (
    <Button variant="ghost" size="icon" className="size-11 rounded-lg text-muted-foreground hover:text-foreground md:size-9" onClick={toggle} aria-label={dark ? "Use light theme" : "Use dark theme"}>
      <span key={dark ? "sun" : "moon"} className={cn("grid", toggled && "icon-swap")}>
        {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
      </span>
    </Button>
  );
}
