export type InboxItemType =
  | "task"
  | "idea"
  | "learning"
  | "link"
  | "note"
  | "reminder";

export type InboxItemPriority = "low" | "medium" | "high";

export type InboxItemStatus = "new" | "processed" | "archived";

export type InboxConvertedRecordType =
  | "task"
  | "learning_item"
  | "daily_activity"
  | "daily_note"
  | "milestone";

export type EndNoteInsertTarget =
  | "unplanned_activity"
  | "learning_note"
  | "unplanned_note"
  | "overall_summary"
  | "tomorrow_note";

export interface InboxAttachment {
  id: string;
  ownerRecordType: "inbox_item";
  ownerRecordId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storagePath: string;
  signedUrl: string | null;
  createdAt: string;
}

export interface InboxItemRecord {
  id: string;
  title: string;
  content: string;
  suggestedType: InboxItemType;
  priority: InboxItemPriority | null;
  externalUrl: string | null;
  status: InboxItemStatus;
  convertedRecordType: InboxConvertedRecordType | null;
  convertedRecordId: string | null;
  processedAt: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  attachments: InboxAttachment[];
}

export interface InboxDomainOption {
  id: string;
  name: string;
}

export interface InboxDashboardSeed {
  items: InboxItemRecord[];
  domains: InboxDomainOption[];
  persistenceReady: boolean;
  todayDate: string;
}

export interface InboxSummarySeed {
  unprocessedCount: number;
  recentItems: InboxItemRecord[];
}
