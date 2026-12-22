"use client";

import { useState, type ReactNode } from "react";
import { useMode } from "@/components/mode.tsx";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog.tsx";

interface ConfirmRequest {
  title: string;
  description: ReactNode;
  confirm: string;
  onConfirm: () => void;
}

export function useConfirm() {
  const { demo } = useMode();
  const [request, setRequest] = useState<ConfirmRequest | null>(null);

  const ask = (next: ConfirmRequest) => (demo ? next.onConfirm() : setRequest(next));

  const dialog = (
    <AlertDialog open={request !== null} onOpenChange={(open) => !open && setRequest(null)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{request?.title}</AlertDialogTitle>
          <AlertDialogDescription>{request?.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Go back</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              const next = request;
              setRequest(null);
              next?.onConfirm();
            }}
          >
            {request?.confirm}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  return { ask, dialog };
}
