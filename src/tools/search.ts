import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { buildToolResponse } from "../services/formatters.js";
import { searchInputSchema } from "../schemas/tools.js";
import { DefineXmlService } from "../services/defineParser.js";

export const registerSearchTools = (
  server: McpServer,
  defineService: DefineXmlService,
): void => {
  server.registerTool(
    "define_search",
    {
      title: "Search Define-XML Entities",
      description:
        "Search across datasets, variables, codelists, and ARM results in a loaded Define-XML document.",
      inputSchema: searchInputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ document_id, query, response_format }) => {
      try {
        const output = defineService.search(document_id, query);

        return buildToolResponse(response_format, output, () => {
          return [
            `# Search Results for "${query}"`,
            "",
            `- Datasets: ${output.counts.datasets}`,
            `- Variables: ${output.counts.variables}`,
            `- Codelists: ${output.counts.codelists}`,
            `- ARM Results: ${output.counts.arm_results}`,
          ].join("\n");
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          content: [
            { type: "text", text: `Error searching document: ${message}` },
          ],
        };
      }
    },
  );
};
