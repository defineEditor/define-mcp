import { z } from "zod";
import {
  documentIdSchema,
  nameSchema,
  paginationSchema,
  responseFormatSchema,
} from "./common.js";

export const loadDocumentInputSchema = z
  .object({
    file_path: z
      .string()
      .min(1)
      .describe("Absolute or relative path to Define-XML file."),
    response_format: responseFormatSchema,
  })
  .strict();

export const closeDocumentInputSchema = z
  .object({
    document_id: documentIdSchema,
    response_format: responseFormatSchema,
  })
  .strict();

export const reloadDocumentInputSchema = z
  .object({
    document_id: documentIdSchema,
    response_format: responseFormatSchema,
  })
  .strict();

export const metadataSummaryInputSchema = z
  .object({
    document_id: documentIdSchema,
    response_format: responseFormatSchema,
  })
  .strict();

export const listEntitiesInputSchema = z
  .object({
    document_id: documentIdSchema,
    offset: paginationSchema.shape.offset,
    limit: paginationSchema.shape.limit,
    response_format: responseFormatSchema,
  })
  .strict();

export const listDatasetVariablesInputSchema = z
  .object({
    document_id: documentIdSchema,
    dataset_name: nameSchema.describe("Dataset name to list variables for."),
    offset: paginationSchema.shape.offset,
    limit: paginationSchema.shape.limit,
    response_format: responseFormatSchema,
  })
  .strict();

export const getEntityInputSchema = z
  .object({
    document_id: documentIdSchema,
    name: nameSchema,
    response_format: responseFormatSchema,
  })
  .strict();

export const getDatasetInputSchema = getEntityInputSchema.extend({
  include_variables: z
    .boolean()
    .default(true)
    .describe("When true, include dataset variables in response."),
});

export const getArmInputSchema = z
  .object({
    document_id: documentIdSchema,
    oid: z.string().min(1),
    response_format: responseFormatSchema,
  })
  .strict();

export const getCodelistInputSchema = getEntityInputSchema.extend({
  include_terms: z
    .boolean()
    .default(true)
    .describe("When true, include codelist terms in response."),
});

export const searchInputSchema = z
  .object({
    document_id: documentIdSchema,
    query: z.string().min(1).describe("Case-insensitive search text."),
    response_format: responseFormatSchema,
  })
  .strict();
