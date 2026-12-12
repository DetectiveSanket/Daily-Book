export const TOOL_VAULT_KINDS = [
  "tool",
  "github_repo",
  "website",
  "channel",
  "library",
  "ai_model",
  "other",
] as const;

export type ToolVaultKind = (typeof TOOL_VAULT_KINDS)[number];

export const TOOL_VAULT_PRICING_OPTIONS = [
  "open_source",
  "free",
  "freemium",
  "paid",
] as const;

export type ToolVaultPricing = (typeof TOOL_VAULT_PRICING_OPTIONS)[number];

export const TOOL_VAULT_TRY_STATUSES = ["saved", "tried", "using"] as const;

export type ToolVaultTryStatus = (typeof TOOL_VAULT_TRY_STATUSES)[number];

export const TOOL_VAULT_KIND_LABELS: Record<ToolVaultKind, string> = {
  tool: "Tool / Software",
  github_repo: "GitHub Repo",
  website: "Website / Platform",
  channel: "Channel / Creator",
  library: "Library / Stack",
  ai_model: "AI / Model",
  other: "Other",
};

export const TOOL_VAULT_PRICING_LABELS: Record<ToolVaultPricing, string> = {
  open_source: "Open Source",
  free: "Free",
  freemium: "Freemium",
  paid: "Paid",
};

export const TOOL_VAULT_TRY_STATUS_LABELS: Record<ToolVaultTryStatus, string> =
  {
    saved: "Saved to Remember",
    tried: "Tried It",
    using: "In My Stack",
  };

export interface ToolVaultItemRecord {
  id: string;
  userId: string;
  domainId: string | null;
  categoryId: string | null;
  name: string;
  description: string;
  resourceKind: ToolVaultKind;
  url: string | null;
  useCases: string;
  discoveredFrom: string;
  pricing: ToolVaultPricing | null;
  tags: string[];
  tryStatus: ToolVaultTryStatus;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}
