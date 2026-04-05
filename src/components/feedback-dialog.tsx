"use client";

import { useState, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CheckCircle2, Loader2, Paperclip, X } from "lucide-react";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ACCEPTED_TYPES = "image/png,image/jpeg,image/gif,image/webp,application/pdf";

const TYPES = [
  { value: "bug", label: "🐛 Bug Report" },
  { value: "feature", label: "💡 Feature Request" },
  { value: "question", label: "❓ Question" },
  { value: "other", label: "💬 Other" },
] as const;

type FeedbackType = (typeof TYPES)[number]["value"];

interface FeedbackDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function FeedbackDialog({ open, onOpenChange }: FeedbackDialogProps) {
  const [type, setType] = useState<FeedbackType>("bug");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [email, setEmail] = useState("");
  const [attachment, setAttachment] = useState<{ name: string; data: string; type: string } | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [issueNumber, setIssueNumber] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  function reset() {
    setType("bug");
    setTitle("");
    setDescription("");
    setEmail("");
    setAttachment(null);
    setStatus("idle");
    setIssueNumber(null);
    setErrorMsg("");
    if (fileRef.current) fileRef.current.value = "";
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE_SIZE) {
      setErrorMsg("File must be under 5 MB");
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = (reader.result as string).split(",")[1];
      setAttachment({ name: file.name, data: base64, type: file.type });
      setErrorMsg("");
    };
    reader.readAsDataURL(file);
  }

  function handleClose(value: boolean) {
    if (!value) reset();
    onOpenChange(value);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;

    setStatus("loading");
    setErrorMsg("");

    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          title: title.trim(),
          description: description.trim(),
          email: email.trim() || undefined,
          attachment: attachment || undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Something went wrong");
      }

      const data = await res.json();
      setIssueNumber(data.issueNumber);
      setStatus("success");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not submit feedback");
      setStatus("error");
    }
  }

  if (status === "success") {
    return (
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="sm:max-w-[400px]">
          <div className="flex flex-col items-center text-center py-6 space-y-4">
            <div className="h-12 w-12 rounded-full bg-safe/10 flex items-center justify-center">
              <CheckCircle2 className="h-6 w-6 text-safe" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-semibold">Thank you!</h3>
              <p className="text-sm text-muted-foreground">
                Your feedback has been submitted{issueNumber ? ` as issue #${issueNumber}` : ""}.
              </p>
            </div>
            <Button variant="outline" onClick={() => handleClose(false)}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle>Send Feedback</DialogTitle>
          <DialogDescription>
            Report a bug, request a feature, or ask a question. We&apos;ll get back to you.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          {/* Type selector */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Type</label>
            <div className="grid grid-cols-4 gap-2">
              {TYPES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setType(t.value)}
                  className={`text-xs rounded-lg border px-2 py-2 transition-colors ${
                    type === t.value
                      ? "border-primary bg-primary/10 text-primary font-medium"
                      : "border-border hover:bg-accent text-muted-foreground"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Title */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">
              Title <span className="text-risk">*</span>
            </label>
            <Input
              placeholder="Brief summary of your feedback"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              maxLength={100}
              autoFocus
            />
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">
              Description <span className="text-risk">*</span>
            </label>
            <Textarea
              placeholder="Describe in detail..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              rows={4}
              maxLength={2000}
            />
          </div>

          {/* Email */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">
              Email{" "}
              <span className="text-muted-foreground text-xs">(optional — for follow-up)</span>
            </label>
            <Input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          {/* Attachment */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">
              Attachment{" "}
              <span className="text-muted-foreground text-xs">(optional — screenshot or file, max 5 MB)</span>
            </label>
            <input
              ref={fileRef}
              type="file"
              accept={ACCEPTED_TYPES}
              onChange={handleFile}
              className="hidden"
            />
            {attachment ? (
              <div className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
                <Paperclip className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span className="truncate flex-1 text-muted-foreground">{attachment.name}</span>
                <button
                  type="button"
                  onClick={() => { setAttachment(null); if (fileRef.current) fileRef.current.value = ""; }}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full text-muted-foreground"
                onClick={() => fileRef.current?.click()}
              >
                <Paperclip className="h-3.5 w-3.5 mr-2" />
                Attach a file
              </Button>
            )}
          </div>

          {/* Error */}
          {status === "error" && (
            <p className="text-xs text-risk">{errorMsg}</p>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => handleClose(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={status === "loading" || !title.trim() || !description.trim()}>
              {status === "loading" ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Submitting…
                </>
              ) : (
                "Submit Feedback"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
