"use client";

import { useState, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AlertTriangle } from "lucide-react";

interface ConfirmDeleteState {
  open: boolean;
  title: string;
  description: string;
  onConfirm: () => void;
}

const INITIAL: ConfirmDeleteState = {
  open: false,
  title: "",
  description: "",
  onConfirm: () => {},
};

export function useConfirmDelete() {
  const [state, setState] = useState<ConfirmDeleteState>(INITIAL);

  const confirmDelete = useCallback(
    (title: string, description: string, onConfirm: () => void) => {
      setState({ open: true, title, description, onConfirm });
    },
    []
  );

  const close = useCallback(() => setState(INITIAL), []);

  return { state, confirmDelete, close };
}

export function ConfirmDeleteDialog({
  state,
  onClose,
}: {
  state: ConfirmDeleteState;
  onClose: () => void;
}) {
  return (
    <Dialog open={state.open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-risk">
            <AlertTriangle className="h-5 w-5" />
            {state.title}
          </DialogTitle>
          <DialogDescription>{state.description}</DialogDescription>
        </DialogHeader>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              state.onConfirm();
              onClose();
            }}
          >
            Delete
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
