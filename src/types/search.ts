export type SearchModule =
  | "all"
  | "tasks"
  | "end_notes"
  | "learning"
  | "inbox"
  | "milestones";

export type SearchableModule = Exclude<SearchModule, "all">;

export type SearchRecordKind =
  | "task"
  | "daily_activity"
  | "daily_note"
  | "learning_item"
  | "learning_journal_entry"
  | "tool_vault_item"
  | "inbox_item"
  | "milestone";

export interface SearchResultItem {
  id: string;
  module: SearchableModule;
  kind: SearchRecordKind;
  title: string;
  snippet: string;
  status: string | null;
  priority: string | null;
  date: string | null;
  updatedAt: string;
  href: string;
  meta?: {
    category?: string | null;
    activityKind?: string | null;
    mood?: string | null;
    dayRating?: number | null;
    suggestedType?: string | null;
    learningItemId?: string | null;
  };
}

export interface SearchFilterParams {
  query: string;
  module: SearchModule;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
  limit: number;
  offset: number;
}

export interface SearchResponse {
  query: string;
  module: SearchModule;
  results: SearchResultItem[];
  totalCount: number;
  moduleCounts: Record<SearchableModule, number>;
  hasMore: boolean;
  nextOffset: number | null;
}
