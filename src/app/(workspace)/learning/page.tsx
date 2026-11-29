import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/shared/module-placeholder";

export const metadata: Metadata = {
  title: "Learning | Personal Growth OS",
};

export default function LearningPage() {
  return (
    <ModulePlaceholder
      title="Learning / Exploration"
      phase="Phase 2"
      description="Capture topics to learn, organize by domains and categories, and maintain a dated learning journal."
      plannedCapabilities={[
        "Quick learning capture",
        "Nested domains & categories",
        "Independent status, priority & recommended flag",
        "Dated learning journal entries & references",
      ]}
    />
  );
}
