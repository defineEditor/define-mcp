import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { buildToolResponse, paginate } from "../services/formatters.js";
import {
  getDatasetInputSchema,
  listEntitiesInputSchema,
} from "../schemas/tools.js";
import { DefineXmlService } from "../services/defineParser.js";

export const registerDatasetTools = (
  server: McpServer,
  defineService: DefineXmlService,
): void => {
  server.registerTool(
    "define_list_datasets",
    {
      title: "List Define-XML Datasets",
      description:
        "List datasets (ItemGroupDef) from a loaded Define-XML document with pagination.",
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
        const datasets = defineService.listDatasets(document_id);
        const page = paginate(datasets, offset, limit);
        const output = {
          total: page.total,
          count: page.count,
          offset: page.offset,
          has_more: page.has_more,
          ...(page.next_offset !== undefined
            ? { next_offset: page.next_offset }
            : {}),
          datasets: page.items,
        };

        return buildToolResponse(response_format, output, () => {
          const lines = [
            "# Datasets",
            "",
            `Total: ${output.total}`,
            `Returned: ${output.count}`,
            `Offset: ${output.offset}`,
            "",
          ];

          for (const dataset of output.datasets) {
            lines.push(
              `- ${dataset.name ?? "(no name)"} (${dataset.oid ?? "no OID"})`,
            );
          }

          return lines.join("\n");
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          content: [
            { type: "text", text: `Error listing datasets: ${message}` },
          ],
        };
      }
    },
  );

  server.registerTool(
    "define_get_dataset",
    {
      title: "Get Define-XML Dataset",
      description:
        "Get a single dataset by OID or name from a loaded Define-XML document.",
      inputSchema: getDatasetInputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ document_id, name, include_variables, response_format }) => {
      try {
        const data = defineService.getDataset(document_id, name);
        const output = {
          dataset: data.dataset,
          ...(include_variables ? { variables: data.variables } : {}),
        };

        return buildToolResponse(response_format, output, () => {
          const datasetRecord = output.dataset;
          const lines = [
            "# Dataset",
            "",
            `- Name: ${datasetRecord.name ?? "N/A"}`,
            `- Label: ${datasetRecord.label ?? "N/A"}`,
          ];

          if (include_variables) {
            const variableList = Array.isArray(output.variables)
              ? output.variables.map((v) => v.name ?? "N/A").join(", ")
              : "N/A";
            lines.push(`- Variables: ${variableList}`);
          }

          return lines.join("\n");
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          content: [
            { type: "text", text: `Error getting dataset: ${message}` },
          ],
        };
      }
    },
  );
};
