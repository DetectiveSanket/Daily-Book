# Personal Growth OS — Project Specification

> **Document:** `project.md`  
> **Version:** 1.0  
> **Status:** Product scope agreed; UI/UX and technical architecture pending  
> **Product type:** Single-user personal productivity, learning, and self-improvement application  
> **Primary user:** The individual using the application to plan, record, learn, and review personal progress

---

## 1. Project Overview

**Personal Growth OS** is a personal workspace that brings daily planning, end-of-day reflection, task management, learning capture, personal milestones, analytics, and reports into one connected application.

It is not intended to be only a note-taking application or only a task manager. Its purpose is to help the user turn intentions into actions, preserve what happened, capture what was learned, and use that history to make better plans.

### Product loop

**Plan → Execute → Learn → Reflect → Analyze → Improve**

### Main outcomes

1. Create a reliable daily planning and reflection habit.
2. Keep completed, pending, postponed, and future activities in one system.
3. Carry unfinished work into a future daily plan without losing its history or creating unrelated duplicate tasks.
4. Capture things to learn or explore before they are forgotten.
5. Organize learning by domain, category, priority, and status.
6. Connect daily tasks and learning activities to longer-term personal milestones.
7. Show useful progress information through analytics and readable reports.
8. Keep the user's records searchable, exportable, and recoverable.

## 2. Product Principles

- **Capture first, organize later:** The user must be able to quickly record an idea without deciding its final category immediately.
- **One source of truth:** A task or learning item should have one canonical record. Daily views should reference that record rather than create unrelated copies.
- **History matters:** Rescheduling, postponement, status changes, and completion dates should be traceable.
- **Status and priority are different:** Priority expresses importance; status expresses current state.
- **Useful, not judgmental:** Analytics should reveal patterns without treating task count or a daily score as a complete measure of personal worth or productivity.
- **Customizable, but not complicated:** Built-in sections and categories should work immediately; users can customize them when needed.
- **User owns their data:** Export and restore are product requirements, not optional polish.
- **Build the reliable core before adding AI:** The V1 product must be useful without AI-generated content or recommendations.

## 3. Target User and Usage Context

The first release is designed for one person. It is intended primarily for desktop use, while the interface should remain usable on smaller screens.

Typical usage:

- **Morning:** Open today's plan, review carried-forward items, and choose the day's most important focus tasks.
- **During the day:** Add tasks, learning ideas, observations, and reminders through Quick Capture or the relevant module.
- **Evening:** Update task statuses, write the daily summary, reflect on the day, and prepare tomorrow's plan.
- **Weekly/monthly:** Review analytics and generate reports to understand progress and recurring problems.

Multi-user collaboration, team workspaces, and social features are not required.

## 4. Navigation and Application Structure

The application uses a **persistent vertical navigation sidebar**. It should make the four primary modules easy to reach and expose shared tools such as Quick Capture and Search.

### Primary modules

1. **END Note** — daily planning, daily reflection, and task follow-through.
2. **Learning / Exploration** — capture and organize topics, learning notes, and references.
3. **Analytics** — visual metrics and trends calculated from saved records.
4. **Reports** — readable daily, weekly, and monthly reviews generated from saved records.

### Shared application tools

- Quick Capture / Inbox
- Global Search
- Personal Milestones
- Reminders and Notifications
- Settings
- Backup and Export

These may appear as direct sidebar destinations, global actions, or both, depending on the UI design. Their underlying functionality must be available throughout the application where appropriate.

## 5. Feature Scope at a Glance

### Included in V1

| Area | V1 scope |
|---|---|
| END Note | Daily plan, daily reflection, generated daily entry, custom sections, task management, carry-forward, Tomorrow's Focus, daily rating |
| Learning / Exploration | Quick capture, domains, categories, learning cards, status, priority, learning journal, references |
| Analytics | Daily, weekly, and monthly metrics and charts |
| Reports | Daily, weekly, and monthly generated reports and export |
| Quick Capture / Inbox | Capture tasks, learning ideas, notes, and observations before sorting |
| Smart Postponement History | Preserve original dates, reschedule events, reasons, and postponement counts |
| Search Everything | Search across daily entries, tasks, learning records, journal notes, categories, and milestones |
| Backup and Export | Full backup, data export, validation, and restore |
| Recurring Tasks | Recurrence rules and generated task occurrences |
| Reminders and Notifications | Configurable reminders, in-app notification history, and supported browser notifications |
| Personal Milestones | Larger goals linked to relevant tasks and learning items |
| Reliability | Autosave/draft recovery, archive/restore, date/timezone handling, and data validation |

### Not included in V1

- AI chatbot or AI assistant.
- AI-generated productivity analysis or learning recommendations.
- Voice transcription and voice-first capture.
- External calendar integrations and calendar two-way synchronization.
- Pomodoro timer and detailed time tracking.
- Social feeds, collaboration, or multi-user workspaces.
- Complex gamification, points, badges, or leaderboards.
- Full infinite whiteboard / graph-canvas editor.
- Native mobile applications. Responsive web experience is sufficient initially.

These exclusions are deliberate scope controls, not forgotten requirements.

## 6. Detailed Feature Requirements

# 6.1 END Note — Daily Planning and Reflection

END Note is the central daily workflow. It combines planning before or during the day with reflection at the end of the day.

### 6.1.1 Daily entry creation

- Provide one daily entry per user-local calendar date.
- Create the entry automatically when the user first opens that date, or through an equivalent reliable daily-entry creation process.
- Entry creation must be idempotent: opening or refreshing the same date must not create multiple entries.
- Show the day name and date in the heading.
- Select a motivational slogan from a built-in collection. The user can replace or edit it. AI-generated slogans are not required in V1.
- Allow a daily summary and optional reflection fields.
- Support draft and saved states, with reliable autosave or draft recovery.
- Allow the user to revisit and edit previous daily entries.

