import { z } from "zod";
import { isValidIsoDate } from "@/lib/utils/date";

export const reportQuerySchema = z.object({
  type: z.enum(["daily", "weekly", "monthly"]).default("daily"),
  date: z
    .string()
    .optional()
    .refine(
      (val) => !val || isValidIsoDate(val),
      "Date must be a valid YYYY-MM-DD calendar date"
    ),
});

export type ReportQueryInput = z.infer<typeof reportQuerySchema>;
