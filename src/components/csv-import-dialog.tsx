"use client";

import { useState, useCallback, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useData } from "@/lib/store";
import { ALL_CATEGORIES, type TransactionCategory } from "@/lib/types";
import {
  parseCsvText,
  autoDetectMapping,
  classifyTransaction,
  parseAmount,
  parseDate,
  type ColumnMapping,
  type ParsedCsv,
} from "@/lib/csv-parser";
import {
  Upload,
  FileSpreadsheet,
  ArrowRight,
  ArrowLeft,
  Check,
  AlertCircle,
  X,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

type Step = "upload" | "map" | "preview";

export function CsvImportDialog() {
  const { accounts, importTransactions, currency } = useData();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>("upload");
  const [csv, setCsv] = useState<ParsedCsv | null>(null);
  const [mapping, setMapping] = useState<Partial<ColumnMapping>>({});
  const [selectedAccount, setSelectedAccount] = useState(accounts[0]?.id ?? "");
  const [dragOver, setDragOver] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  function reset() {
    setStep("upload");
    setCsv(null);
    setMapping({});
    setSelectedAccount(accounts[0]?.id ?? "");
    setImportError(null);
  }

  function handleClose(o: boolean) {
    setOpen(o);
    if (!o) reset();
  }

  // -- Step 1: File Upload --

  const handleFile = useCallback((file: File) => {
    setImportError(null);
    if (!file.name.match(/\.(csv|tsv|txt)$/i)) {
      setImportError("Please upload a .csv, .tsv, or .txt file");
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result;
      if (typeof text !== "string") return;
      const parsed = parseCsvText(text);
      if (parsed.headers.length === 0 || parsed.rows.length === 0) {
        setImportError("Could not parse any data from this file. Please check the format.");
        return;
      }
      setCsv(parsed);
      const detected = autoDetectMapping(parsed.headers);
      setMapping(detected);
      setStep("map");
    };
    reader.readAsText(file);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile],
  );

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleFile(file);
    },
    [handleFile],
  );

  // -- Step 2: Column Mapping validation --

  const mappingValid = mapping.date && mapping.description && (mapping.amount || (mapping.debit && mapping.credit));

  // -- Step 3: Preview parsed transactions --

  const previewRows = useMemo(() => {
    if (!csv || !mapping.date || !mapping.description) return [];

    return csv.rows
      .map((row) => {
        const dateStr = parseDate(row[mapping.date!]);
        const desc = row[mapping.description!] || "";
        let amount = 0;

        if (mapping.amount) {
          amount = parseAmount(row[mapping.amount]);
        } else if (mapping.debit && mapping.credit) {
          const debit = parseAmount(row[mapping.debit]);
          const credit = parseAmount(row[mapping.credit]);
          amount = credit > 0 ? credit : -Math.abs(debit);
        }

        const catFromCsv = mapping.category ? row[mapping.category] : undefined;
        const category: TransactionCategory =
          catFromCsv && ALL_CATEGORIES.includes(catFromCsv as TransactionCategory)
            ? (catFromCsv as TransactionCategory)
            : classifyTransaction(desc);

        return {
          date: dateStr,
          description: desc,
          amount,
          category,
          valid: !!dateStr && !!desc && amount !== 0,
        };
      })
      .filter((r) => r.valid);
  }, [csv, mapping]);

  const skippedRowCount = csv ? csv.rows.length - previewRows.length : 0;

  function handleImport() {
    if (previewRows.length === 0 || !selectedAccount) return;
    const txs = previewRows.map((r) => ({
      accountId: selectedAccount,
      date: r.date!,
      description: r.description,
      amount: r.amount,
      category: r.category,
      isRecurring: false,
    }));
    importTransactions(txs);
    handleClose(false);
  }

  const totalIncome = previewRows.reduce((s, r) => s + (r.amount > 0 ? r.amount : 0), 0);
  const totalExpenses = previewRows.reduce((s, r) => s + (r.amount < 0 ? Math.abs(r.amount) : 0), 0);

  return (
    <>
      <Button variant="outline" className="gap-2" onClick={() => setOpen(true)}>
        <Upload className="h-4 w-4" /> Import CSV
      </Button>

      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="sm:max-w-[620px] max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5" />
              Import Bank Statement
            </DialogTitle>
            <DialogDescription>
              Upload a CSV export from your bank. Your data stays on your device.
            </DialogDescription>
          </DialogHeader>

          {/* Step indicator */}
          <div className="flex items-center gap-2 py-2">
            {(["upload", "map", "preview"] as Step[]).map((s, i) => (
              <div key={s} className="flex items-center gap-2">
                {i > 0 && <div className="h-px w-6 bg-border" />}
                <div
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-medium transition-colors ${
                    step === s
                      ? "bg-primary text-primary-foreground"
                      : (["upload", "map", "preview"].indexOf(step) > i)
                        ? "bg-safe/20 text-safe"
                        : "bg-muted text-muted-foreground"
                  }`}
                >
                  {["upload", "map", "preview"].indexOf(step) > i ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    i + 1
                  )}
                </div>
                <span className="text-xs text-muted-foreground capitalize">{s}</span>
              </div>
            ))}
          </div>

          <AnimatePresence mode="wait">
            {/* ── STEP 1: UPLOAD ── */}
            {step === "upload" && (
              <motion.div
                key="upload"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="space-y-4"
              >
                <div
                  onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={handleDrop}
                  className={`relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-10 transition-colors ${
                    dragOver
                      ? "border-primary bg-primary/15"
                      : "border-border hover:border-muted-foreground/40"
                  }`}
                >
                  <Upload className="h-10 w-10 text-muted-foreground mb-3" />
                  <p className="text-sm font-medium">
                    Drop your bank statement CSV here
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    or click to browse
                  </p>
                  <input
                    type="file"
                    accept=".csv,.tsv,.txt"
                    onChange={handleFileInput}
                    className="absolute inset-0 cursor-pointer opacity-0"
                  />
                </div>
                {importError && (
                  <div className="flex items-center gap-2 rounded-lg border border-risk/30 bg-risk/15 px-3 py-2 text-sm text-risk">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    {importError}
                  </div>
                )}
                <div className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground space-y-1">
                  <p className="font-medium text-foreground/80">Privacy first</p>
                  <p>Your file is parsed entirely in your browser. Nothing is uploaded to any server.</p>
                  <p>Supports CSV exports from most banks — Chase, Bank of America, Capital One, Amex, HDFC, SBI, and more.</p>
                </div>
              </motion.div>
            )}

            {/* ── STEP 2: COLUMN MAPPING ── */}
            {step === "map" && csv && (
              <motion.div
                key="map"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="space-y-4"
              >
                <p className="text-sm text-muted-foreground">
                  We detected <span className="font-medium text-foreground">{csv.rows.length}</span> rows and{" "}
                  <span className="font-medium text-foreground">{csv.headers.length}</span> columns.
                  Map them to the right fields.
                </p>

                <div className="space-y-3">
                  <MappingSelect
                    label="Date *"
                    hint="Dates like MM/DD/YYYY are assumed (US format) when ambiguous"
                    value={mapping.date || ""}
                    options={csv.headers}
                    onChange={(v) => setMapping((m) => ({ ...m, date: v || undefined }))}
                  />
                  <MappingSelect
                    label="Description *"
                    value={mapping.description || ""}
                    options={csv.headers}
                    onChange={(v) => setMapping((m) => ({ ...m, description: v || undefined }))}
                  />
                  <MappingSelect
                    label="Amount"
                    hint="Single column with +/- values"
                    value={mapping.amount || ""}
                    options={csv.headers}
                    onChange={(v) => setMapping((m) => ({ ...m, amount: v || undefined }))}
                  />
                  <div className="text-xs text-muted-foreground text-center">— or —</div>
                  <div className="grid grid-cols-2 gap-3">
                    <MappingSelect
                      label="Debit / Withdrawal"
                      value={mapping.debit || ""}
                      options={csv.headers}
                      onChange={(v) => setMapping((m) => ({ ...m, debit: v || undefined }))}
                    />
                    <MappingSelect
                      label="Credit / Deposit"
                      value={mapping.credit || ""}
                      options={csv.headers}
                      onChange={(v) => setMapping((m) => ({ ...m, credit: v || undefined }))}
                    />
                  </div>
                  <MappingSelect
                    label="Category"
                    hint="Optional — we'll auto-classify if missing"
                    value={mapping.category || ""}
                    options={csv.headers}
                    onChange={(v) => setMapping((m) => ({ ...m, category: v || undefined }))}
                  />
                </div>

                {/* Account selector */}
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Import into account</label>
                  <select
                    value={selectedAccount}
                    onChange={(e) => setSelectedAccount(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-popover text-popover-foreground px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} — {a.institution}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex justify-between pt-2">
                  <Button variant="outline" onClick={() => { setStep("upload"); setCsv(null); setMapping({}); }}>
                    <ArrowLeft className="h-4 w-4 mr-1" /> Back
                  </Button>
                  <Button disabled={!mappingValid} onClick={() => setStep("preview")}>
                    Preview <ArrowRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
              </motion.div>
            )}

            {/* ── STEP 3: PREVIEW ── */}
            {step === "preview" && (
              <motion.div
                key="preview"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="space-y-4"
              >
                {/* Summary cards */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-lg border p-3 text-center">
                    <div className="text-lg font-semibold font-mono">{previewRows.length}</div>
                    <div className="text-xs text-muted-foreground">Transactions</div>
                  </div>
                  <div className="rounded-lg border border-safe/30 bg-safe/15 p-3 text-center">
                    <div className="text-lg font-semibold font-mono text-safe">
                      {currency.symbol}{totalIncome.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                    </div>
                    <div className="text-xs text-muted-foreground">Income</div>
                  </div>
                  <div className="rounded-lg border border-risk/30 bg-risk/15 p-3 text-center">
                    <div className="text-lg font-semibold font-mono text-risk">
                      {currency.symbol}{totalExpenses.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                    </div>
                    <div className="text-xs text-muted-foreground">Expenses</div>
                  </div>
                </div>

                {skippedRowCount > 0 && (
                  <div className="flex items-center gap-2 rounded-lg border border-caution/30 bg-caution/10 px-3 py-2 text-xs text-caution">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {skippedRowCount} row{skippedRowCount > 1 ? "s" : ""} skipped (missing date, description, or zero amount)
                  </div>
                )}

                {/* Transaction preview table */}
                <div className="max-h-[280px] overflow-y-auto rounded-lg border">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-card border-b">
                      <tr className="text-left text-xs text-muted-foreground">
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2">Description</th>
                        <th className="px-3 py-2 text-right">Amount</th>
                        <th className="px-3 py-2">Category</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previewRows.slice(0, 50).map((r, i) => (
                        <tr key={i} className="border-b last:border-0 hover:bg-muted/50">
                          <td className="px-3 py-1.5 text-xs text-muted-foreground whitespace-nowrap">
                            {r.date ? new Date(r.date).toLocaleDateString() : "—"}
                          </td>
                          <td className="px-3 py-1.5 truncate max-w-[200px]">{r.description}</td>
                          <td className={`px-3 py-1.5 text-right font-mono text-xs ${r.amount >= 0 ? "text-safe" : "text-risk"}`}>
                            {r.amount >= 0 ? "+" : ""}
                            {currency.symbol}
                            {Math.abs(r.amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="px-3 py-1.5 text-xs text-muted-foreground">{r.category}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {previewRows.length > 50 && (
                  <p className="text-xs text-muted-foreground text-center">
                    Showing first 50 of {previewRows.length} transactions
                  </p>
                )}

                <div className="flex justify-between pt-2">
                  <Button variant="outline" onClick={() => setStep("map")}>
                    <ArrowLeft className="h-4 w-4 mr-1" /> Back
                  </Button>
                  <Button onClick={handleImport} disabled={previewRows.length === 0}>
                    <Check className="h-4 w-4 mr-1" />
                    Import {previewRows.length} Transactions
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ── Helper: Column mapping select ──

function MappingSelect({
  label,
  hint,
  value,
  options,
  onChange,
}: {
  label: string;
  hint?: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-1">
      <label className="text-sm font-medium">
        {label}
        {hint && <span className="ml-1 text-xs text-muted-foreground font-normal">{hint}</span>}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
      >
        <option value="">— Select column —</option>
        {options.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>
    </div>
  );
}