### 6.1.2 Daily planning section

The user can record:

- Things to do today.
- Important priorities.
- One to three items for **Tomorrow's Focus** when preparing the next day.
- Tasks carried forward from earlier dates.
- Additional tasks and custom sections.

The user should be able to create a task from the daily plan without leaving the entry.

### 6.1.3 End-of-day reflection section

The entry should support:

- Overall summary of the day.
- What I accomplished.
- What is still pending.
- What went well.
- Challenges or blockers.
- What I learned today.
- What I planned but did not complete.
- What I want to do tomorrow or later.
- Optional day rating (for example, 1–5 or an emoji scale).
- Optional mood/energy reflection.

The exact prompts and their presentation are UI decisions. The data model should allow built-in and custom sections.

### 6.1.4 Task cards and task actions

Each task should support:

| Field | Purpose |
|---|---|
| Title | Short task description |
| Details | Optional longer description |
| Status | Pending, In Progress, Blocked, Completed, Deferred, or Cancelled |
| Priority | Low, Medium, or High |
| Planned date | Date the task is scheduled for |
| Due date | Optional deadline, distinct from planned date |
| Section | Daily section in which it appears |
| Notes | Additional context or outcome |
| Created/updated timestamps | Audit and sorting |

Available actions:

- Add task.
- Edit task.
- Change status.
- Change priority.
- Mark completed.
- Reschedule/postpone.
- Add a postponement reason.
- Move task between sections.
- Archive or delete with confirmation.

**Recommended distinction:** `Deferred` records that the task was deliberately moved to another date. `Pending` means it remains unfinished. A task can be high priority while pending, in progress, or blocked.

### 6.1.5 Custom daily sections

- Provide useful built-in sections, such as Accomplishments, Pending, Today's Plan, Tomorrow's Focus, and Carried Forward.
- Allow the user to add, rename, reorder, and archive custom sections.
- A custom section may contain task cards or free-text notes, depending on its type.
- New sections should use the same task actions when they contain tasks.
- Do not create a separate task system for every custom section.

### 6.1.6 Automatic carry-forward

This is a core behavior and must be implemented with task history, not by copying text into a new task.

Rules:

1. Completed and cancelled task occurrences do not carry forward.
2. Unfinished tasks scheduled for a past date should appear in the next relevant daily plan according to the carry-forward rules.
3. A task deliberately postponed to a future date should appear on that scheduled date, not on every intervening date.
4. The same underlying task retains its identity.
5. The previous dated occurrence remains available in history and shows that it was left unfinished or carried forward.
6. Each carry-forward or postponement event records its from-date, to-date, timestamp, and optional reason.
7. Opening or refreshing tomorrow's entry must not create duplicate carry-forward occurrences.
8. The user can complete, reschedule, defer, cancel, or archive a carried-forward task.
9. Blocked tasks should be clearly surfaced for a decision; the user should not lose them silently.

**Implementation model:** Keep a canonical Task record, dated TaskOccurrence records, and TaskEvent history. A carry-forward creates or schedules a linked occurrence for a later date while retaining the previous occurrence and its history. It must not create a completely unrelated Task record.

### 6.1.7 Tomorrow's Focus

- Let the user select one to three important tasks for the next day.
- Focus selections should link to existing task records/occurrences where possible.
- Creating a focus selection must not duplicate the underlying task.
- Tomorrow's Focus should be visible at the top of the next day's plan.
- A focus item remains editable and can be changed if plans change.

### 6.1.8 Daily completion and reflection status

A daily entry may have a lifecycle such as Draft, In Progress, and Reviewed/Closed. Closing a day should not lock the entry permanently; the user may reopen and correct it. A closed day is useful for determining reflection consistency, not for preventing edits.

# 6.2 Learning / Exploration

This module is a structured learning backlog and personal learning journal. It supports both quick, unstructured capture and organized learning plans.

### 6.2.1 Quick learning capture

Capture an idea with as little friction as possible. Initially, the item may have only a title and creation date. Domain, category, priority, and target date can be added later.

Examples:

- Learn microservices architecture.
- Explore AWS networking.
- Understand the architecture of a current project.
- Improve spoken English.
- Research a non-technical topic.

### 6.2.2 Domains and categories

Support user-managed domains and nested categories/subcategories.

Example hierarchy:

- Engineering
  - Frontend
    - React
    - Next.js
  - Backend
    - Node.js
    - Microservices
- AI / Machine Learning
  - LLMs
  - RAG
  - AI Agents
- Cloud and DevOps
  - AWS
  - Docker
  - CI/CD
- Communication
  - Speaking
  - Writing
- Personal Development
- Daily Life

This hierarchy is only an example. Users can create, rename, reorder, and archive their own domains and categories.

### 6.2.3 Learning item fields

| Field | Purpose |
|---|---|
| Title | What the user wants to learn or explore |
| Description | Why it matters or what should be understood |
| Domain/category | Organization |
| Priority | Low, Medium, High |
| Status | Pending, In Progress, Completed, On Hold |
| Recommended flag | Separate boolean/tag, not a status |
| Target date | Optional intended date |
| References | Links to documentation, articles, videos, or other resources |
| Created/updated timestamps | History and sorting |

### 6.2.4 Learning journal

- Allow multiple dated notes/observations on one learning item.
- Record what the user understood, tested, built, or still finds confusing.
- Preserve previous journal entries when the learning item is edited or marked complete.
- Allow a learning item to remain completed while its journal remains readable.

