import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { DemoRoot } from "@/components/demo/demo-root.tsx";

export const dynamic = "force-dynamic";

export default function DemoLayout({ children }: { children: ReactNode }) {
  // /demo only exists when DEMO_RESET_ENABLED is true; otherwise it's a plain 404.
  if (process.env.DEMO_RESET_ENABLED !== "true") notFound();
  return <DemoRoot>{children}</DemoRoot>;
}
