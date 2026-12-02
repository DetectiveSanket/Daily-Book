import type { ReportsPayload } from "@/types/reports";

const PAGE_WIDTH = 595.28; // A4 portrait width in pt
const PAGE_HEIGHT = 841.89; // A4 portrait height in pt
const MARGIN_X = 44;
const MARGIN_TOP = 48;
const MARGIN_BOTTOM = 44;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;

function sanitizePdfText(input: string): string {
  return input
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2022/g, "*")
    .replace(/\u2026/g, "...")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapePdfLiteral(input: string): string {
  return input
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function wrapText(text: string, maxChars: number): string[] {
  const clean = sanitizePdfText(text);
  if (!clean) return [];
  const words = clean.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    if (!current) {
      if (word.length <= maxChars) {
        current = word;
      } else {
        for (let i = 0; i < word.length; i += maxChars) {
          lines.push(word.slice(i, i + maxChars));
        }
      }
      continue;
    }

    if (current.length + 1 + word.length <= maxChars) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      if (word.length <= maxChars) {
        current = word;
      } else {
        current = "";
        for (let i = 0; i < word.length; i += maxChars) {
          const chunk = word.slice(i, i + maxChars);
          if (i + maxChars >= word.length) {
            current = chunk;
          } else {
            lines.push(chunk);
          }
        }
      }
    }
  }

  if (current) lines.push(current);
  return lines;
}

class PdfDocumentBuilder {
  private pages: string[][] = [[]];
  private y = PAGE_HEIGHT - MARGIN_TOP;

  private ensureSpace(neededHeight: number) {
    if (this.y - neededHeight < MARGIN_BOTTOM) {
      this.pages.push([]);
      this.y = PAGE_HEIGHT - MARGIN_TOP;
    }
  }

  private pushCommand(cmd: string) {
    this.pages[this.pages.length - 1].push(cmd);
  }

  addTitle(title: string, subtitle: string) {
    this.ensureSpace(54);
    this.pushCommand(
      `BT /F2 18 Tf 0.06 0.46 0.43 rg ${MARGIN_X} ${this.y.toFixed(2)} Td (${escapePdfLiteral(sanitizePdfText(title))}) Tj ET`
    );
    this.y -= 20;
    this.pushCommand(
      `BT /F1 10 Tf 0.39 0.45 0.55 rg ${MARGIN_X} ${this.y.toFixed(2)} Td (${escapePdfLiteral(sanitizePdfText(subtitle))}) Tj ET`
    );
    this.y -= 12;
    this.pushCommand(
      `0.88 0.91 0.94 RG 1 w ${MARGIN_X} ${this.y.toFixed(2)} m ${(PAGE_WIDTH - MARGIN_X).toFixed(2)} ${this.y.toFixed(2)} l S`
    );
    this.y -= 18;
  }

  addSectionHeader(heading: string) {
    this.ensureSpace(28);
    this.y -= 4;
    this.pushCommand(
      `BT /F2 12 Tf 0.09 0.13 0.17 rg ${MARGIN_X} ${this.y.toFixed(2)} Td (${escapePdfLiteral(sanitizePdfText(heading))}) Tj ET`
    );
    this.y -= 6;
    this.pushCommand(
      `0.90 0.92 0.95 RG 0.7 w ${MARGIN_X} ${this.y.toFixed(2)} m ${(PAGE_WIDTH - MARGIN_X).toFixed(2)} ${this.y.toFixed(2)} l S`
    );
    this.y -= 14;
  }

  addKeyValueGrid(pairs: Array<{ label: string; value: string }>) {
    const cols = 3;
    const colWidth = CONTENT_WIDTH / cols;
    for (let i = 0; i < pairs.length; i += cols) {
      const row = pairs.slice(i, i + cols);
      this.ensureSpace(32);
      row.forEach((cell, colIdx) => {
        const x = MARGIN_X + colIdx * colWidth;
        this.pushCommand(
          `BT /F1 8 Tf 0.39 0.45 0.55 rg ${x.toFixed(2)} ${this.y.toFixed(2)} Td (${escapePdfLiteral(sanitizePdfText(cell.label.toUpperCase()))}) Tj ET`
        );
        this.pushCommand(
          `BT /F2 11 Tf 0.09 0.13 0.17 rg ${x.toFixed(2)} ${(this.y - 12).toFixed(2)} Td (${escapePdfLiteral(sanitizePdfText(cell.value))}) Tj ET`
        );
      });
      this.y -= 30;
    }
    this.y -= 4;
  }

  addParagraph(text: string, label?: string) {
    const clean = sanitizePdfText(text);
    if (!clean) return;
    if (label) {
      this.ensureSpace(16);
      this.pushCommand(
        `BT /F2 9.5 Tf 0.20 0.25 0.33 rg ${MARGIN_X} ${this.y.toFixed(2)} Td (${escapePdfLiteral(sanitizePdfText(label))}:) Tj ET`
      );
      this.y -= 13;
    }
    const lines = wrapText(clean, 92);
    for (const line of lines) {
      this.ensureSpace(14);
      this.pushCommand(
        `BT /F1 9.5 Tf 0.18 0.22 0.28 rg ${MARGIN_X} ${this.y.toFixed(2)} Td (${escapePdfLiteral(line)}) Tj ET`
      );
      this.y -= 13;
    }
    this.y -= 4;
  }

