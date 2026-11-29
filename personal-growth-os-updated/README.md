# Personal Growth OS — Updated Interactive UI Prototype

This mobile-first HTML/CSS/JavaScript prototype combines the four planned product batches and includes the revised END Note digital-diary workflow.

## Run locally

1. Extract the ZIP archive.
2. Open `index.html` in Chrome, Edge, or Firefox.
3. No Node.js, package installation, server, or backend is required.
4. Google Fonts are optional and load from the internet; system fallbacks are used offline.

## END Note — revised experience

END Note now has three tabs:

- **Today's Plan:** optional daily task planning, tomorrow's focus, and carried-forward planned tasks.
- **End of Day:** a personal diary entry with an editable daily title and slogan, overall summary, planned and unplanned activities, Completed / In Progress / Pending / Move to tomorrow outcomes, planned-task recap, learning and understanding notes, day rating, challenge/reflection, image attachments, and tomorrow intentions.
- **All End Notes:** searchable and month-filterable archive of daily entries. Open any note by date to edit it.

A note record is created automatically when a date is opened in END Note. Diary fields auto-save to browser storage. Photos are resized and compressed in the browser before saving (maximum five photos per date).

Unfinished activities marked **Move to tomorrow** appear on the next date with their original source date retained. Planned tasks and actual day activities remain separate, but can be connected through task completion.

## Other included modules

- **Home:** selectable monthly calendar, category filters, daily tasks, four metric cards, progress ring, weekly activity graph, all-time statistics, quick tips, and a daily-log preview.
- **Learning / Exploration:** domains, priority and status filters, learning cards, editable descriptions, and dated journal notes.
- **Inbox / Quick Capture:** capture tasks, learning ideas, or notes, then organize them into the appropriate module.
- **Milestones:** create goals and update progress.
- **Analytics:** task/activity/learning metrics, period selection, postponement watch, and charts based on local data.
- **Reports:** daily, weekly, and monthly summaries, with text download and print-to-PDF.
- **Search:** search tasks, activities, learning records, milestones, inbox items, and daily reflections.
- **Reminders:** locally saved reminders and best-effort browser notifications while the prototype is open.
- **Settings:** light, dark, and system themes; full JSON backup export and restore; reset demo data.

## Data and prototype boundaries

- All records are stored in browser `localStorage` on the device where the prototype is opened.
- There is no backend, account system, cloud synchronization, or multi-device sync.
- Reminders are checked while the page is open. This is not a guaranteed background push-notification service.
- Image attachments are stored as compressed data URLs in local browser storage and are included in JSON backups. Large image collections can use browser storage quota.
- Analytics and reports are calculated from sample and user-entered local data; they are not production reporting infrastructure.
- This is a UI/UX prototype, not a production application.

## Project structure

```text
personal-growth-os-updated/
├── index.html
├── README.md
├── css/
│   └── styles.css
└── js/
    ├── store.js
    └── app.js
```
