"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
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
import {
  createTaskSchema,
  type CreateTaskInput,
} from "@/lib/validations/task";
import type { DashboardCategory } from "@/types/dashboard";

export function TaskCreateDialog({
  open,
  defaultDate,
  categories,
  onOpenChange,
  onCreateTask,
}: {
  open: boolean;
  defaultDate: string;
  categories: DashboardCategory[];
  onOpenChange: (open: boolean) => void;
  onCreateTask: (input: CreateTaskInput) => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateTaskInput>({
    resolver: zodResolver(createTaskSchema),
    defaultValues: {
      title: "",
      description: "",
      priority: "medium",
      category: categories[0]?.name ?? "General",
      scheduledDate: defaultDate,
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        title: "",
        description: "",
        priority: "medium",
        category: categories[0]?.name ?? "General",
        scheduledDate: defaultDate,
      });
    }
  }, [open, defaultDate, categories, reset]);

  function onSubmit(values: CreateTaskInput) {
    onCreateTask(values);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add task</DialogTitle>
          <DialogDescription>
            Schedule a task for {defaultDate} or choose another date.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="modal-task-title">Task title</Label>
            <Input
              id="modal-task-title"
              placeholder="What will you accomplish?"
              autoFocus
              {...register("title")}
            />
            {errors.title && (
              <p className="text-xs text-destructive">{errors.title.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="modal-task-desc">Notes (optional)</Label>
            <Input
              id="modal-task-desc"
              placeholder="Optional context or outcome"
              {...register("description")}
            />
            {errors.description && (
              <p className="text-xs text-destructive">
                {errors.description.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="modal-task-priority">Priority</Label>
              <select
                id="modal-task-priority"
                className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                {...register("priority")}
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="modal-task-category">Category</Label>
              <select
                id="modal-task-category"
                className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                {...register("category")}
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="modal-task-date">Date</Label>
              <Input
                id="modal-task-date"
                type="date"
                {...register("scheduledDate")}
              />
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting} className="gap-1.5">
              <Plus className="h-4 w-4" />
              Save task
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