  addBulletList(items: string[], emptyFallback?: string) {
    if (items.length === 0) {
      if (emptyFallback) {
        this.addParagraph(emptyFallback);
      }
      return;
    }
    for (const item of items) {
      const lines = wrapText(item, 88);
      lines.forEach((line, idx) => {
        this.ensureSpace(14);
        const prefix = idx === 0 ? "- " : "  ";
        this.pushCommand(
          `BT /F1 9.5 Tf 0.18 0.22 0.28 rg ${(MARGIN_X + 6).toFixed(2)} ${this.y.toFixed(2)} Td (${escapePdfLiteral(prefix + line)}) Tj ET`
        );
        this.y -= 13;
      });
    }
    this.y -= 4;
  }

  build(footerLeft: string): Uint8Array {
    const totalPages = this.pages.length;
    const objects: string[] = [];

    // 1: Catalog, 2: Pages, 3: F1 Helvetica, 4: F2 Helvetica-Bold
    objects.push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

    const pageObjIds: number[] = [];
    const contentObjIds: number[] = [];
    let nextId = 5;

    for (let i = 0; i < totalPages; i++) {
      pageObjIds.push(nextId++);
      contentObjIds.push(nextId++);
    }

    objects.push(
      `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${totalPages} >>\nendobj\n`
    );
    objects.push(
      "3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n"
    );
    objects.push(
      "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n"
    );

    for (let i = 0; i < totalPages; i++) {
      const cmds = [...this.pages[i]];
      const footerY = 24;
      cmds.push(
        `BT /F1 8 Tf 0.45 0.50 0.58 rg ${MARGIN_X} ${footerY} Td (${escapePdfLiteral(sanitizePdfText(footerLeft))}) Tj ET`
      );
      cmds.push(
        `BT /F1 8 Tf 0.45 0.50 0.58 rg ${(PAGE_WIDTH - MARGIN_X - 58).toFixed(2)} ${footerY} Td (Page ${i + 1} of ${totalPages}) Tj ET`
      );
      const streamData = cmds.join("\n");
      const pageId = pageObjIds[i];
      const contentId = contentObjIds[i];

      objects.push(
        `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
      );
      objects.push(
        `${contentId} 0 obj\n<< /Length ${streamData.length} >>\nstream\n${streamData}\nendstream\nendobj\n`
      );
    }

    let pdf = "%PDF-1.4\n";
    const offsets: number[] = [0];
    for (const obj of objects) {
      offsets.push(pdf.length);
      pdf += obj;
    }

    const xrefOffset = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n`;
    pdf += "0000000000 65535 f \n";
    for (let i = 1; i <= objects.length; i++) {
      pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

    return new TextEncoder().encode(pdf);
  }
}

export function generateReportPdfBytes(report: ReportsPayload): Uint8Array {
  const doc = new PdfDocumentBuilder();
  const typeLabel =
    report.period.type === "daily"
      ? "Daily Report"
      : report.period.type === "weekly"
        ? "Weekly Report"
        : "Monthly Report";

  doc.addTitle(
    `Personal Growth OS - ${typeLabel}`,
    `${report.period.label} (${report.period.from} to ${report.period.to}) | Timezone: ${report.timezone}`
  );

  doc.addSectionHeader("Executive Overview");
  doc.addKeyValueGrid([
    {
      label: "Tasks Completed",
      value: `${report.overview.completedTasks} / ${report.overview.totalTasks} (${report.overview.completionRate}%)`,
    },
    {
      label: "Focus Tasks",
      value: `${report.overview.focusTasksCompleted} / ${report.overview.focusTasksTotal}`,
    },
    {
      label: "Pending / Postponed",
      value: `${report.overview.pendingTasks} pending / ${report.overview.postponedTasks} postponed`,
    },
    {
      label: "Active Days",
      value: `${report.overview.activeDays} / ${report.period.elapsedDays} (${report.overview.consistencyRate}%)`,
    },
    {
      label: "Avg Day Rating",
      value:
        report.overview.averageDayRating !== null
          ? `${report.overview.averageDayRating} / 5`
          : "No rating",
    },
    {
      label: "Learning & Milestones",
      value: `${report.overview.journalEntriesCount} logs, ${report.overview.milestonesCompletedCount} milestones`,
    },
  ]);

  if (report.period.type === "daily" && report.dailyNote) {
    doc.addSectionHeader("Daily Reflection & Rating");
    const moodText = report.dailyNote.mood ? report.dailyNote.mood : "Not set";
    const ratingText =
      report.dailyNote.dayRating !== null
        ? `${report.dailyNote.dayRating}/5`
        : "Not rated";
    doc.addParagraph(
      `Mood: ${moodText} | Rating: ${ratingText} | Status: ${report.dailyNote.lifecycleStatus}`
    );
    if (report.dailyNote.overallSummary) {
      doc.addParagraph(report.dailyNote.overallSummary, "Summary");
    }
    if (report.dailyNote.accomplishmentsNote) {
      doc.addParagraph(report.dailyNote.accomplishmentsNote, "Accomplishments");
    }
    if (report.dailyNote.wentWellNote) {
      doc.addParagraph(report.dailyNote.wentWellNote, "What Went Well");
    }
    if (report.dailyNote.challengesNote) {
      doc.addParagraph(report.dailyNote.challengesNote, "Challenges");
    }
    if (report.dailyNote.learningNote) {
      doc.addParagraph(report.dailyNote.learningNote, "Daily Learning Note");
    }
  }

  if (report.achievements.length > 0 || report.areasForImprovement.length > 0) {
    doc.addSectionHeader("Highlights & Areas for Improvement");
    if (report.achievements.length > 0) {
      doc.addBulletList(
        report.achievements.map((a) => `Achievement: ${a}`)
      );
    }
    if (report.areasForImprovement.length > 0) {
      doc.addBulletList(
        report.areasForImprovement.map((a) => `Focus Area: ${a}`)
      );
    }
  }

  doc.addSectionHeader("Completed Tasks & Activities");
  doc.addBulletList(
    report.completedActivities.map(
      (t) =>
        `[${t.priority.toUpperCase()}${t.isFocus ? " | FOCUS" : ""}] ${t.title} (${t.activityKind}, ${t.scheduledDate})`
    ),
    "No tasks completed in this period."
  );

  doc.addSectionHeader("Pending & Postponed Tasks");
  const pendingLines = report.pendingActivities.map(
    (t) => `[PENDING | ${t.priority.toUpperCase()}] ${t.title} (scheduled ${t.scheduledDate})`
  );
  const postponedLines = report.postponedActivities.map(
    (p) =>
      `[POSTPONED ${p.postponementCount}x] ${p.title}${p.movedToDate ? ` -> moved to ${p.movedToDate}` : ""}${p.latestReason ? ` (${p.latestReason})` : ""}`
  );
  doc.addBulletList(
    [...pendingLines, ...postponedLines],
    "No pending or postponed tasks in this period."
  );

  doc.addSectionHeader("Learning Progress");
  const learningLines = [
    ...report.learning.completedItems.map(
      (l) => `[COMPLETED] ${l.title}${l.domainName ? ` (${l.domainName})` : ""}`
    ),
    ...report.learning.journalEntries.map(
      (j) =>
        `[JOURNAL ${j.entryDate}] ${j.learningItemTitle}: ${j.title || j.whatLearned || "Entry logged"}`
    ),
    ...report.learning.referencesAdded.map(
      (r) => `[REF: ${r.referenceType}] ${r.title} (${r.learningItemTitle})`
    ),
  ];
  doc.addBulletList(learningLines, "No learning activity recorded in this period.");

  doc.addSectionHeader("Milestones & Annual Goals");
  const milestoneLines = [
    ...report.milestones.completedInPeriod.map(
      (m) => `[COMPLETED] ${m.title} (${m.completionPercentage}%)`
    ),
    ...report.milestones.activeMilestones.slice(0, 8).map(
      (m) =>
        `[ACTIVE ${m.completionPercentage}%] ${m.title}${m.targetDate ? ` (target ${m.targetDate})` : ""}${m.isOverdue ? " [OVERDUE]" : ""}`
    ),
    ...report.yearContext.goals.slice(0, 6).map(
      (g) =>
        `[YEAR GOAL - ${g.pillar}] ${g.title}: ${g.currentValue}/${g.targetValue} ${g.unit} (${g.progressPercent}%)`
    ),
  ];
  doc.addBulletList(
    milestoneLines,
    "No milestones or annual goals recorded for this period."
  );

  doc.addSectionHeader("Inbox & Upcoming Focus");
  doc.addParagraph(
    `Inbox: ${report.inbox.capturedInPeriod.length} captured, ${report.inbox.processedInPeriod.length} processed in period, ${report.inbox.unprocessedBacklogCount} currently unprocessed.`
  );
  const upcomingLines = [
    ...report.upcoming.tomorrowsFocus.map(
      (t) => `[TOP FOCUS - ${t.scheduledDate}] ${t.title} (${t.priority})`
    ),
    ...report.upcoming.tomorrowsOtherTasks.map(
      (t) => `[PLANNED - ${t.scheduledDate}] ${t.title} (${t.priority})`
    ),
  ];
  if (report.upcoming.intentionNote) {
    doc.addParagraph(report.upcoming.intentionNote, "Next Day Intention");
  }
  doc.addBulletList(
    upcomingLines,
    `No tasks scheduled yet for ${report.upcoming.nextDate}.`
  );

  return doc.build(
    `Personal Growth OS | ${typeLabel} (${report.period.from} to ${report.period.to})`
  );
}
