"use client";

import Link from "next/link";
import { useMode } from "@/components/mode.tsx";
import { Button } from "@/components/ui/button.tsx";

export function SwitchPerson() {
  const { demo } = useMode();
  return (
    <Button variant="outline" asChild>
      {demo ? <Link href="/demo">Switch persona</Link> : <Link href="/">Back to home</Link>}
    </Button>
  );
}
