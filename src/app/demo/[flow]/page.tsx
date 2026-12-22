import { notFound } from "next/navigation";
import type { ComponentType } from "react";
import { Approvals } from "@/flows/approvals.tsx";
import { Book } from "@/flows/book.tsx";
import { Evidence } from "@/flows/evidence.tsx";
import { GrantException } from "@/flows/exception.tsx";
import { Publish } from "@/flows/publish.tsx";
import { RecordInspection } from "@/flows/record.tsx";
import { Review } from "@/flows/review.tsx";

const FLOWS: Record<string, ComponentType> = {
  book: Book,
  approvals: Approvals,
  review: Review,
  publish: Publish,
  record: RecordInspection,
  evidence: Evidence,
  exception: GrantException,
};

export default async function Page({ params }: { params: Promise<{ flow: string }> }) {
  const { flow } = await params;
  const Flow = FLOWS[flow];
  if (!Flow) notFound();
  return <Flow />;
}