### 6.2.5 Views and filtering

Provide filters/views for:

- All learning items.
- Pending.
- In Progress.
- Completed.
- On Hold.
- Recommended.
- High Priority.
- Recently Added.
- Domain/category.

V1 should provide list and grouped-card views. A full infinite canvas, graph editor, or freeform node-and-connector workspace is not part of V1. The original canvas-style idea is therefore acknowledged but deferred; the category hierarchy and grouped cards cover the immediate organizational need.

### 6.2.6 Learning item actions

- Create, edit, archive, and delete with confirmation.
- Change status and priority independently.
- Add or remove references.
- Add journal observations.
- Move between categories.
- Link to a milestone.

# 6.3 Quick Capture / Inbox

Quick Capture is a global entry point available from the main application shell and, where useful, inside each module.

### Supported capture types

- Task.
- Learning idea.
- General note/observation.
- Reminder candidate.

### Inbox workflow

1. User captures a title and optional details.
2. The item is saved immediately as an Inbox item.
3. User later chooses its destination/type.
4. The application converts it to or links it with the appropriate canonical record.
5. The Inbox item is marked processed or archived.

Do not create a second task or learning item if the Inbox item has already been converted. Preserve capture time and original text where practical.

# 6.4 Smart Postponement History

The application must track task movement over time.

For each postponement/reschedule event, store:

- Task and occurrence identifiers.
- Previous scheduled date.
- New scheduled date.
- Event timestamp.
- Optional reason.
- Actor (the single user in V1; field can be omitted until multi-user support is needed).

Display:

- Number of postponements.
- Original planned date.
- Current planned date.
- Previous scheduled dates.
- Recent postponement reason, when provided.

Use neutral language such as “postponed 3 times,” not guilt-inducing messages. Analytics can identify frequently postponed work, but should not automatically label the user as unproductive.

# 6.5 Personal Milestones

Milestones represent larger personal or professional outcomes.

Examples:

- Complete a full-stack project.
- Learn microservices architecture.
- Improve communication skills.
- Complete a learning roadmap.

Each milestone should support:

- Title and description.
- Start date and target date.
- Status: Not Started, In Progress, Completed, On Hold, or Cancelled.
- Priority.
- Optional progress note.
- Linked tasks.
- Linked learning items.
- Created/updated timestamps.

V1 progress should be derived primarily from linked work items or explicitly updated by the user. Do not invent a percentage from unrelated task counts. The UI should make the progress calculation understandable.

# 6.6 Recurring Tasks

Recurring tasks need a recurrence definition separate from the dated task occurrences they generate.

### Supported recurrence patterns

- Daily.
- Weekly (including selected weekdays).
- Monthly.
- Yearly.
- Custom interval where practical.

### Required behavior

- Store recurrence rule, start date, optional end date, and the relevant timezone.
- Generate dated occurrences from the rule.
- Make occurrence generation idempotent so the same scheduled occurrence is not generated twice.
- Each occurrence has its own status and completion date.
- Editing a recurrence rule should clearly define whether changes affect future occurrences only; past occurrences must remain unchanged.
- Pausing or ending a recurrence must stop future generation without deleting historical occurrences.
- Handle daylight-saving/timezone boundaries where applicable.
- Define how unfinished recurring occurrences interact with the next recurrence. Do not silently merge or duplicate separate scheduled occurrences.

# 6.7 Reminders and Notifications

### Reminder use cases

- Morning planning reminder.
- End-of-day reflection reminder.
- Task deadline reminder.
- Scheduled task reminder.
- Recurring task reminder.
- Learning activity reminder.

### Requirements

- Users can create, edit, pause, and delete reminders.
- Store due/scheduled time with timezone information.
- Support in-app notification history.
- Support browser notifications where the browser and user permission allow them.
- Respect notification permission and preference settings.
- Prevent duplicate delivery for the same reminder occurrence.
- A reminder is not the task itself; completing a task should cancel or resolve its future reminders according to the reminder rule.
- Email, SMS, WhatsApp, and location-based notifications are not required in V1.

# 6.8 Search Everything

Provide one global search across:

- Daily entry titles, summaries, and reflection text.
- Tasks and task notes.
- Task history/reasons where appropriate.
- Learning item titles and descriptions.
- Learning journal entries.
- Domains and categories.
- Milestones.
- Inbox items until processed or archived.

Search should support type, status, priority, date range, and domain/category filters where relevant. Results should link to the original record. Start with the database's native search/full-text capabilities; a separate search service is not necessary for the initial single-user scale.

# 6.9 Analytics

Analytics are calculated from saved records. Users should not manually re-enter counts already available in the application.

### Daily analytics

- Tasks planned for the date.
- Completed tasks.
- Pending/in-progress/blocked tasks.
- Postponed tasks.
- Completion rate with a clearly defined denominator.
- Daily entry/reflection completion.
- Optional daily rating.
- Learning activity recorded that day.

### Weekly analytics

- Completed tasks during the selected week.
- Pending and postponed workload.
- Daily completion trend.
- Daily entry consistency.
- Learning items progressed or completed.
- Frequently postponed tasks.
- Most active day according to explicitly stated metrics.
- Comparison with the previous week.

### Monthly analytics

- Monthly task completion trend.
- Learning progress.
- Milestone progress.
- Postponement patterns.
- Daily reflection consistency.
- Comparison with the previous month.

### Analytics rules

