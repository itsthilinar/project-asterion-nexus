import { cn } from "@/lib/utils.ts";

const bars = (hash: string) =>
  Array.from({ length: 32 }, (_, i) => {
    const a = parseInt(hash[i * 2] ?? "0", 16) || 0;
    const b = parseInt(hash[i * 2 + 1] ?? "0", 16) || 0;
    return 10 + ((a * 3 + b) % 46);
  });

export function Fingerprint({ hash, className }: { hash: string; className?: string }) {
  return (
    <div className={cn("grid gap-3", className)}>
      <div className="flex h-14 items-end gap-[3px]" aria-hidden="true">
        {bars(hash).map((h, i) => (
          <span key={i} className="w-1.5 bg-foreground" style={{ height: h }} />
        ))}
      </div>
      <p className="font-mono text-xs leading-relaxed break-all text-muted-foreground">{hash}</p>
    </div>
  );
}
