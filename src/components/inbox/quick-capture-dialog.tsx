"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Link2,
  Loader2,
  Paperclip,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createInboxItemAction,
  uploadInboxAttachmentAction,
} from "@/lib/actions/inbox";
import { cn } from "@/lib/utils";
import type {
  InboxItemPriority,
  InboxItemRecord,
  InboxItemType,
} from "@/types/inbox";
import { INBOX_TYPE_OPTIONS } from "./inbox-constants";

interface QuickCaptureDialogProps {
  open: boolean;
  defaultType?: InboxItemType;
  onOpenChange: (open: boolean) => void;
  onCaptured?: (item: InboxItemRecord) => void;
}

export function QuickCaptureDialog({
  open,
  defaultType = "note",
  onOpenChange,
  onCaptured,
}: QuickCaptureDialogProps) {
  const router = useRouter();
  const titleInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [suggestedType, setSuggestedType] =
    useState<InboxItemType>(defaultType);
  const [priority, setPriority] = useState<InboxItemPriority | "">("");
  const [externalUrl, setExternalUrl] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => {
        titleInputRef.current?.focus();
      }, 40);
      return () => clearTimeout(timer);
    }
  }, [open]);

  function resetForm() {
    setTitle("");
    setContent("");
    setSuggestedType(defaultType);
    setPriority("");
    setExternalUrl("");
    setSelectedFile(null);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Please enter a title to capture.");
      titleInputRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    setError(null);

    const result = await createInboxItemAction({
      title: trimmedTitle,
      content: content.trim(),
      suggestedType,
      priority: priority || null,
      externalUrl: externalUrl.trim() || null,
    });

    if (!result.success || !result.data) {
      setError(result.error ?? "Unable to capture item.");
      setIsSubmitting(false);
      return;
    }

    let capturedItem = result.data;

    if (selectedFile) {
      const formData = new FormData();
      formData.append("inboxItemId", capturedItem.id);
      formData.append("file", selectedFile);
      const attRes = await uploadInboxAttachmentAction(formData);
      if (attRes.success && attRes.data) {
        capturedItem = {
          ...capturedItem,
          attachments: [attRes.data],
        };
      } else {
        toast.warning(
          attRes.error ??
            "Item saved, but the attachment could not be uploaded."
        );
      }
    }

    setIsSubmitting(false);
    onCaptured?.(capturedItem);
    resetForm();
    onOpenChange(false);
    router.refresh();

    toast.success("Captured to Inbox", {
      description: capturedItem.title,
      action: {
        label: "Open Inbox",
        onClick: () => router.push("/inbox"),
      },
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg p-5">
        <DialogHeader className="space-y-1">
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Sparkles className="h-4 w-4 text-primary" />
            Quick Capture
          </DialogTitle>
          <DialogDescription>
            Save a thought, task, link, or topic in seconds. Organize it later
            in your Inbox.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={handleSubmit}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              e.preventDefault();
              void handleSubmit(e as unknown as React.FormEvent);
            }
          }}
          className="space-y-4"
        >
          {/* Type Pills */}
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground">
              Type
            </Label>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
              {INBOX_TYPE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = suggestedType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setSuggestedType(opt.value)}
                    className={cn(
                      "flex flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2 text-[11px] font-medium transition-colors",
                      active
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{opt.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Title */}
          <div className="space-y-1.5">
            <Label htmlFor="qc-title">
              Title <span className="text-destructive">*</span>
            </Label>
            <Input
              id="qc-title"
              ref={titleInputRef}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                suggestedType === "task"
                  ? "e.g. Call dentist to reschedule"
                  : suggestedType === "learning"
                    ? "e.g. Explore Postgres partial indexes"
                    : suggestedType === "link"
                      ? "e.g. Great article on system design"
                      : suggestedType === "reminder"
                        ? "e.g. Renew passport before March"
                        : "Capture anything on your mind..."
              }
              maxLength={200}
              disabled={isSubmitting}
            />
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <Label htmlFor="qc-content">Details (optional)</Label>
            <textarea
              id="qc-content"
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Add context, notes, or key takeaways..."
              maxLength={5000}
              disabled={isSubmitting}
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
            />
          </div>

          {/* Priority + External URL */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="qc-priority">Priority (optional)</Label>
              <select
                id="qc-priority"
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value as InboxItemPriority | "")
                }
                disabled={isSubmitting}
                className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="">No priority</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="qc-url" className="flex items-center gap-1">
                <Link2 className="h-3.5 w-3.5 text-muted-foreground" />
                URL (optional)
              </Label>
              <Input
                id="qc-url"
                type="url"
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="https://..."
                maxLength={2000}
                disabled={isSubmitting}
              />
            </div>
          </div>

          {/* Optional Attachment */}
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground">
              Attachment (optional · Image or PDF, max 25 MB)
            </Label>
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  setSelectedFile(file);
                }}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                disabled={isSubmitting}
                onClick={() => fileInputRef.current?.click()}
              >
                <Paperclip className="h-3.5 w-3.5" />
                {selectedFile ? "Change file" : "Attach file"}
              </Button>
              {selectedFile && (
                <div className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-2.5 py-1 text-xs">
                  <span className="truncate">{selectedFile.name}</span>
                  <button
                    type="button"
                    aria-label="Remove attachment"
                    onClick={() => {
                      setSelectedFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {error && (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}

          <DialogFooter className="flex-row items-center justify-between gap-2 pt-1 sm:justify-between">
            <Link
              href="/inbox"
              onClick={() => onOpenChange(false)}
              className={buttonVariants({
                variant: "ghost",
                size: "sm",
                className: "gap-1 text-xs text-muted-foreground",
              })}
            >
              View Inbox
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSubmitting}
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSubmitting}
                className="gap-1.5"
              >
                {isSubmitting && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                Save to Inbox
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