- Use the user's configured timezone to determine day/week/month boundaries.
- Exclude cancelled tasks from completion-rate denominators.
- Do not count future tasks as overdue or pending for a past date.
- Distinguish task occurrences from unique task definitions.
- Avoid presenting raw task volume as a complete productivity score.
- Show empty states when there is insufficient data.
- Make metric definitions available in the UI or supporting documentation.

# 6.10 Reports

Reports are separate from Analytics.

- **Analytics:** interactive charts, totals, comparisons, and trends.
- **Reports:** readable summaries of what happened during a period and what needs attention.

### Daily report

- Daily summary.
- Planned and completed tasks.
- Pending and postponed tasks.
- Learning activity.
- Reflection and day rating, if supplied.
- Tomorrow's focus/plan.

### Weekly report

- Achievements.
- Task completion and unfinished work.
- Learning activities.
- Repeatedly postponed items.
- Milestone updates.
- Observations and next week's priorities.

### Monthly report

- Monthly achievements.
- Task and learning trends.
- Milestone progress.
- Repeated postponement patterns.
- Reflection consistency.
- Next month's priorities.

Reports should be generated from stored data for the selected date range. V1 export formats should include a full machine-readable backup plus practical human-readable exports such as Markdown/CSV and PDF where implementation libraries support them reliably.

# 6.11 Backup, Export, and Restore

This is a V1 requirement because the application will hold personal history.

### Export

- Export all core records in a versioned JSON backup format.
- Export suitable tables/collections to CSV.
- Export daily entries and learning notes to Markdown where practical.
- Export generated reports as PDF or another stable readable format.
- Include schema/version metadata and export timestamp.

### Restore

- Validate backup file structure and version before modifying existing data.
- Show a clear confirmation and explain whether restore will merge or replace data.
- Prefer a safe restore workflow that creates a pre-restore backup.
- Prevent partial restore from silently corrupting data.
- Report validation errors clearly.

Cloud-provider backups alone are not a replacement for a user-accessible export.

# 6.12 Settings and Personalization

V1 settings should include:

- User-local timezone.
- Date format and week-start preference.
- Theme preference, if supported by UI design.
- Daily planning reminder time.
- End-of-day reminder time.
- Notification permissions/preferences.
- Default daily sections and slogan preferences.
- Manage domains and categories.
- Backup/export/restore access.

The application must not hardcode a single timezone. Use the configured timezone for daily entry creation, reminders, recurring schedules, and analytics.

---

## 7. Cross-Module Connections

This section describes how small features belong to larger modules and how information should flow.

| Shared capability | Connected modules | Responsibility |
|---|---|---|
| Task records | END Note, Quick Capture, Milestones, Analytics, Reports, Search | One canonical task identity and its dated occurrences |
| Task history | END Note, Postponement History, Analytics, Reports | Preserve status and schedule changes |
| Learning items | Learning, Quick Capture, Milestones, Analytics, Reports, Search | One canonical learning record |
| Learning journal | Learning, Search, Reports | Preserve dated observations |
| Domains/categories | Learning, Quick Capture, Search, Analytics | Organize learning items consistently |
| Milestone links | END Note, Learning, Milestones, Analytics, Reports | Connect daily work to long-term goals |
| Reminders | Tasks, Learning, Daily Entry, Settings | Schedule and deliver notifications |
| Search | All modules | Find canonical records and navigate to them |
| Backup/export | All modules | Preserve and move application data |
| Analytics service | END Note, Learning, Milestones, Postponement History | Calculate derived metrics without duplicating source records |
| Report generation | Analytics data and primary records | Produce period-based written summaries |

## 8. Main Data Flows

### 8.1 Morning planning flow

1. User opens today's END Note.
2. Application resolves the current date using the configured timezone.
3. Application finds or creates the unique daily entry for that date.
4. Application loads tasks already scheduled for that date.
5. Application checks for eligible unfinished occurrences from prior dates and creates linked carry-forward occurrences only when needed.
6. User reviews carried-forward tasks and today's plan.
7. User selects one to three Tomorrow's Focus items when appropriate.
8. Reminder scheduling is updated for relevant tasks.

### 8.2 During-the-day capture flow

1. User opens Quick Capture.
2. User enters a title and optional details.
3. The Inbox item is saved immediately.
4. User later classifies it as a task, learning item, or general note.
5. The application creates or links the canonical record and marks the Inbox item processed.
6. The record becomes available to Search and relevant module views.

### 8.3 End-of-day reflection flow

1. User opens the current daily entry.
2. User updates task statuses and records outcomes.
3. User writes the overall summary and reflection.
4. User records what remains pending and why, when useful.
5. User records learning observations or links an existing learning item.
6. User selects tomorrow's focus and/or adds future tasks.
7. Application saves the entry and updates derived statistics.
8. Eligible unfinished tasks become available for the next date through linked occurrences, retaining the prior day's history.

### 8.4 Learning flow

1. User quickly captures an exploration idea or creates a learning item directly.
2. User assigns a domain/category, priority, and target date.
3. User changes status as work progresses.
4. User adds dated journal observations and reference links.
5. User optionally links the item to a milestone.
6. Analytics and reports reflect the learning activity from the saved records.

### 8.5 Recurring task flow

1. User creates a task and recurrence rule.
2. Recurrence service determines scheduled dates in the configured timezone.
3. The system creates one occurrence per scheduled date using an idempotent generation key.
4. User completes, postpones, or blocks each occurrence independently.
5. Future occurrences continue according to the recurrence rule until paused, ended, or edited.

### 8.6 Reminder flow

1. A reminder is created or derived from a task schedule/deadline.
2. The reminder scheduler calculates the next delivery time using the user's timezone.
3. The scheduler checks whether the reminder is active and has not already been delivered for that occurrence.
4. The application creates a notification event and attempts supported delivery channels.
5. Delivery result is recorded; duplicate delivery is prevented.

