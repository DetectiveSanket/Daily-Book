import { z } from "zod";
import type { SearchModule } from "@/types/search";

export const SEARCH_MODULES: readonly SearchModule[] = [
  "all",
  "tasks",
  "end_notes",
  "learning",
  "inbox",
  "milestones",
] as const;

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const searchQuerySchema = z
  .object({
    q: z
      .string()
      .trim()
      .min(1, "Enter a search term")
      .max(120, "Search query must be 120 characters or fewer"),
    module: z.enum(SEARCH_MODULES).default("all"),
    status: z
      .string()
      .trim()
      .max(40)
      .optional()
      .transform((val) => (!val || val === "all" ? undefined : val)),
    dateFrom: z
      .string()
      .trim()
      .optional()
      .refine((val) => !val || isoDateRegex.test(val), {
        message: "dateFrom must be YYYY-MM-DD",
      })
      .transform((val) => (val ? val : undefined)),
    dateTo: z
      .string()
      .trim()
      .optional()
      .refine((val) => !val || isoDateRegex.test(val), {
        message: "dateTo must be YYYY-MM-DD",
      })
      .transform((val) => (val ? val : undefined)),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    offset: z.coerce.number().int().min(0).max(5000).default(0),
  })
  .refine(
    (data) => {
      if (data.dateFrom && data.dateTo) {
        return data.dateFrom <= data.dateTo;
      }
      return true;
    },
    {
      message: "Start date must be on or before end date",
      path: ["dateFrom"],
    }
  );

export type SearchQueryInput = z.infer<typeof searchQuerySchema>;
