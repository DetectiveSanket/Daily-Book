import { Award, CheckCircle2, Flame, ListTodo } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import type { DashboardMetrics } from "@/types/dashboard";

export function StatsGrid({ metrics }: { metrics: DashboardMetrics }) {
  const items = [
    {
      label: "Today's Tasks",
      value: String(metrics.todayTotal),
      icon: ListTodo,
      iconBg: "bg-primary/12 text-primary",
    },
    {
      label: "Completed Tasks",
      value: String(metrics.todayCompleted),
      icon: CheckCircle2,
      iconBg: "bg-success/15 text-success",
    },
    {
      label: "Day Streak",
      value: `${metrics.streakDays}d`,
      icon: Flame,
      iconBg: "bg-warning/15 text-warning",
    },
    {
      label: "All-Time Rate",
      value: `${metrics.allTimeCompletionRate}%`,
      icon: Award,
      iconBg: "bg-primary/12 text-primary",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Card
            key={item.label}
            className="border-border shadow-2xs transition-shadow hover:shadow-xs"
          >
            <CardContent className="flex items-center gap-3 p-4">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.iconBg}`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xl font-semibold tracking-tight tabular-nums">
                  {item.value}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {item.label}
                </p>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