### 8.7 Analytics and report flow

1. User selects a day, week, or month.
2. Application queries task occurrences, task events, daily entries, learning activity, and milestones for the selected period.
3. Analytics logic calculates defined metrics.
4. Dashboard presents the results with clear date boundaries and metric definitions.
5. Report generation uses the same source records and metrics to create a readable summary.
6. User can export the report.

### 8.8 Backup and restore flow

1. User requests an export.
2. Application serializes supported records with a schema version and timestamp.
3. User downloads and stores the backup.
4. On restore, the application validates the file and displays the intended operation.
5. Application creates a safety backup if possible, then restores according to the selected merge/replace behavior.
6. Application reports success or specific validation failures.

---

## 9. Data Model — Conceptual Entities

The final schema, indexes, and relationships will be decided during technical architecture. The following entities establish the required concepts and boundaries.

### 9.1 DailyEntry

Represents one user's daily plan and reflection for one local calendar date.

Suggested fields:

- `id`
- `local_date`
- `timezone`
- `title` or derived date heading
- `slogan_id` or editable slogan text
- `overall_summary`
- `reflection_text` / structured reflection fields
- `day_rating` (optional)
- `mood` / `energy` (optional)
- `lifecycle_status` (Draft, In Progress, Reviewed)
- `created_at`, `updated_at`

Constraint: unique daily entry per user and local date.

### 9.2 DailySection

Represents a built-in or custom section within a daily entry.

Suggested fields:

- `id`
- `daily_entry_id` or reusable section-template reference
- `name`
- `section_type` (task list or text/notes)
- `sort_order`
- `is_system_section`
- `archived_at`

### 9.3 Task

Canonical task definition shared by its dated occurrences.

Suggested fields:

- `id`
- `title`
- `description`
- `priority`
- `source` (manual, inbox, recurring, milestone, etc.)
- `archived_at`
- `created_at`, `updated_at`

Do not store all historical scheduling in this single row.

### 9.4 TaskOccurrence

Represents one planned occurrence of a task on a particular date. This enables recurring tasks and carry-forward history without duplicating the canonical task.

Suggested fields:

- `id`
- `task_id`
- `daily_entry_id` (nullable where a scheduled occurrence has not yet been attached to an entry)
- `daily_section_id` (optional)
- `scheduled_date`
- `due_at` (optional)
- `status`
- `completed_at` (optional)
- `carried_from_occurrence_id` (optional self-reference)
- `recurrence_rule_id` (optional)
- `occurrence_key` (idempotency key for recurring generation)
- `created_at`, `updated_at`

### 9.5 TaskEvent

Append-only history of meaningful task changes.

Suggested event types:

- Created.
- StatusChanged.
- PriorityChanged.
- Rescheduled.
- CarriedForward.
- Postponed.
- Completed.
- Reopened.
- Archived.

Suggested data: task ID, occurrence ID, event type, previous value, new value, timestamp, optional reason.

### 9.6 RecurrenceRule

Defines how future TaskOccurrences are generated.

Suggested fields:

- `id`
- `task_id`
- `frequency`
- `interval`
- `weekdays` (optional)
- `day_of_month` (optional)
- `start_date`
- `end_date` (optional)
- `timezone`
- `is_active`
- `next_generation_at` or equivalent scheduler cursor

### 9.7 LearningItem

Canonical record for a topic the user wants to learn or explore.

Suggested fields:

- `id`
- `title`
- `description`
- `domain_id`
- `category_id` (optional)
- `priority`
- `status`
- `is_recommended`
- `target_date` (optional)
- `completed_at` (optional)
- `archived_at`
- `created_at`, `updated_at`

### 9.8 LearningJournalEntry

A dated observation attached to a LearningItem.

Suggested fields:

- `id`
- `learning_item_id`
- `content`
- `observed_at` / `entry_date`
- `created_at`, `updated_at`

### 9.9 LearningReference

A URL or other reference attached to a learning item.

Suggested fields:

- `id`
- `learning_item_id`
- `title`
- `url`
- `reference_type`
- `created_at`

### 9.10 Domain and Category

User-managed learning organization. Categories may be nested through a `parent_category_id`.

Suggested fields:

- `id`
- `name`
- `domain_id` (for categories)
- `parent_category_id` (optional)
- `sort_order`
- `archived_at`

### 9.11 Milestone

Represents a larger personal or professional goal.

Suggested fields:

- `id`
- `title`
- `description`
- `start_date`
- `target_date`
- `status`
- `priority`
- `progress_mode` / progress value (only if its meaning is defined)
- `created_at`, `updated_at`

Use link entities such as `MilestoneTask` and `MilestoneLearningItem` for many-to-many relationships.

### 9.12 InboxItem

Temporary capture record before classification.

Suggested fields:

- `id`
- `title`
- `content`
- `suggested_type`
- `status` (New, Processed, Archived)
- `converted_record_type`
- `converted_record_id`
- `created_at`, `processed_at`

### 9.13 Reminder and NotificationEvent

Separate reminder rules from the notifications actually generated or delivered.

Reminder fields may include:

- `id`
- `related_record_type` and `related_record_id`
- `reminder_type`
- `scheduled_at`
- `timezone`
- `recurrence_rule` (optional)
- `is_active`

NotificationEvent fields may include:

- `id`
- `reminder_id`
- `scheduled_for`
- `delivered_at`
- `channel`
- `delivery_status`
- `deduplication_key`

### 9.14 UserSettings

