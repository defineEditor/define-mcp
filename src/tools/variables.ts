import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { buildToolResponse, paginate } from "../services/formatters.js";
import {
  getEntityInputSchema,
  listDatasetVariablesInputSchema,
  listEntitiesInputSchema,
} from "../schemas/tools.js";
import { DefineXmlService } from "../services/defineParser.js";
import { nameSchema } from "../schemas/common.js";

export const registerVariableTools = (
  server: McpServer,
  defineService: DefineXmlService,
): void => {
  server.registerTool(
    "define_list_variables",
    {
      title: "List Dataset Variables",
      description:
        "List variables of a specific dataset from a loaded Define-XML document with pagination.",
      inputSchema: listDatasetVariablesInputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ document_id, dataset_name, offset, limit, response_format }) => {
      try {
        const variables = defineService.listAllVariables(
          document_id,
          dataset_name,
        );
        const page = paginate(variables, offset, limit);
        const output = {
          total: page.total,
          count: page.count,
          offset: page.offset,
          has_more: page.has_more,
          ...(page.next_offset !== undefined
            ? { next_offset: page.next_offset }
            : {}),
          variables: page.items,
        };

        return buildToolResponse(response_format, output, () => {
          const lines = [
            "# Variables",
            "",
            `Total: ${output.total}`,
            `Returned: ${output.count}`,
            `Offset: ${output.offset}`,
            "",
          ];

          for (const variable of output.variables) {
            lines.push(`- ${variable.name ?? "(no name)"}`);
          }

          return lines.join("\n");
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          content: [
            { type: "text", text: `Error listing variables: ${message}` },
          ],
        };
      }
    },
  );

  server.registerTool(
    "define_get_variable",
    {
      title: "Get Define-XML Variable",
      description:
        "Get a single variable by name and dataset name from a loaded Define-XML document.",
      inputSchema: getEntityInputSchema.extend({
        dataset_name: nameSchema.describe("Dataset name to get variable from."),
      }),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ document_id, name, dataset_name, response_format }) => {
      try {
        const output = defineService.getVariable(
          document_id,
          name,
          dataset_name,
        );

        return buildToolResponse(response_format, output, () => {
          const variableRecord = output;
          return [
            "# Variable",
            "",
            `- Dataset Name: ${dataset_name} ?? "N/A"}`,
            `- Name: ${variableRecord.name ?? "N/A"}`,
            `- Data Type: ${variableRecord.dataType ?? "N/A"}`,
          ].join("\n");
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          content: [
            { type: "text", text: `Error getting variable: ${message}` },
          ],
        };
      }
    },
  );
};
