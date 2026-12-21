import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Personal Growth OS",
    short_name: "Growth OS",
    description:
      "Daily tasks, END Note reflections, learning workspace, and personal milestones.",
    start_url: "/home",
    display: "standalone",
    background_color: "#090d16",
    theme_color: "#0d9488",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
    shortcuts: [
      {
        name: "Today's Plan & Add Task",
        short_name: "Today's Plan",
        description: "Add tasks or update today's plan",
        url: "/end-note?tab=plan",
      },
      {
        name: "Update Pending Tasks",
        short_name: "Tasks",
        description: "Update task statuses across all categories",
        url: "/tasks?tab=pending",
      },
      {
        name: "Complete END Note",
        short_name: "END Note",
        description: "Complete your end-of-day reflection",
        url: "/end-note?tab=eod",
      },
    ],
  };
}