Stores timezone, date/week preferences, reminder preferences, theme, and other personal configuration.

### 9.15 Derived data

Analytics, search indexes, and reports should normally be computed from primary records. Cache derived values only when necessary, and make sure they can be rebuilt from the source records.

---

## 10. Data Integrity and Business Rules

1. Use stable IDs for records; do not use titles or dates as primary identifiers.
2. Enforce one daily entry per user-local date.
3. Use one canonical Task record with separate dated occurrences.
4. Store task state changes and postponements in a history/event record.
5. Completed and cancelled occurrences are not automatically carried forward.
6. A task scheduled for a future date should not also appear as an overdue carry-forward item every day before that date.
7. Recurrence generation must be idempotent.
8. A recurring task definition is not the same record as a scheduled occurrence.
9. A learning item is not a task; they can be linked to the same milestone without being merged.
10. Recommended is a flag, not a learning status.
11. Priority and status are independent.
12. Use timezone-aware timestamps and a configured user timezone for date-sensitive behavior.
13. Store dates and timestamps consistently; distinguish a date-only value from a precise time.
14. Avoid hard deletion for important user records where archive/restore is more appropriate.
15. Ask for confirmation before destructive operations or full restore.
16. Validate all input and handle failed saves without silently losing edits.
17. Search, analytics, and reports must respect archived/deleted status and selected date ranges consistently.

## 11. UX and Interaction Requirements to Carry into Design

These are functional design requirements; final layouts and styling are not defined yet.

- Persistent vertical navigation.
- Clear distinction between primary modules and global actions.
- Quick Capture should be reachable without navigating through multiple screens.
- Daily entry should feel like a guided daily workflow, not a blank database form.
- Task cards should expose common actions such as edit, complete, postpone, and status change.
- Status and priority must be visually distinct.
- Carried-forward tasks must be clearly labelled and show their original date.
- Repeated postponement history must be easy to inspect without making the interface noisy.
- Learning items should be filterable by domain, category, priority, and status.
- Learning cards should open a detail view containing the learning journal and references.
- Analytics should include useful empty states and clear definitions.
- Reports should be readable and printable/exportable.
- Autosave state, reminder permission state, backup progress, and restore errors must be visible to the user.
- Destructive actions require confirmation and preferably an archive/restore path.
- Support keyboard-friendly interaction and accessible labels/contrast.
- Responsive behavior is required, although desktop is the primary target.

## 12. Non-Functional Requirements

### Reliability

- Autosave or safe draft recovery for text-heavy forms.
- No duplicate daily entries, recurring occurrences, carry-forward occurrences, or reminder deliveries.
- Clear error handling for network, storage, and permission failures.
- Backup validation and safe restore.

### Performance

- Fast navigation between the four primary modules.
- Search should remain responsive for an individual's expected personal data volume.
- Analytics should load without requiring manual data entry.
- Large histories should use pagination or sensible date-range filtering where necessary.

### Security and privacy

- Treat personal notes, goals, and learning history as private user data.
- If deployed remotely, protect access with an appropriate authentication/session strategy.
- Do not expose private records through public endpoints.
- Validate and authorize every data operation.
- Use secure transport for hosted deployments.
- Avoid collecting unnecessary personal information.

### Maintainability

- Keep modules separated by domain responsibility.
- Keep shared logic such as task scheduling, reminders, search, export, and analytics out of presentation components.
- Validate important business rules in the application/service layer and, where possible, enforce integrity at the database layer.
- Write tests for date boundaries, carry-forward, recurrence, reminder deduplication, analytics calculations, and backup/restore.

## 13. Suggested Logical Architecture

The exact framework, hosting provider, and database are intentionally **not locked by this product document**. They will be decided in the technical architecture phase.

Regardless of stack, keep these logical areas separate:

1. **Presentation layer:** Navigation, screens, forms, cards, charts, and interaction state.
2. **Application/domain layer:** Daily entry rules, task lifecycle, carry-forward, recurrence, learning workflows, milestones, and report generation.
3. **Persistence layer:** Database access, transactions, indexes, and migrations.
4. **Background/scheduled processing:** Recurrence generation, reminder dispatch, and other scheduled work.
5. **Shared services:** Search, notifications, backup/export, settings, and analytics calculations.

Suggested module boundaries:

- `daily-entries`
- `tasks`
- `task-scheduling`
- `learning`
- `milestones`
- `inbox`
- `reminders`
- `search`
- `analytics`
- `reports`
- `backup`
- `settings`

The UI should call well-defined application actions/services rather than implementing carry-forward, recurrence, or analytics calculations inside components.

## 14. Testing Requirements

At minimum, test these scenarios:

### Daily entries

- Opening the same date repeatedly creates only one daily entry.
- Date heading and date boundary follow the configured timezone.
- Draft changes survive navigation/reload according to the chosen autosave design.
- Previous entries can be reopened and edited.

### Tasks and carry-forward

- Completing a task prevents carry-forward.
- Pending work appears in the next eligible daily plan.
- Carry-forward does not create duplicates after refresh or repeated entry creation.
- Original date and postponement count remain visible.
- Future-scheduled tasks do not appear as overdue every day.
- Rescheduling creates a history event.
- Custom sections can contain tasks without creating a separate task model.

### Recurring tasks

- Daily, weekly, monthly, yearly, and supported custom rules generate correct occurrences.
- Re-running the generator does not duplicate occurrences.
- Editing a rule does not rewrite historical occurrences.
- Pausing or ending a rule prevents future generation.
- Timezone and daylight-saving boundaries are handled correctly where applicable.

### Learning

