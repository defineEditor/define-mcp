import { PaginationOutput, ResponseFormat } from "../types.js";

export interface ToolResponse extends Record<string, unknown> {
  content: Array<{ type: "text"; text: string }>;
  structuredContent: Record<string, unknown>;
}

export const paginate = <T>(
  items: T[],
  offset: number,
  limit: number,
): PaginationOutput<T> => {
  const pageItems = items.slice(offset, offset + limit);
  const hasMore = offset + pageItems.length < items.length;

  return {
    total: items.length,
    count: pageItems.length,
    offset,
    has_more: hasMore,
    ...(hasMore ? { next_offset: offset + pageItems.length } : {}),
    items: pageItems,
  };
};

export const toText = (
  format: ResponseFormat,
  data: object,
  markdownBuilder: () => string,
): string => {
  if (format === "json") {
    return JSON.stringify(data, null, 2);
  }

  return markdownBuilder();
};

export const buildToolResponse = (
  format: ResponseFormat,
  data: object,
  markdownBuilder: () => string,
): ToolResponse => {
  const text = toText(format, data, markdownBuilder);

  return {
    content: [{ type: "text", text }],
    structuredContent: data as Record<string, unknown>,
  };
};
