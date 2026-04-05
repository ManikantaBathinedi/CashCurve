"use client";

import { Plus } from "lucide-react";
import { AddTransactionDialog } from "@/components/add-transaction-dialog";

export function QuickAddFab() {
  return (
    <AddTransactionDialog>
      <button
        className="fixed bottom-20 right-6 sm:bottom-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-brand text-white shadow-lg shadow-primary/25 transition-all hover:scale-105 hover:shadow-xl hover:shadow-primary/30 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        aria-label="Add Transaction"
      >
        <Plus className="h-6 w-6" />
      </button>
    </AddTransactionDialog>
  );
}