- A learning item can be captured before category assignment.
- Status and priority can change independently.
- Multiple journal entries remain attached to the correct learning item.
- Domain/category changes do not orphan learning records.

### Inbox and milestones

- Converting an Inbox item does not create multiple canonical records.
- A task or learning item can be linked to a milestone.
- Removing a milestone link does not delete the underlying task or learning item.

### Reminders

- Permission denial is handled gracefully.
- A reminder is not delivered more than once for the same occurrence.
- Completing or rescheduling a task updates its reminders correctly.
- Timezone changes are handled predictably.

### Analytics, reports, and search

- Metrics match the source records for known test data.
- Cancelled and future tasks are handled according to metric definitions.
- Week/month boundaries follow user preferences.
- Report totals agree with analytics for the same period.
- Search results open the correct underlying record.

### Backup and restore

- Export includes all supported record types and relationships.
- Invalid or unsupported backup versions are rejected safely.
- Restore does not silently overwrite data.
- A pre-restore backup or other recovery path is available.

## 15. Development Phases and Release Plan

All features explicitly selected for V1 remain in the V1 scope. The phases below describe implementation order and dependencies; they do not remove selected features from the release plan.

### Phase 0 — Product, UX, and Technical Design

**Purpose:** Resolve screen flows and technical decisions before implementation.

Deliverables:

- UI/UX screen inventory and user journeys.
- Navigation and information architecture.
- Wireframes and visual direction.
- Stack and deployment decision.
- Database schema and migration strategy.
- Authentication and storage decision.
- Date/timezone policy.
- Reminder and backup design.
- Acceptance criteria for each feature.

### Phase 1 — Foundation and Daily Workflow

**Purpose:** Deliver the reliable core that the user can use every day.

Features:

- Application shell and vertical navigation.
- Settings foundation and timezone/date handling.
- Core database and persistence layer.
- Daily entries and default sections.
- Daily planning and reflection.
- Task CRUD, statuses, and priorities.
- Task occurrence/history model.
- Automatic carry-forward.
- Tomorrow's Focus.
- Custom daily sections.
- Autosave/draft recovery.
- Quick Capture / Inbox foundation.

Exit criteria:

- A complete day can be planned, updated, and reviewed.
- Pending tasks show up on the next eligible date without duplication.
- Historical dates and postponements are preserved.

### Phase 2 — Learning / Exploration

**Purpose:** Build the learning backlog and personal knowledge history.

Features:

- Learning capture.
- Domains and nested categories.
- Learning cards and detail view.
- Priority, status, and Recommended flag.
- Learning journal.
- References and links.
- Learning filters and grouped-card views.
- Convert relevant Inbox items into learning records.

Exit criteria:

- User can capture, organize, progress, and review a learning topic over time.

### Phase 3 — Personal Organization and Automation

**Purpose:** Connect short-term work to longer-term goals and reduce manual follow-up.

Features:

- Personal Milestones.
- Task and learning links to milestones.
- Recurring task rules and occurrence generation.
- Reminders and notification preferences.
- In-app notification history and supported browser notifications.
- Smart Postponement History views.
- Global Search across core records.

Exit criteria:

- Recurring work and reminders operate without duplicate generation/delivery.
- User can see repeated postponements and search across modules.
- Milestones connect to actual tasks and learning items.

### Phase 4 — Analytics and Reports

**Purpose:** Turn the captured history into useful feedback.

Features:

- Daily analytics.
- Weekly analytics.
- Monthly analytics.
- Task completion and postponement charts.
- Learning progress metrics.
- Milestone progress summaries.
- Daily reports.
- Weekly reports.
- Monthly reports.
- Report export.

Exit criteria:

- Analytics are calculated from stored records and match tested data.
- Reports match the same date ranges and source records.

### Phase 5 — Backup, Hardening, and V1 Release

**Purpose:** Make the full V1 safe and dependable.

Features:

- Full versioned JSON backup.
- CSV/Markdown exports where applicable.
- Restore validation and recovery path.
- Archive/restore behavior and destructive-action safeguards.
- Security, validation, and error handling review.
- Accessibility and responsive checks.
- End-to-end regression tests.
- Deployment and user documentation.

Exit criteria:

- All selected V1 features are operational.
- User can export and restore their personal records safely.
- Critical workflows pass the acceptance tests.

### V1 Release Definition

V1 is complete when Phases 0–5 are delivered and all V1 scope items in Section 5 are working. Phases are build order, not separate products. A usable internal preview can be produced after Phase 1 while later V1 capabilities are still being implemented.

## 16. Future Roadmap — After V1

These items were considered but intentionally deferred to avoid making the first release too broad.

### V2 — Intelligence and Faster Capture

- AI-generated daily, weekly, and monthly summaries.
- AI analysis of repeated postponement patterns, with user-controlled suggestions.
- AI-assisted learning recommendations based on saved interests and milestones.
- Natural-language task and learning capture.
- Voice-to-text capture.
- Optional AI help to summarize learning notes or explain a topic.

AI output must be visibly identified as generated and must never silently change tasks, schedules, or personal records.

### V2 — Deeper Planning Tools

- Calendar integrations and two-way synchronization.
- Pomodoro timer and focused work sessions.
- Time tracking and time estimates.
- Habit tracking beyond daily reflection consistency.
- Advanced goal planning and milestone templates.
- More detailed trend analysis.

### V2 — Visual Knowledge Workspace

- Full visual canvas / mind-map for learning topics.
- Nodes, connectors, clusters, and cross-topic relationships.
- Optional board or graph views beyond the V1 grouped cards.

