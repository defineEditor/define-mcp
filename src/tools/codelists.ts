import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { buildToolResponse, paginate } from "../services/formatters.js";
import {
  getCodelistInputSchema,
  listEntitiesInputSchema,
} from "../schemas/tools.js";
import { DefineXmlService } from "../services/defineParser.js";

export const registerCodelistTools = (
  server: McpServer,
  defineService: DefineXmlService,
): void => {
  server.registerTool(
    "define_list_codelists",
    {
      title: "List Define-XML Codelists",
      description:
        "List codelists from a loaded Define-XML document with pagination.",
      inputSchema: listEntitiesInputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ document_id, offset, limit, response_format }) => {
      try {
        const codelists = defineService.listCodelists(document_id);
        const page = paginate(codelists, offset, limit);
        const output = {
          total: page.total,
          count: page.count,
          offset: page.offset,
          has_more: page.has_more,
          ...(page.next_offset !== undefined
            ? { next_offset: page.next_offset }
            : {}),
          codelists: page.items,
        };

        return buildToolResponse(response_format, output, () => {
          const lines = [
            "# Codelists",
            "",
            `Total: ${output.total}`,
            `Returned: ${output.count}`,
            `Offset: ${output.offset}`,
            "",
          ];

          for (const codelist of output.codelists) {
            lines.push(`- ${codelist.name ?? "(no name)"}`);
          }

          return lines.join("\n");
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          content: [
            { type: "text", text: `Error listing codelists: ${message}` },
          ],
        };
      }
    },
  );

  server.registerTool(
    "define_get_codelist",
    {
      title: "Get Define-XML Codelist",
      description:
        "Get a single codelist by name from a loaded Define-XML document.",
      inputSchema: getCodelistInputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ document_id, name, include_terms, response_format }) => {
      try {
        const data = defineService.getCodelist(document_id, name || "");
        const isExternal = data.isExternal;
        const output: Partial<typeof data> = data;
        if (!isExternal && !include_terms && "items" in output) {
          delete output.items;
        }

        return buildToolResponse(response_format, output, () => {
          const lines = [
            "# Codelist",
            "",
            `- Name: ${output.name ?? "N/A"}`,
            `- Data Type: ${output.dataType ?? "N/A"}`,
          ];

          if (include_terms && !isExternal && "items" in output) {
            const itemCount = Array.isArray(output.items)
              ? output.items.length
              : 0;
            lines.push(`- Terms: ${itemCount}`);
          } else if (isExternal) {
            lines.push(
              "- Note: This codelist is external and terms are not included.",
            );
          }

          return lines.join("\n");
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          content: [
            { type: "text", text: `Error getting codelist: ${message}` },
          ],
        };
      }
    },
  );
};
