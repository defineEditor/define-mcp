import { z } from "zod";
import { DEFAULT_LIMIT, MAX_LIMIT } from "../constants.js";

export const responseFormatSchema = z
  .enum(["json", "markdown"])
  .default("markdown")
  .describe("Response format: 'json' or 'markdown'.");

export const paginationSchema = z.object({
  offset: z
    .number()
    .int()
    .min(0)
    .default(0)
    .describe("Number of records to skip."),
  limit: z
    .number()
    .int()
    .min(1)
    .max(MAX_LIMIT)
    .default(DEFAULT_LIMIT)
    .describe(`Maximum records to return (1-${MAX_LIMIT}).`),
});

export const documentIdSchema = z
  .string()
  .min(1)
  .describe("ID returned by define_load_document.");

export const nameSchema = z.string().min(1).describe("Entity name identifier.");
