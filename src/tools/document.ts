import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { buildToolResponse } from "../services/formatters.js";
import {
  closeDocumentInputSchema,
  loadDocumentInputSchema,
  metadataSummaryInputSchema,
  reloadDocumentInputSchema,
} from "../schemas/tools.js";
import { DefineXmlService } from "../services/defineParser.js";

export const registerDocumentTools = (
  server: McpServer,
  defineService: DefineXmlService,
): void => {
  server.registerTool(
    "define_load_document",
    {
      title: "Load Define-XML Document",
      description:
        "Load and parse a local Define-XML file. Returns a document_id for subsequent tool calls.",
      inputSchema: loadDocumentInputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ file_path, response_format }) => {
      try {
        const metadata = await defineService.loadDocument(file_path);
        const output = {
          document: metadata,
        };

        return buildToolResponse(response_format, output, () => {
          return [
            "# Define-XML Document Loaded",
            "",
            `- Document ID: ${metadata.documentId}`,
            `- File: ${metadata.fullPath}`,
            `- Define Version: ${metadata.defineVersion}`,
            `- ARM Present: ${metadata.arm}`,
          ].join("\n");
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          content: [
            { type: "text", text: `Error loading document: ${message}` },
          ],
        };
      }
    },
  );

  server.registerTool(
    "define_close_document",
    {
      title: "Close Define-XML Document",
      description:
        "Remove a loaded Define-XML document from in-memory cache by document_id.",
      inputSchema: closeDocumentInputSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ document_id, response_format }) => {
      try {
        const closed = defineService.closeDocument(document_id);
        const output = {
          document_id,
          closed,
        };

        return buildToolResponse(response_format, output, () => {
          return [
            "# Close Define-XML Document",
            "",
            `- Document ID: ${document_id}`,
            `- Closed: ${closed}`,
          ].join("\n");
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          content: [
            { type: "text", text: `Error closing document: ${message}` },
          ],
        };
      }
    },
  );

  server.registerTool(
    "define_reload_document",
    {
      title: "Reload Define-XML Document",
      description:
        "Reload a previously loaded Define-XML document from disk, replacing the cached version. Returns the new document_id.",
      inputSchema: reloadDocumentInputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async ({ document_id, response_format }) => {
      try {
        const metadata = await defineService.reloadDocument(document_id);
        const output = {
          document: metadata,
        };

        return buildToolResponse(response_format, output, () => {
          return [
            "# Define-XML Document Reloaded",
            "",
            `- Document ID: ${metadata.documentId}`,
            `- File: ${metadata.fullPath}`,
            `- Define Version: ${metadata.defineVersion}`,
            `- ARM Present: ${metadata.arm}`,
          ].join("\n");
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          content: [
            { type: "text", text: `Error reloading document: ${message}` },
          ],
        };
      }
    },
  );

  server.registerTool(
    "define_get_metadata_summary",
    {
      title: "Get Define-XML Metadata Summary",
      description:
        "Return high-level document metadata and counts of datasets/variables/codelists/ARM results.",
      inputSchema: metadataSummaryInputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ document_id, response_format }) => {
      try {
        const output = defineService.getMetadataSummary(document_id);

        return buildToolResponse(response_format, output, () => {
          const counts = output.counts as {
            datasets: number;
            variables: number;
            codelists: number;
            arm_results: number;
          };

          return [
            "# Metadata Summary",
            "",
            `- Datasets: ${counts.datasets}`,
            `- Variables: ${counts.variables}`,
            `- Codelists: ${counts.codelists}`,
            `- ARM Results: ${counts.arm_results}`,
          ].join("\n");
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          content: [
            {
              type: "text",
              text: `Error getting metadata summary: ${message}`,
            },
          ],
        };
      }
    },
  );
};
