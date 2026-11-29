"use client";

import { useState } from "react";
import { Archive, CalendarCheck2, MoonStar, Sun } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type EndNoteTab = "plan" | "eod" | "all";

export function EndNoteShell({
  initialTab = "plan",
}: {
  initialTab?: EndNoteTab;
}) {
  const [activeTab, setActiveTab] = useState<EndNoteTab>(initialTab);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">END Note</h2>
          <p className="text-sm text-muted-foreground">
            Distinct workflows for morning planning, end-of-day diary writing,
            and reviewing past entries.
          </p>
        </div>
        <Badge variant="outline" className="w-fit">
          Module Shell &middot; Phase 1
        </Badge>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(value) => setActiveTab(value as EndNoteTab)}
        className="space-y-4"
      >
        <TabsList className="grid w-full grid-cols-3 sm:w-auto sm:inline-grid">
          <TabsTrigger value="plan" className="gap-1.5">
            <Sun className="h-4 w-4" />
            <span>Today&apos;s Plan</span>
          </TabsTrigger>
          <TabsTrigger value="eod" className="gap-1.5">
            <MoonStar className="h-4 w-4" />
            <span>End of Day</span>
          </TabsTrigger>
          <TabsTrigger value="all" className="gap-1.5">
            <Archive className="h-4 w-4" />
            <span>All End Notes</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="plan" className="space-y-4">
          <Card className="border-border/70">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <CalendarCheck2 className="h-4 w-4 text-primary" />
                  Today&apos;s Plan
                </CardTitle>
                <Badge variant="secondary">Planning Mode</Badge>
              </div>
              <CardDescription>
                Intentional scheduling for today: Tomorrow&apos;s Focus
                selections, carried-forward tasks, and planned activities.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-dashed border-border p-4">
                <p className="text-sm font-medium">Tomorrow&apos;s Focus (1–3)</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Top priority focus tasks linked to canonical Task records
                  without duplication.
                </p>
              </div>
              <div className="rounded-xl border border-dashed border-border p-4">
                <p className="text-sm font-medium">Carried Forward &amp; Planned</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Tasks scheduled for today plus unfinished items carried
                  forward with full postponement history.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="eod" className="space-y-4">
          <Card className="border-border/70">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <MoonStar className="h-4 w-4 text-primary" />
                  End of Day Reflection
                </CardTitle>
                <Badge variant="secondary">Diary Mode</Badge>
              </div>
              <CardDescription>
                Capture what actually happened: accomplishments, pending items,
                unplanned work, blockers, lessons learned, and day rating.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-dashed border-border p-4">
                <p className="text-sm font-medium">Daily Summary &amp; Prompts</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Structured reflection prompts (what went well, challenges,
                  what I learned) with autosave and draft recovery.
                </p>
              </div>
              <div className="rounded-xl border border-dashed border-border p-4">
                <p className="text-sm font-medium">
                  Actual vs. Planned Activities
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Log unplanned activities alongside planned tasks without
                  overwriting your original plan.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="all" className="space-y-4">
          <Card className="border-border/70">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Archive className="h-4 w-4 text-primary" />
                  All End Notes
                </CardTitle>
                <Badge variant="secondary">Archive</Badge>
              </div>
              <CardDescription>
                Browse, search, and revisit past daily entries by local calendar
                date.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-xl border border-dashed border-border p-6 text-center">
                <p className="text-sm font-medium">No daily entries yet</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Once the DailyNote &amp; TaskOccurrence tables are added in
                  the next stage, one primary daily entry per local date will
                  appear here.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
