"use client";

import { useState } from "react";
import { CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Calendar } from "@/components/ui/calendar.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover.tsx";

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

interface DateTimeFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}

export function DateTimeField({ id, label, value, onChange }: DateTimeFieldProps) {
  const [open, setOpen] = useState(false);
  const day = value.slice(0, 10);
  const time = value.slice(11, 16);
  const [typed, setTyped] = useState<string | null>(null);
  const selected = new Date(`${day}T00:00:00Z`);
  const dateLabel = selected.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const shown = typed ?? time;
  const invalid = typed !== null && !TIME.test(typed);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button id={id} type="button" variant="outline" aria-label={`${label}, date, ${dateLabel}`} className="justify-start text-base font-normal md:text-sm">
            <CalendarIcon className="text-muted-foreground" />
            <span className="tabular truncate">{dateLabel}</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            className="[--cell-size:--spacing(11)] md:[--cell-size:--spacing(8)]"
            timeZone="UTC"
            selected={selected}
            defaultMonth={selected}
            onSelect={(d) => {
              if (!d) return;
              onChange(`${ymd(d)}T${time}`);
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
      <Input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        maxLength={5}
        placeholder="HH:MM"
        aria-label={`${label}, time, 24-hour UTC`}
        aria-invalid={invalid ? true : undefined}
        className="font-mono tabular"
        value={shown}
        onChange={(e) => {
          const next = e.target.value;
          setTyped(next);
          if (TIME.test(next)) onChange(`${day}T${next}`);
        }}
        onBlur={() => setTyped(null)}
        required
      />
    </div>
  );
}
