"use client";

import { useMemo, useState } from "react";
import {
  BookOpen,
  Calendar,
  ExternalLink,
  Link2,
  Loader2,
  NotebookPen,
  Pencil,
  Plus,
  Save,
  Star,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  deleteJournalEntryAction,
  deleteLearningItemAction,
  deleteReferenceAction,
  saveJournalEntryAction,
  saveReferenceAction,
  updateLearningItemAction,
} from "@/lib/actions/learning";
import { cn } from "@/lib/utils";
import {
  buildCategoryTree,
  flattenCategoryTree,
} from "@/lib/utils/learning-metrics";
import type {
  CategoryRecord,
  DomainRecord,
  LearningItemRecord,
  LearningJournalEntryRecord,
  LearningPriority,
  LearningReferenceRecord,
  LearningReferenceType,
  LearningStatus,
} from "@/types/learning";
import {
  getPriorityMeta,
  getStatusMeta,
  LEARNING_PRIORITY_OPTIONS,
  LEARNING_REFERENCE_TYPES,
  LEARNING_STATUS_OPTIONS,
} from "./learning-constants";

interface LearningItemDetailDialogProps {
  item: LearningItemRecord | null;
  todayDate: string;
  domains: DomainRecord[];
  categories: CategoryRecord[];
  journalEntries: LearningJournalEntryRecord[];
  references: LearningReferenceRecord[];
  onClose: () => void;
  onItemUpdated: (item: LearningItemRecord) => void;
  onItemDeleted: (itemId: string) => void;
  onJournalSaved: (entry: LearningJournalEntryRecord) => void;
  onJournalDeleted: (entryId: string) => void;
  onReferenceSaved: (ref: LearningReferenceRecord) => void;
  onReferenceDeleted: (refId: string) => void;
}

