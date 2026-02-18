import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { buildToolResponse, paginate } from "../services/formatters.js";
import {
  getArmInputSchema,
  listEntitiesInputSchema,
} from "../schemas/tools.js";
import { DefineXmlService } from "../services/defineParser.js";

export const registerArmTools = (
  server: McpServer,
  defineService: DefineXmlService,
): void => {
  server.registerTool(
    "define_list_arm_results",
    {
      title: "List Define-XML ARM Results",
      description:
        "List ARM analysis results from a loaded Define-XML document (empty when ARM not present).",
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
        const armResults = defineService.listArmResults(document_id);
        const page = paginate(armResults, offset, limit);
        const output = {
          total: page.total,
          count: page.count,
          offset: page.offset,
          has_more: page.has_more,
          ...(page.next_offset !== undefined
            ? { next_offset: page.next_offset }
            : {}),
          arm_results: page.items,
        };

        return buildToolResponse(response_format, output, () => {
          const lines = [
            "# ARM Analysis Results",
            "",
            `Total: ${output.total}`,
            `Returned: ${output.count}`,
            `Offset: ${output.offset}`,
            "",
          ];

          for (const armResult of output.arm_results) {
            lines.push(`- ${armResult.oid ?? "no OID"}`);
          }

          return lines.join("\n");
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          content: [
            { type: "text", text: `Error listing ARM results: ${message}` },
          ],
        };
      }
    },
  );

  server.registerTool(
    "define_get_arm_result",
    {
      title: "Get Define-XML ARM Result",
      description:
        "Get a single ARM analysis result by OID or name from a loaded Define-XML document.",
      inputSchema: getArmInputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ document_id, oid, response_format }) => {
      try {
        const output = defineService.getArmResult(document_id, oid);

        return buildToolResponse(response_format, output, () => {
          const analysisResult = output.analysisResult as {
            OID?: string;
            Name?: string;
          };
          const datasetCount = Array.isArray(output.analysisDatasets)
            ? output.analysisDatasets.length
            : 0;

          return [
            "# ARM Analysis Result",
            "",
            `- OID: ${analysisResult.OID ?? "N/A"}`,
            `- Name: ${analysisResult.Name ?? "N/A"}`,
            `- Analysis Datasets: ${datasetCount}`,
          ].join("\n");
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          content: [
            { type: "text", text: `Error getting ARM result: ${message}` },
          ],
        };
      }
    },
  );
};
