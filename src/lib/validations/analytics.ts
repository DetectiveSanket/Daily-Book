import { differenceInCalendarDays, parseISO } from "date-fns";
import { z } from "zod";
import { MAX_CUSTOM_RANGE_DAYS } from "../utils/analytics-date";
import { isValidIsoDate } from "../utils/date";

export const analyticsQuerySchema = z
  .object({
    preset: z
      .enum(["today", "7d", "30d", "90d", "year", "custom"])
      .default("30d"),
    from: z
      .string()
      .trim()
      .optional()
      .refine((val) => !val || isValidIsoDate(val), {
        message: "Start date must be a valid YYYY-MM-DD date",
      }),
    to: z
      .string()
      .trim()
      .optional()
      .refine((val) => !val || isValidIsoDate(val), {
        message: "End date must be a valid YYYY-MM-DD date",
      }),
  })
  .refine(
    (data) => {
      if (data.preset === "custom") {
        return Boolean(data.from && data.to);
      }
      return true;
    },
    {
      message: "Custom date range requires both start and end dates",
      path: ["from"],
    }
  )
  .refine(
    (data) => {
      if (data.from && data.to) {
        return data.from <= data.to;
      }
      return true;
    },
    {
      message: "Start date must be on or before end date",
      path: ["from"],
    }
  )
  .refine(
    (data) => {
      if (data.from && data.to) {
        const span =
          differenceInCalendarDays(parseISO(data.to), parseISO(data.from)) + 1;
        return span <= MAX_CUSTOM_RANGE_DAYS;
      }
      return true;
    },
    {
      message: `Custom date range cannot exceed ${MAX_CUSTOM_RANGE_DAYS} days`,
      path: ["to"],
    }
  );
