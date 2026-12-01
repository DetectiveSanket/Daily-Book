"use client";

import { useRef, useState } from "react";
import {
  FileText,
  Image as ImageIcon,
  Link2,
  Loader2,
  Paperclip,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
  deleteInboxAttachmentAction,
  updateInboxItemAction,
  uploadInboxAttachmentAction,
} from "@/lib/actions/inbox";
import { cn } from "@/lib/utils";
import type {
  InboxAttachment,
  InboxItemPriority,
  InboxItemRecord,
  InboxItemType,
} from "@/types/inbox";
import { INBOX_TYPE_OPTIONS } from "./inbox-constants";

interface InboxItemEditDialogProps {
  item: InboxItemRecord | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdated: (item: InboxItemRecord) => void;
}

export function InboxItemEditDialog({
  item,
  open,
  onOpenChange,
  onUpdated,
}: InboxItemEditDialogProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState(item?.title ?? "");
  const [content, setContent] = useState(item?.content ?? "");
  const [suggestedType, setSuggestedType] = useState<InboxItemType>(
    item?.suggestedType ?? "note"
  );
  const [priority, setPriority] = useState<InboxItemPriority | "">(
    item?.priority ?? ""
  );
  const [externalUrl, setExternalUrl] = useState(item?.externalUrl ?? "");
  const [attachments, setAttachments] = useState<InboxAttachment[]>(
    item?.attachments ?? []
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!item) return null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!item || isSaving) return;

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Title is required.");
      return;
    }

    setIsSaving(true);
    setError(null);

    const res = await updateInboxItemAction({
      id: item.id,
      title: trimmedTitle,
      content: content.trim(),
      suggestedType,
      priority: priority || null,
      externalUrl: externalUrl.trim() || null,
    });

    setIsSaving(false);

    if (!res.success || !res.data) {
      setError(res.error ?? "Unable to update item.");
      return;
    }

    onUpdated({
      ...res.data,
      attachments,
    });
    toast.success("Inbox item updated");
    onOpenChange(false);
  }

  async function handleUploadAttachment(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file || !item) return;

    setIsUploading(true);
    const formData = new FormData();
    formData.append("inboxItemId", item.id);
    formData.append("file", file);

    const res = await uploadInboxAttachmentAction(formData);
    setIsUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";

    if (!res.success || !res.data) {
      toast.error(res.error ?? "Failed to upload attachment.");
      return;
    }

    const nextAttachments = [...attachments, res.data];
    setAttachments(nextAttachments);
    onUpdated({
      ...item,
      title,
      content,
      suggestedType,
      priority: priority || null,
      externalUrl: externalUrl.trim() || null,
      attachments: nextAttachments,
    });
    toast.success("Attachment uploaded");
  }

  async function handleDeleteAttachment(attachmentId: string) {
    if (!item) return;
    const res = await deleteInboxAttachmentAction(attachmentId);
    if (!res.success) {
      toast.error(res.error ?? "Failed to remove attachment.");
      return;
    }

    const nextAttachments = attachments.filter((a) => a.id !== attachmentId);
    setAttachments(nextAttachments);
    onUpdated({
      ...item,
      attachments: nextAttachments,
    });
    toast.success("Attachment removed");
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg p-5">
        <DialogHeader>
          <DialogTitle>Edit Inbox Item</DialogTitle>
          <DialogDescription>
            Refine details, change type or priority, or manage attachments.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSave} className="space-y-4">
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

          <div className="space-y-1.5">
            <Label htmlFor="edit-inbox-title">
              Title <span className="text-destructive">*</span>
            </Label>
            <Input
              id="edit-inbox-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              disabled={isSaving}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-inbox-content">Details</Label>
            <textarea
              id="edit-inbox-content"
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              maxLength={5000}
              disabled={isSaving}
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="edit-inbox-priority">Priority</Label>
              <select
                id="edit-inbox-priority"
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value as InboxItemPriority | "")
                }
                disabled={isSaving}
                className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="">No priority</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-inbox-url" className="flex items-center gap-1">
                <Link2 className="h-3.5 w-3.5 text-muted-foreground" />
                External URL
              </Label>
              <Input
                id="edit-inbox-url"
                type="url"
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="https://..."
                maxLength={2000}
                disabled={isSaving}
              />
            </div>
          </div>

          {/* Attachments */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-medium text-muted-foreground">
                Attachments
              </Label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"
                onChange={handleUploadAttachment}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 gap-1.5 text-xs"
                disabled={isUploading}
                onClick={() => fileInputRef.current?.click()}
              >
                {isUploading ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Paperclip className="h-3 w-3" />
                )}
                Add file
              </Button>
            </div>

            {attachments.length > 0 && (
              <div className="space-y-1.5">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-2.5 py-1.5 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      {att.mimeType.startsWith("image/") ? (
                        <ImageIcon className="h-3.5 w-3.5 shrink-0 text-primary" />
                      ) : (
                        <FileText className="h-3.5 w-3.5 shrink-0 text-primary" />
                      )}
                      {att.signedUrl ? (
                        <a
                          href={att.signedUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="truncate font-medium text-foreground hover:text-primary hover:underline"
                        >
                          {att.fileName}
                        </a>
                      ) : (
                        <span className="truncate font-medium">
                          {att.fileName}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${att.fileName}`}
                      onClick={() => handleDeleteAttachment(att.id)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {error && (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSaving}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isSaving}>
              {isSaving && (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              )}
              Save changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
