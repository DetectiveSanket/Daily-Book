import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/shared/module-placeholder";

export const metadata: Metadata = {
  title: "Milestones | Personal Growth OS",
};

export default function MilestonesPage() {
  return (
    <ModulePlaceholder
      title="Personal Milestones"
      phase="Phase 3"
      description="Track larger personal and professional goals linked to your daily tasks and learning items."
      plannedCapabilities={[
        "Goal definition with target dates & priority",
        "Link canonical Tasks and LearningItems",
        "Derived progress from linked work items",
        "Milestone status & reflection notes",
      ]}
    />
  );
}
