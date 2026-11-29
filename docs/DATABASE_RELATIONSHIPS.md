# Database Relationships & ER Diagram — Personal Growth OS (V1)

## Entity-Relationship Diagram

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "1:1"
  AUTH_USERS ||--|| USER_SETTINGS : "1:1"
  AUTH_USERS ||--o{ DAILY_NOTES : "owns"
  AUTH_USERS ||--o{ TASKS : "owns"
  AUTH_USERS ||--o{ RECURRENCE_RULES : "owns"
  AUTH_USERS ||--o{ DOMAINS : "owns"
  AUTH_USERS ||--o{ MILESTONES : "owns"
  AUTH_USERS ||--o{ INBOX_ITEMS : "owns"
  AUTH_USERS ||--o{ REMINDERS : "owns"
  AUTH_USERS ||--o{ ATTACHMENTS : "owns"

  DAILY_NOTES ||--o{ DAILY_ACTIVITIES : "contains"
  TASKS ||--o{ DAILY_ACTIVITIES : "scheduled as (optional)"
  RECURRENCE_RULES ||--o{ DAILY_ACTIVITIES : "generates"
  TASKS ||--o{ RECURRENCE_RULES : "template (optional)"
  DAILY_ACTIVITIES ||--o{ DAILY_ACTIVITIES : "carried_from_activity_id"

  TASKS ||--o{ TASK_HISTORY : "audits"
  DAILY_ACTIVITIES ||--o{ TASK_HISTORY : "references (optional)"

  DOMAINS ||--o{ CATEGORIES : "contains"
  CATEGORIES ||--o{ CATEGORIES : "parent_category_id"
  DOMAINS ||--o{ LEARNING_ITEMS : "categorizes"
  CATEGORIES ||--o{ LEARNING_ITEMS : "subcategorizes"
  LEARNING_ITEMS ||--o{ LEARNING_JOURNAL_ENTRIES : "logs"
  LEARNING_ITEMS ||--o{ LEARNING_REFERENCES : "links"

  MILESTONES ||--o{ MILESTONE_TASKS : "links"
  TASKS ||--o{ MILESTONE_TASKS : "contributes to"
  MILESTONES ||--o{ MILESTONE_LEARNING_ITEMS : "links"
  LEARNING_ITEMS ||--o{ MILESTONE_LEARNING_ITEMS : "contributes to"
```

## Key Relationship Explanations

1. **`daily_notes` ↔ `daily_activities` (1:N)**: Every daily activity belongs to one `daily_note` for a specific `(user_id, local_date)`.
2. **`tasks` ↔ `daily_activities` (1:N optional)**: Planned activities link to a canonical `task_id` so the same task can appear across dates (carry-forward) without duplicating the canonical `tasks` row. Unplanned activities leave `task_id` `NULL` and record what actually happened during the day independently.
3. **`daily_activities` → `task_history` (Audit)**: Every postponement, carry-forward, status change, or completion writes an immutable-style event row in `task_history` with `from_date`, `to_date`, `previous_status`, `new_status`, and `reason`.
4. **`recurrence_rules` → `daily_activities` (1:N)**: Recurrence definitions stay separate from generated occurrences; `occurrence_key` prevents duplicate generation for the same schedule date.
5. **`domains` → `categories` → `learning_items` → `learning_journal_entries` / `learning_references`**: Supports custom domains, arbitrary nested categories (`parent_category_id`), frictionless capture (nullable `domain_id`/`category_id`), multiple dated journal entries, and external URLs.
6. **`milestones` ↔ `tasks` and `learning_items` (M:N)**: Joined via `milestone_tasks` and `milestone_learning_items`, both scoped with `user_id` and unique pairs.
