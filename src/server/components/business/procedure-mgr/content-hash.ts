import { sha256 } from "../../../lib/hash.ts";

// Sorted by section first. The same content has to give the same hash for BR3 to work.
export function contentHash(revisions: { sectionId: string; text: string }[]) {
  return sha256(
    [...revisions]
      .sort((a, b) => a.sectionId.localeCompare(b.sectionId))
      .map((r) => `${r.sectionId}\n${r.text}`)
      .join("\n\u0000\n"),
  );
}
