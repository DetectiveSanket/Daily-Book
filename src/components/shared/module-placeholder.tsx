import Link from "next/link";
import { ArrowLeft, Layers } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function ModulePlaceholder({
  title,
  phase,
  description,
  plannedCapabilities,
}: {
  title: string;
  phase: string;
  description: string;
  plannedCapabilities: string[];
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        <Badge variant="outline" className="w-fit gap-1.5">
          <Layers className="h-3.5 w-3.5" />
          {phase}
        </Badge>
      </div>

      <Card className="border-border/70">
        <CardHeader>
          <CardTitle className="text-base">Planned Scope</CardTitle>
          <CardDescription>
            This module route is protected and wired into the application shell.
            Business logic and database tables will be built incrementally.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ul className="grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
            {plannedCapabilities.map((item) => (
              <li
                key={item}
                className="rounded-lg border border-border/60 bg-muted/30 px-3 py-2 text-foreground"
              >
                {item}
              </li>
            ))}
          </ul>
          <Link
            href="/home"
            className={buttonVariants({
              variant: "outline",
              size: "sm",
              className: "gap-1.5",
            })}
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
