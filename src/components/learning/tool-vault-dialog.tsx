"use client";

import { useState } from "react";
import { Loader2, Sparkles, Star } from "lucide-react";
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
  createToolVaultItemAction,
  updateToolVaultItemAction,
} from "@/lib/actions/tool-vault";
import { cn } from "@/lib/utils";
import type { CategoryRecord, DomainRecord } from "@/types/learning";
import {
  TOOL_VAULT_KINDS,
  TOOL_VAULT_KIND_LABELS,
  TOOL_VAULT_PRICING_LABELS,
  TOOL_VAULT_PRICING_OPTIONS,
  TOOL_VAULT_TRY_STATUSES,
  TOOL_VAULT_TRY_STATUS_LABELS,
  type ToolVaultItemRecord,
  type ToolVaultKind,
  type ToolVaultPricing,
  type ToolVaultTryStatus,
} from "@/types/tool-vault";

const TEXTAREA_CLASS =
  "min-h-[82px] w-full rounded-xl border border-input bg-background px-3 py-2 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/70 outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 resize-y";

export function ToolVaultDialog({
  open,
  item = null,
  initialDraft,
  domains = [],
  categories = [],
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  item?: ToolVaultItemRecord | null;
  initialDraft?: {
    name?: string;
    description?: string;
    url?: string;
  };
  domains?: DomainRecord[];
  categories?: CategoryRecord[];
  onOpenChange: (open: boolean) => void;
  onSaved?: (saved: ToolVaultItemRecord, isEdit: boolean) => void;
}) {
  const isEdit = Boolean(item);

  const [name, setName] = useState(item?.name ?? initialDraft?.name ?? "");
  const [description, setDescription] = useState(
    item?.description ?? initialDraft?.description ?? ""
  );
  const [resourceKind, setResourceKind] = useState<"auto" | ToolVaultKind>(
    item ? item.resourceKind : "auto"
  );
  const [url, setUrl] = useState(item?.url ?? initialDraft?.url ?? "");
  const [useCases, setUseCases] = useState(item?.useCases ?? "");
  const [discoveredFrom, setDiscoveredFrom] = useState(
    item?.discoveredFrom ?? ""
  );
  const [pricing, setPricing] = useState<"" | ToolVaultPricing>(
    item?.pricing ?? ""
  );
  const [tagsText, setTagsText] = useState(item?.tags.join(", ") ?? "");
  const [tryStatus, setTryStatus] = useState<ToolVaultTryStatus>(
    item?.tryStatus ?? "saved"
  );
  const [isFavorite, setIsFavorite] = useState<boolean>(
    item?.isFavorite ?? false
  );
  const [domainId, setDomainId] = useState<string>(item?.domainId ?? "");
  const [categoryId, setCategoryId] = useState<string>(item?.categoryId ?? "");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const filteredCategories = domainId
    ? categories.filter((c) => c.domainId === domainId)
    : [];

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!name.trim() || !description.trim()) {
      toast.error("Name and description are required.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (item) {
        const res = await updateToolVaultItemAction({
          id: item.id,
          name: name.trim(),
          description: description.trim(),
          resourceKind:
            resourceKind === "auto" ? item.resourceKind : resourceKind,
          url: url.trim() || null,
          useCases: useCases.trim(),
          discoveredFrom: discoveredFrom.trim(),
          pricing: pricing || null,
          tags: tagsText,
          tryStatus,
          isFavorite,
          domainId: domainId || null,
          categoryId: domainId && categoryId ? categoryId : null,
        });

        if (!res.success || !res.data) {
          toast.error(res.error ?? "Unable to update vault item.");
          return;
        }

        toast.success(`Updated "${res.data.name}"`);
        onSaved?.(res.data, true);
        onOpenChange(false);
      } else {
        const res = await createToolVaultItemAction({
          name: name.trim(),
          description: description.trim(),
          resourceKind: resourceKind === "auto" ? undefined : resourceKind,
          url: url.trim() || null,
          useCases: useCases.trim(),
          discoveredFrom: discoveredFrom.trim(),
          pricing: pricing ? pricing : undefined,
          tags: tagsText,
          tryStatus,
          isFavorite,
          domainId: domainId || null,
          categoryId: domainId && categoryId ? categoryId : null,
        });

        if (!res.success || !res.data) {
          toast.error(res.error ?? "Unable to save to Tool Vault.");
          return;
        }

        toast.success(`Saved "${res.data.name}" to Tool Vault`);
        onSaved?.(res.data, false);
        onOpenChange(false);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            {isEdit ? "Edit Vault Resource" : "Save to Tech & Tool Vault"}
          </DialogTitle>
          <DialogDescription>
            Save any software, GitHub repo, website, AI platform, or channel so
            you can instantly find it later. Only Name and Description are
            required.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <div className="space-y-1.5">
              <Label htmlFor="vault-name">
                Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="vault-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Omniwise, Wise Studio, Fireship, Shadcn UI"
                autoFocus
                required
                maxLength={140}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Pin / Favorite</Label>
              <Button
                type="button"
                variant={isFavorite ? "secondary" : "outline"}
                onClick={() => setIsFavorite((v) => !v)}
                className={cn(
                  "h-9 w-full gap-1.5",
                  isFavorite && "border-amber-500/40 text-amber-600 dark:text-amber-400"
                )}
              >
                <Star
                  className={cn("h-4 w-4", isFavorite && "fill-current")}
                />
                {isFavorite ? "Starred" : "Star"}
              </Button>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="vault-desc">
              What is it? (Description){" "}
              <span className="text-destructive">*</span>
            </Label>
            <textarea
              id="vault-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g., Open-source GitHub repo that helps clone your voice with minimal audio samples."
              className={TEXTAREA_CLASS}
              required
              maxLength={2000}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="vault-url">URL / Link (optional)</Label>
              <Input
                id="vault-url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="e.g., https://github.com/org/repo"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="vault-kind">Type (optional)</Label>
              <select
                id="vault-kind"
                value={resourceKind}
                onChange={(e) =>
                  setResourceKind(e.target.value as "auto" | ToolVaultKind)
                }
                className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {!isEdit && (
                  <option value="auto">Auto-detect from URL / text</option>
                )}
                {TOOL_VAULT_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {TOOL_VAULT_KIND_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="vault-use-cases">
              Future Use Cases — How can I use this? (optional)
            </Label>
            <Input
              id="vault-use-cases"
              value={useCases}
              onChange={(e) => setUseCases(e.target.value)}
              placeholder="e.g., Voiceover for product demos, local TTS pipeline, Hindi/English narration"
              maxLength={2000}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="vault-pricing">Pricing / License (optional)</Label>
              <select
                id="vault-pricing"
                value={pricing}
                onChange={(e) =>
                  setPricing(e.target.value as "" | ToolVaultPricing)
                }
                className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">Auto / Unspecified</option>
                {TOOL_VAULT_PRICING_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    {TOOL_VAULT_PRICING_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="vault-status">My Status (optional)</Label>
              <select
                id="vault-status"
                value={tryStatus}
                onChange={(e) =>
                  setTryStatus(e.target.value as ToolVaultTryStatus)
                }
                className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {TOOL_VAULT_TRY_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {TOOL_VAULT_TRY_STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="vault-source">Where Found (optional)</Label>
              <Input
                id="vault-source"
                value={discoveredFrom}
                onChange={(e) => setDiscoveredFrom(e.target.value)}
                placeholder="e.g., YouTube, X, GitHub"
                maxLength={200}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="vault-tags">
              Tags / Tech Stack (optional, comma-separated)
            </Label>
            <Input
              id="vault-tags"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="e.g., voice-ai, python, open-source, audio"
            />
          </div>

          {domains.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="vault-domain">Domain (optional)</Label>
                <select
                  id="vault-domain"
                  value={domainId}
                  onChange={(e) => {
                    setDomainId(e.target.value);
                    setCategoryId("");
                  }}
                  className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="">No specific domain</option>
                  {domains.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              {domainId && filteredCategories.length > 0 && (
                <div className="space-y-1.5">
                  <Label htmlFor="vault-category">Category (optional)</Label>
                  <select
                    id="vault-category"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="">No specific category</option>
                    {filteredCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || !name.trim() || !description.trim()}
            >
              {isSubmitting && (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              )}
              {isEdit ? "Save Changes" : "Save to Tool Vault"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
