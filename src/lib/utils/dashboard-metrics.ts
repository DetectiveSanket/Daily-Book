import { addDays, format, parseISO, startOfWeek, subDays } from "date-fns";
import type {
  DailyNotePreview,
  DashboardMetrics,
  DashboardTask,
  WeeklyActivityPoint,
} from "@/types/dashboard";

export function getTasksForDate(
  tasks: DashboardTask[],
  dateStr: string
): DashboardTask[] {
  return tasks.filter((task) => task.scheduledDate === dateStr);
}

export function getActivityDatesSet(
  tasks: DashboardTask[],
  notes: DailyNotePreview[]
): Set<string> {
  const dates = new Set<string>();
  for (const task of tasks) {
    dates.add(task.scheduledDate);
  }
  for (const note of notes) {
    if (note.activityCount > 0 || note.summary.trim().length > 0) {
      dates.add(note.date);
    }
  }
  return dates;
}

export function computeDashboardMetrics(
  tasks: DashboardTask[],
  selectedDate: string,
  todayDate: string
): DashboardMetrics {
  const selectedTasks = getTasksForDate(tasks, selectedDate);
  const todayTotal = selectedTasks.length;
  const todayCompleted = selectedTasks.filter(
    (t) => t.status === "completed"
  ).length;
  const todayCompletionRate =
    todayTotal > 0 ? Math.round((todayCompleted / todayTotal) * 100) : 0;

  const allTimeTotal = tasks.length;
  const allTimeCompleted = tasks.filter((t) => t.status === "completed").length;
  const allTimeCompletionRate =
    allTimeTotal > 0 ? Math.round((allTimeCompleted / allTimeTotal) * 100) : 0;

  const activeDateSet = new Set(tasks.map((t) => t.scheduledDate));
  const activeDays = activeDateSet.size;

  // Calculate consecutive days ending at todayDate (or yesterday if today has no completed tasks yet)
  // that have at least one completed task.
  const completedDates = new Set(
    tasks.filter((t) => t.status === "completed").map((t) => t.scheduledDate)
  );

  let streakDays = 0;
  let cursor = parseISO(todayDate);
  if (!completedDates.has(todayDate)) {
    cursor = subDays(cursor, 1);
  }

  while (completedDates.has(format(cursor, "yyyy-MM-dd"))) {
    streakDays += 1;
    cursor = subDays(cursor, 1);
  }

  return {
    todayTotal,
    todayCompleted,
    todayCompletionRate,
    allTimeTotal,
    allTimeCompleted,
    allTimeCompletionRate,
    activeDays,
    streakDays,
  };
}

export function buildWeeklyActivitySeries(
  tasks: DashboardTask[],
  referenceDateStr: string,
  weekOffset: 0 | -1
): WeeklyActivityPoint[] {
  const baseDate = parseISO(referenceDateStr);
  const weekStart = addDays(
    startOfWeek(baseDate, { weekStartsOn: 1 }),
    weekOffset * 7
  );

  const points: WeeklyActivityPoint[] = [];

  for (let i = 0; i < 7; i += 1) {
    const current = addDays(weekStart, i);
    const dateKey = format(current, "yyyy-MM-dd");
    const dayTasks = tasks.filter((t) => t.scheduledDate === dateKey);
    const completed = dayTasks.filter((t) => t.status === "completed").length;
    const pending = dayTasks.length - completed;

    points.push({
      day: format(current, "EEE"),
      date: dateKey,
      completed,
      pending,
    });
  }

  return points;
}