This is the part of the original canvas-style idea not fully represented in the agreed PRD. V1 includes hierarchical categories and grouped learning cards; the interactive infinite canvas is deferred unless UI/UX planning shows it is essential to the initial workflow.

### V3 — Platform Expansion (Only if Needed)

- Native mobile application or installable advanced PWA capabilities.
- Additional notification channels such as email.
- Multi-device synchronization improvements.
- Optional multi-user or shared workspaces.
- Collaboration and sharing.

These are future possibilities, not commitments.

## 17. Explicitly Excluded Unless Reconsidered

The following are not planned merely because other productivity applications offer them:

- Social networking/feed.
- Public profiles and follower systems.
- Team administration and organization management.
- Leaderboards and competitive gamification.
- Complex animations that do not improve task clarity.
- Location-based reminders.
- E-commerce, payments, or subscription management.

Reconsider an excluded item only when there is a clear user need and a defined impact on the product.

## 18. Product Risks and Decisions to Resolve Before Coding

| Topic | Risk | Decision needed in Phase 0 |
|---|---|---|
| Hosting and storage | Local-only and hosted deployments have different security and backup needs | Choose local-first, hosted, or hybrid approach |
| Authentication | A hosted personal app still needs protected access | Decide whether authentication is required and how it works |
| Offline support | Offline editing adds synchronization/conflict complexity | Decide whether offline mode is a V1 requirement or a later enhancement |
| Reminders | Browser notifications require permission and scheduled delivery support | Choose notification channels and scheduler approach |
| Recurrence | Monthly dates and timezone changes have edge cases | Define recurrence semantics and test boundaries |
| Carry-forward | Repeated postponement can become confusing | Confirm exact rules for pending, in-progress, and blocked occurrences |
| Backup restore | Restore may overwrite newer information | Define merge/replace behavior and recovery path |
| Attachments | Files complicate storage and export | V1 supports links; decide separately whether file uploads are needed |
| Canvas view | A full visual editor increases UI and data-model scope | Keep grouped cards in V1; review canvas in V2 |

## 19. V1 Acceptance Checklist

### END Note

- [ ] One daily entry per local date.
- [ ] Day/date heading and editable motivational slogan.
- [ ] Daily planning and end-of-day reflection.
- [ ] Task creation, editing, status, priority, and due dates.
- [ ] Custom sections.
- [ ] Automatic carry-forward with no unrelated duplicate task.
- [ ] Original schedule and postponement history retained.
- [ ] Tomorrow's Focus supports one to three linked priorities.
- [ ] Autosave/draft recovery and previous-entry editing.

### Learning / Exploration

- [ ] Quick learning capture.
- [ ] User-managed domains and nested categories.
- [ ] Learning item CRUD and independent status/priority.
- [ ] Recommended flag.
- [ ] Multiple dated journal entries.
- [ ] References and grouped/list views.

### Shared Features

- [ ] Quick Capture / Inbox conversion.
- [ ] Personal milestones and links to tasks/learning.
- [ ] Recurring task generation without duplicates.
- [ ] Reminders and notification preferences.
- [ ] Smart postponement history.
- [ ] Global search.
- [ ] Daily, weekly, and monthly analytics.
- [ ] Daily, weekly, and monthly reports.
- [ ] Export and validated restore.
- [ ] Archive/restore safeguards.
- [ ] Timezone-aware behavior.

## 20. Definition of Done for Any Feature

A feature is not complete merely because its screen exists. It is complete when:

1. Its behavior matches the requirement in this document.
2. Its data is saved and can be retrieved after reload.
3. Validation and error states are handled.
4. It respects relevant relationships and history.
5. It works with Search, Analytics, Reports, and Backup where applicable.
6. Its important edge cases have automated or documented tests.
7. Its UI includes loading, empty, success, and failure states where relevant.
8. It is documented well enough for another developer to maintain.

## 21. Reference Review and Design Inspiration

The following official product documentation was checked as a feature-gap review. These sources are references for established interaction patterns, not requirements to copy another product:

- [Obsidian Daily Notes](https://obsidian.md/help/plugins/daily-notes) — date-based daily note creation and use for journals, to-do lists, and daily logs.
- [Obsidian Core Plugins](https://obsidian.md/help/plugins) — examples of built-in search, templates, file recovery, canvas, and related note-workspace capabilities.
- [Todoist Reminders](https://www.todoist.com/help/todoist/features/introduction-to-reminders-9PezfU) — examples of custom and recurring reminders and reminder settings.
- [Notion Export Content](https://www.notion.com/help/export-your-content) — examples of Markdown, CSV, and other export formats.
- [Notion Backup Your Data](https://www.notion.com/help/back-up-your-data) — reinforces the importance of user-accessible backups and data portability.

The review supports retaining date-based daily entries, global search, reminders, and portable exports. It does not mean that this application needs Obsidian-style plugins, Todoist's full reminder feature set, or Notion's workspace model.

## 22. Final Product Definition

Personal Growth OS is a connected personal system with four primary pillars:

- **END Note:** Plan the day, record what happened, and carry unfinished work forward responsibly.
- **Learning / Exploration:** Capture ideas, organize topics, and preserve what was learned.
- **Analytics:** Understand activity and progress through transparent metrics.
- **Reports:** Review achievements, unfinished commitments, learning, and next steps over a chosen period.

Quick Capture, milestones, reminders, recurring tasks, search, postponement history, and backup/export connect and support these pillars.

**The guiding product question is:**

> What did I do, what did I learn, what remains unfinished, and what should I focus on next?

This document is the implementation source of truth for the agreed V1 scope. UI/UX design and technical architecture may add detail, but changes to product scope should be recorded here so that implementation remains consistent across code editors and developers.