export function LearningItemDetailDialog({
  item,
  todayDate,
  domains,
  categories,
  journalEntries,
  references,
  onClose,
  onItemUpdated,
  onItemDeleted,
  onJournalSaved,
  onJournalDeleted,
  onReferenceSaved,
  onReferenceDeleted,
}: LearningItemDetailDialogProps) {
  const [activeTab, setActiveTab] = useState<"details" | "journal" | "resources">(
    "details"
  );

  // Item edit state
  const [title, setTitle] = useState(item?.title ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [personalNotes, setPersonalNotes] = useState(
    item?.personalNotes ?? ""
  );
  const [domainId, setDomainId] = useState(item?.domainId ?? "");
  const [categoryId, setCategoryId] = useState(item?.categoryId ?? "");
  const [priority, setPriority] = useState<LearningPriority>(
    item?.priority ?? "medium"
  );
  const [status, setStatus] = useState<LearningStatus>(
    item?.status ?? "pending"
  );
  const [isRecommended, setIsRecommended] = useState(
    item?.isRecommended ?? false
  );
  const [startDate, setStartDate] = useState(item?.startDate ?? "");
  const [targetDate, setTargetDate] = useState(item?.targetDate ?? "");
  const [isSavingItem, setIsSavingItem] = useState(false);
  const [confirmDeleteItem, setConfirmDeleteItem] = useState(false);
  const [isDeletingItem, setIsDeletingItem] = useState(false);

  // Journal editor state
  const [journalFormOpen, setJournalFormOpen] = useState(false);
  const [editingEntry, setEditingEntry] =
    useState<LearningJournalEntryRecord | null>(null);
  const [entryDate, setEntryDate] = useState(todayDate);
  const [entryTitle, setEntryTitle] = useState("");
  const [whatLearned, setWhatLearned] = useState("");
  const [whatUnderstood, setWhatUnderstood] = useState("");
  const [difficulties, setDifficulties] = useState("");
  const [keyConcepts, setKeyConcepts] = useState("");
  const [practicalExperiments, setPracticalExperiments] = useState("");
  const [questions, setQuestions] = useState("");
  const [nextSteps, setNextSteps] = useState("");
  const [isSavingJournal, setIsSavingJournal] = useState(false);

  // Reference editor state
  const [refFormOpen, setRefFormOpen] = useState(false);
  const [editingRef, setEditingRef] =
    useState<LearningReferenceRecord | null>(null);
  const [refTitle, setRefTitle] = useState("");
  const [refUrl, setRefUrl] = useState("");
  const [refType, setRefType] = useState<LearningReferenceType>("article");
  const [refNotes, setRefNotes] = useState("");
  const [isSavingRef, setIsSavingRef] = useState(false);

  const flatCategories = useMemo(() => {
    if (!domainId) return [];
    const tree = buildCategoryTree(categories, domainId);
    return flattenCategoryTree(tree);
  }, [categories, domainId]);

  const itemJournal = useMemo(() => {
    if (!item) return [];
    return journalEntries
      .filter((e) => e.learningItemId === item.id)
      .sort(
        (a, b) =>
          b.entryDate.localeCompare(a.entryDate) ||
          b.createdAt.localeCompare(a.createdAt)
      );
  }, [journalEntries, item]);

  const itemReferences = useMemo(() => {
    if (!item) return [];
    return references.filter((r) => r.learningItemId === item.id);
  }, [references, item]);

  if (!item) return null;

  const statusMeta = getStatusMeta(status);
  const priorityMeta = getPriorityMeta(priority);

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Title is required.");
      return;
    }
    setIsSavingItem(true);
    try {
      const res = await updateLearningItemAction({
        id: item.id,
        title: title.trim(),
        description: description.trim(),
        personalNotes: personalNotes.trim(),
        domainId: domainId || null,
        categoryId: categoryId || null,
        priority,
        status,
        isRecommended,
        startDate: startDate || null,
        targetDate: targetDate || null,
      });
      if (!res.success || !res.data) {
        toast.error(res.error ?? "Failed to update learning topic.");
        return;
      }
      onItemUpdated(res.data);
      toast.success("Learning topic updated.");
    } finally {
      setIsSavingItem(false);
    }
  };

  const handleDeleteItem = async () => {
    setIsDeletingItem(true);
    try {
      const res = await deleteLearningItemAction(item.id);
      if (!res.success) {
        toast.error(res.error ?? "Failed to delete topic.");
        return;
      }
      toast.success("Learning topic deleted.");
      onItemDeleted(item.id);
      onClose();
    } finally {
      setIsDeletingItem(false);
    }
  };

  const openNewJournalForm = () => {
    setEditingEntry(null);
    setEntryDate(todayDate);
    setEntryTitle("");
    setWhatLearned("");
    setWhatUnderstood("");
    setDifficulties("");
    setKeyConcepts("");
    setPracticalExperiments("");
    setQuestions("");
    setNextSteps("");
    setJournalFormOpen(true);
  };

  const openEditJournalForm = (entry: LearningJournalEntryRecord) => {
    setEditingEntry(entry);
    setEntryDate(entry.entryDate);
    setEntryTitle(entry.title);
    setWhatLearned(entry.whatLearned);
    setWhatUnderstood(entry.whatUnderstood);
    setDifficulties(entry.difficulties);
    setKeyConcepts(entry.keyConcepts);
    setPracticalExperiments(entry.practicalExperiments);
    setQuestions(entry.questions);
    setNextSteps(entry.nextSteps);
    setJournalFormOpen(true);
  };

  const handleSaveJournal = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingJournal(true);
    try {
      const res = await saveJournalEntryAction({
        id: editingEntry?.id,
        learningItemId: item.id,
        entryDate,
        title: entryTitle.trim(),
        whatLearned: whatLearned.trim(),
        whatUnderstood: whatUnderstood.trim(),
        difficulties: difficulties.trim(),
        keyConcepts: keyConcepts.trim(),
        practicalExperiments: practicalExperiments.trim(),
        questions: questions.trim(),
        nextSteps: nextSteps.trim(),
        content: "",
      });

      if (!res.success || !res.data) {
        toast.error(res.error ?? "Failed to save journal entry.");
        return;
      }

      onJournalSaved(res.data);
      setJournalFormOpen(false);
      toast.success(
        editingEntry ? "Journal entry updated." : "Journal entry added."
      );
    } finally {
      setIsSavingJournal(false);
    }
  };

  const handleDeleteJournal = async (entryId: string) => {
    const res = await deleteJournalEntryAction(entryId);
    if (!res.success) {
      toast.error(res.error ?? "Failed to delete journal entry.");
      return;
    }
    onJournalDeleted(entryId);
    toast.success("Journal entry deleted.");
  };

  const openNewRefForm = () => {
    setEditingRef(null);
    setRefTitle("");
    setRefUrl("");
    setRefType("article");
    setRefNotes("");
    setRefFormOpen(true);
  };

  const openEditRefForm = (ref: LearningReferenceRecord) => {
    setEditingRef(ref);
    setRefTitle(ref.title);
    setRefUrl(ref.url);
    setRefType(ref.referenceType);
    setRefNotes(ref.notes);
    setRefFormOpen(true);
  };

  const handleSaveReference = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingRef(true);
    try {
      const res = await saveReferenceAction({
        id: editingRef?.id,
        learningItemId: item.id,
        title: refTitle.trim(),
        url: refUrl.trim(),
        referenceType: refType,
        notes: refNotes.trim(),
      });
      if (!res.success || !res.data) {
        toast.error(res.error ?? "Failed to save resource.");
        return;
      }
      onReferenceSaved(res.data);
      setRefFormOpen(false);
      toast.success(editingRef ? "Resource updated." : "Resource added.");
    } finally {
      setIsSavingRef(false);
    }
  };

  const handleDeleteReference = async (refId: string) => {
    const res = await deleteReferenceAction(refId);
    if (!res.success) {
      toast.error(res.error ?? "Failed to delete resource.");
      return;
    }
    onReferenceDeleted(refId);
    toast.success("Resource removed.");
  };

  return (
    <Dialog open={Boolean(item)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2 pr-8">
            <Badge className={cn("border", statusMeta.badgeClass)}>
              {statusMeta.label}
            </Badge>
            <Badge className={cn("border", priorityMeta.badgeClass)}>
              {priorityMeta.label} Priority
            </Badge>
            {isRecommended && (
              <Badge className="border-amber-500/30 bg-amber-500/15 text-amber-700 dark:text-amber-300">
                <Star className="mr-1 h-3 w-3 fill-amber-500 text-amber-500" />
                Recommended
              </Badge>
            )}
          </div>
          <DialogTitle className="text-xl">{item.title}</DialogTitle>
          <DialogDescription>
            {item.completedAt
              ? `Completed on ${item.completedAt.slice(0, 10)}`
              : item.startDate
                ? `Started ${item.startDate}`
                : "Manage details, learning journal entries, and external resources."}
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={activeTab}
          onValueChange={(v) =>
            setActiveTab(v as "details" | "journal" | "resources")
          }
          className="mt-2"
        >
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="details">
              <BookOpen className="h-4 w-4" />
              Details &amp; Notes
            </TabsTrigger>
            <TabsTrigger value="journal">
              <NotebookPen className="h-4 w-4" />
              Journal ({itemJournal.length})
            </TabsTrigger>
            <TabsTrigger value="resources">
              <Link2 className="h-4 w-4" />
              Resources ({itemReferences.length})
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: DETAILS & NOTES */}
          <TabsContent value="details" className="mt-4">
            <form onSubmit={handleSaveDetails} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="edit-title">Title *</Label>
                <Input
                  id="edit-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-desc">Description</Label>
                <textarea
                  id="edit-desc"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Why this topic matters and what you aim to learn..."
                  className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring dark:bg-input/30"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-domain">Domain</Label>
                  <select
                    id="edit-domain"
                    value={domainId}
                    onChange={(e) => {
                      setDomainId(e.target.value);
                      setCategoryId("");
                    }}
                    className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring dark:bg-input/30"
                  >
                    <option value="">Unassigned</option>
                    {domains.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="edit-category">Category</Label>
                  <select
                    id="edit-category"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    disabled={!domainId || flatCategories.length === 0}
                    className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring disabled:opacity-50 dark:bg-input/30"
                  >
                    <option value="">None</option>
                    {flatCategories.map(({ category, depth }) => (
                      <option key={category.id} value={category.id}>
                        {"\u00A0\u00A0".repeat(depth)}
                        {depth > 0 ? "↳ " : ""}
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-priority">Priority</Label>
                  <select
                    id="edit-priority"
                    value={priority}
                    onChange={(e) =>
                      setPriority(e.target.value as LearningPriority)
                    }
                    className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring dark:bg-input/30"
                  >
                    {LEARNING_PRIORITY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="edit-status">Status</Label>
                  <select
                    id="edit-status"
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as LearningStatus)
                    }
                    className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring dark:bg-input/30"
                  >
                    {LEARNING_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-start">Start Date</Label>
                  <Input
                    id="edit-start"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="edit-target">Target Date</Label>
                  <Input
                    id="edit-target"
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-personal-notes">Personal Notes</Label>
                <textarea
                  id="edit-personal-notes"
                  rows={4}
                  value={personalNotes}
                  onChange={(e) => setPersonalNotes(e.target.value)}
                  placeholder="Scratchpad, key takeaways, or study plan..."
                  className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring dark:bg-input/30"
                />
              </div>

              <button
                type="button"
                onClick={() => setIsRecommended((v) => !v)}
                className={cn(
                  "flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm transition-colors",
                  isRecommended
                    ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                    : "border-border bg-muted/30 text-muted-foreground hover:bg-muted/60"
                )}
              >
                <span className="flex items-center gap-2 font-medium">
                  <Star
                    className={cn(
                      "h-4 w-4",
                      isRecommended && "fill-amber-500 text-amber-500"
                    )}
                  />
                  Recommended Topic
                </span>
                <span className="text-xs">
                  {isRecommended ? "Yes" : "No"}
                </span>
              </button>

              <DialogFooter className="flex-wrap justify-between gap-2 pt-2">
                <div>
                  {!confirmDeleteItem ? (
                    <Button
                      type="button"
                      variant="ghost"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => setConfirmDeleteItem(true)}
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete Topic
                    </Button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={handleDeleteItem}
                        disabled={isDeletingItem}
                      >
                        {isDeletingItem && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        )}
                        Confirm Delete
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setConfirmDeleteItem(false)}
                      >
                        Cancel
                      </Button>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Button type="button" variant="outline" onClick={onClose}>
                    Close
                  </Button>
                  <Button type="submit" disabled={isSavingItem}>
                    {isSavingItem ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    Save Changes
                  </Button>
                </div>
              </DialogFooter>
            </form>
          </TabsContent>

          {/* TAB 2: LEARNING JOURNAL */}
          <TabsContent value="journal" className="mt-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground">
                Record dated reflections, key concepts, experiments, and open
                questions.
              </p>
              {!journalFormOpen && (
                <Button size="sm" onClick={openNewJournalForm}>
                  <Plus className="h-4 w-4" />
                  New Entry
                </Button>
              )}
            </div>

            {journalFormOpen && (
              <form
                onSubmit={handleSaveJournal}
                className="space-y-3 rounded-xl border bg-muted/20 p-4"
              >
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold">
                    {editingEntry ? "Edit Journal Entry" : "New Journal Entry"}
                  </h4>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setJournalFormOpen(false)}
                  >
                    Cancel
                  </Button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="journal-date">Date *</Label>
                    <Input
                      id="journal-date"
                      type="date"
                      value={entryDate}
                      onChange={(e) => setEntryDate(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="journal-title">Session Title (Optional)</Label>
                    <Input
                      id="journal-title"
                      value={entryTitle}
                      onChange={(e) => setEntryTitle(e.target.value)}
                      placeholder="e.g., Deep dive into indexing"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="j-learned">What I learned today</Label>
                    <textarea
                      id="j-learned"
                      rows={2}
                      value={whatLearned}
                      onChange={(e) => setWhatLearned(e.target.value)}
                      placeholder="Key facts, tutorials, or insights..."
                      className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring dark:bg-input/30"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="j-understood">What I understood</Label>
                    <textarea
                      id="j-understood"
                      rows={2}
                      value={whatUnderstood}
                      onChange={(e) => setWhatUnderstood(e.target.value)}
                      placeholder="Mental models that clicked..."
                      className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring dark:bg-input/30"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="j-difficult">What I found difficult</Label>
                    <textarea
                      id="j-difficult"
                      rows={2}
                      value={difficulties}
                      onChange={(e) => setDifficulties(e.target.value)}
                      placeholder="Confusing parts or blockers..."
                      className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring dark:bg-input/30"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="j-concepts">Important concepts</Label>
                    <textarea
                      id="j-concepts"
                      rows={2}
                      value={keyConcepts}
                      onChange={(e) => setKeyConcepts(e.target.value)}
                      placeholder="Core terms, APIs, or principles..."
                      className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring dark:bg-input/30"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="j-experiments">
                      Practical implementation / experiments
                    </Label>
                    <textarea
                      id="j-experiments"
                      rows={2}
                      value={practicalExperiments}
                      onChange={(e) => setPracticalExperiments(e.target.value)}
                      placeholder="Code written, demos built, tests run..."
                      className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring dark:bg-input/30"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="j-questions">Questions I still have</Label>
                    <textarea
                      id="j-questions"
                      rows={2}
                      value={questions}
                      onChange={(e) => setQuestions(e.target.value)}
                      placeholder="Open questions to research next..."
                      className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring dark:bg-input/30"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="j-next">Next steps</Label>
                  <textarea
                    id="j-next"
                    rows={2}
                    value={nextSteps}
                    onChange={(e) => setNextSteps(e.target.value)}
                    placeholder="Concrete next action for your next study session..."
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring dark:bg-input/30"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setJournalFormOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" disabled={isSavingJournal}>
                    {isSavingJournal && (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    )}
                    {editingEntry ? "Update Entry" : "Save Entry"}
                  </Button>
                </div>
              </form>
            )}

            {itemJournal.length === 0 && !journalFormOpen ? (
              <div className="rounded-xl border border-dashed py-10 text-center">
                <NotebookPen className="mx-auto mb-2 h-8 w-8 text-muted-foreground/60" />
                <p className="text-sm font-medium">No journal entries yet</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Capture what you learned, practiced, or still have questions
                  about.
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-3"
                  onClick={openNewJournalForm}
                >
                  <Plus className="h-4 w-4" />
                  Write First Entry
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {itemJournal.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl border bg-card p-4 shadow-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-xs">
                            <Calendar className="mr-1 h-3 w-3" />
                            {entry.entryDate}
                          </Badge>
                          {entry.title && (
                            <span className="font-semibold">{entry.title}</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => openEditJournalForm(entry)}
                          aria-label="Edit journal entry"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => handleDeleteJournal(entry.id)}
                          aria-label="Delete journal entry"
                        >
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </div>
                    </div>

                    <div className="mt-3 grid gap-2.5 text-sm sm:grid-cols-2">
                      {entry.whatLearned && (
                        <div className="rounded-lg bg-muted/30 p-2.5">
                          <p className="text-xs font-semibold text-primary">
                            What I learned today
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-foreground/90">
                            {entry.whatLearned}
                          </p>
                        </div>
                      )}
                      {entry.whatUnderstood && (
                        <div className="rounded-lg bg-muted/30 p-2.5">
                          <p className="text-xs font-semibold text-success">
                            What I understood
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-foreground/90">
                            {entry.whatUnderstood}
                          </p>
                        </div>
                      )}
                      {entry.difficulties && (
                        <div className="rounded-lg bg-muted/30 p-2.5">
                          <p className="text-xs font-semibold text-warning">
                            What I found difficult
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-foreground/90">
                            {entry.difficulties}
                          </p>
                        </div>
                      )}
                      {entry.keyConcepts && (
                        <div className="rounded-lg bg-muted/30 p-2.5">
                          <p className="text-xs font-semibold text-foreground">
                            Important concepts
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-foreground/90">
                            {entry.keyConcepts}
                          </p>
                        </div>
                      )}
                      {entry.practicalExperiments && (
                        <div className="rounded-lg bg-muted/30 p-2.5">
                          <p className="text-xs font-semibold text-foreground">
                            Practical implementation / experiments
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-foreground/90">
                            {entry.practicalExperiments}
                          </p>
                        </div>
                      )}
                      {entry.questions && (
                        <div className="rounded-lg bg-muted/30 p-2.5">
                          <p className="text-xs font-semibold text-destructive">
                            Questions I still have
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-foreground/90">
                            {entry.questions}
                          </p>
                        </div>
                      )}
                      {entry.nextSteps && (
                        <div className="rounded-lg bg-muted/30 p-2.5 sm:col-span-2">
                          <p className="text-xs font-semibold text-primary">
                            Next steps
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-foreground/90">
                            {entry.nextSteps}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* TAB 3: RESOURCES & LINKS */}
          <TabsContent value="resources" className="mt-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground">
                Save documentation, articles, videos, books, and courses for
                this topic.
              </p>
              {!refFormOpen && (
                <Button size="sm" onClick={openNewRefForm}>
                  <Plus className="h-4 w-4" />
                  Add Resource
                </Button>
              )}
            </div>

            {refFormOpen && (
              <form
                onSubmit={handleSaveReference}
                className="space-y-3 rounded-xl border bg-muted/20 p-4"
              >
                <h4 className="font-semibold">
                  {editingRef ? "Edit Resource" : "Add Learning Resource"}
                </h4>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="ref-title">Title *</Label>
                    <Input
                      id="ref-title"
                      value={refTitle}
                      onChange={(e) => setRefTitle(e.target.value)}
                      placeholder="e.g., Official Next.js Docs"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="ref-type">Type</Label>
                    <select
                      id="ref-type"
                      value={refType}
                      onChange={(e) =>
                        setRefType(e.target.value as LearningReferenceType)
                      }
                      className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring dark:bg-input/30"
                    >
                      {LEARNING_REFERENCE_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="ref-url">URL *</Label>
                  <Input
                    id="ref-url"
                    type="url"
                    value={refUrl}
                    onChange={(e) => setRefUrl(e.target.value)}
                    placeholder="https://..."
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="ref-notes">Notes (Optional)</Label>
                  <Input
                    id="ref-notes"
                    value={refNotes}
                    onChange={(e) => setRefNotes(e.target.value)}
                    placeholder="Key chapters or timestamp..."
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setRefFormOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" disabled={isSavingRef}>
                    {isSavingRef && (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    )}
                    {editingRef ? "Update Resource" : "Save Resource"}
                  </Button>
                </div>
              </form>
            )}

            {itemReferences.length === 0 && !refFormOpen ? (
              <div className="rounded-xl border border-dashed py-10 text-center">
                <Link2 className="mx-auto mb-2 h-8 w-8 text-muted-foreground/60" />
                <p className="text-sm font-medium">No resources linked yet</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Attach articles, docs, videos, or courses to keep everything
                  in one place.
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-3"
                  onClick={openNewRefForm}
                >
                  <Plus className="h-4 w-4" />
                  Add First Resource
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                {itemReferences.map((ref) => (
                  <div
                    key={ref.id}
                    className="flex items-start justify-between gap-3 rounded-xl border bg-card p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary" className="capitalize">
                          {ref.referenceType}
                        </Badge>
                        <a
                          href={ref.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
                        >
                          <span className="truncate">{ref.title}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                        </a>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {ref.url}
                      </p>
                      {ref.notes && (
                        <p className="mt-1 text-xs text-foreground/80">
                          {ref.notes}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => openEditRefForm(ref)}
                        aria-label="Edit resource"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => handleDeleteReference(ref.id)}
                        aria-label="Delete resource"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
