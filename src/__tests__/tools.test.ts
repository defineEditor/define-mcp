import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { DefineXmlService } from "../services/defineParser";
import { registerArmTools } from "../tools/arm";
import { registerCodelistTools } from "../tools/codelists";
import { registerDatasetTools } from "../tools/datasets";
import { registerDocumentTools } from "../tools/document";
import { registerVariableTools } from "../tools/variables";

type ToolHandler = (
  args: Record<string, unknown>,
) => Promise<Record<string, unknown>>;

class FakeMcpServer {
  public readonly tools = new Map<string, ToolHandler>();

  public registerTool(
    name: string,
    _config: unknown,
    handler: ToolHandler,
  ): void {
    this.tools.set(name, handler);
  }
}

const getTool = (server: FakeMcpServer, name: string): ToolHandler => {
  const tool = server.tools.get(name);
  assert.ok(tool, `Expected tool '${name}' to be registered`);
  return tool;
};

const currentFile = fileURLToPath(import.meta.url);
const currentDir = path.dirname(currentFile);
const dataDir = path.join(currentDir, "data");

const xmlFiles = fs
  .readdirSync(dataDir)
  .filter((fileName) => fileName.endsWith(".xml"))
  .map((fileName) => path.join(dataDir, fileName));

test("MCP tools work with all sample Define-XML files", async () => {
  assert.ok(
    xmlFiles.length > 0,
    "Expected sample Define-XML files in test data directory",
  );

  const fakeServer = new FakeMcpServer();
  const defineService = new DefineXmlService();

  registerDocumentTools(fakeServer as unknown as McpServer, defineService);
  registerDatasetTools(fakeServer as unknown as McpServer, defineService);
  registerVariableTools(fakeServer as unknown as McpServer, defineService);
  registerCodelistTools(fakeServer as unknown as McpServer, defineService);
  registerArmTools(fakeServer as unknown as McpServer, defineService);

  const loadDocument = getTool(fakeServer, "define_load_document");
  const closeDocument = getTool(fakeServer, "define_close_document");
  const listDatasets = getTool(fakeServer, "define_list_datasets");
  const getDataset = getTool(fakeServer, "define_get_dataset");
  const listVariables = getTool(fakeServer, "define_list_variables");
  const getVariable = getTool(fakeServer, "define_get_variable");
  const listCodelists = getTool(fakeServer, "define_list_codelists");
  const getCodelist = getTool(fakeServer, "define_get_codelist");
  const listArmResults = getTool(fakeServer, "define_list_arm_results");
  const getArmResult = getTool(fakeServer, "define_get_arm_result");

  for (const filePath of xmlFiles) {
    const loadResponse = await loadDocument({
      file_path: filePath,
      response_format: "json",
    });

    const loadStructured = loadResponse.structuredContent as {
      document: { documentId: string };
    };
    assert.ok(
      loadStructured?.document?.documentId,
      `Expected document_id for ${filePath}`,
    );

    const documentId = loadStructured.document.documentId;

    const datasetsResponse = await listDatasets({
      document_id: documentId,
      offset: 0,
      limit: 500,
      response_format: "json",
    });
    const datasetsPayload = datasetsResponse.structuredContent as {
      total: number;
      datasets: Array<{ oid?: string; name?: string }>;
    };
    assert.ok(datasetsPayload.total > 0, `Expected datasets in ${filePath}`);

    const firstDataset = datasetsPayload.datasets[0];
    if (firstDataset?.oid || firstDataset?.name) {
      const datasetResponse = await getDataset({
        document_id: documentId,
        name: firstDataset.name,
        include_variables: true,
        response_format: "markdown",
      });
      assert.ok(
        Array.isArray(datasetResponse.content),
        "Expected markdown content for dataset response",
      );
      assert.ok(
        datasetResponse.structuredContent,
        "Expected structuredContent for get dataset",
      );
    }

    const variablesResponse = await listVariables({
      document_id: documentId,
      offset: 0,
      limit: 1000,
      response_format: "json",
    });
    const variablesPayload = variablesResponse.structuredContent as {
      total: number;
      variables: Array<{ name?: string; datasetName?: string }>;
    };
    assert.ok(variablesPayload.total > 0, `Expected variables in ${filePath}`);

    const firstVariable = variablesPayload.variables[0];
    if (firstVariable?.name && firstVariable?.datasetName) {
      const variableResponse = await getVariable({
        document_id: documentId,
        dataset_name: firstVariable.datasetName,
        name: firstVariable.name,
        response_format: "json",
      });
      assert.ok(
        variableResponse.structuredContent,
        "Expected structuredContent for get variable",
      );
    }

    const codelistsResponse = await listCodelists({
      document_id: documentId,
      offset: 0,
      limit: 1000,
      response_format: "json",
    });
    const codelistsPayload = codelistsResponse.structuredContent as {
      total: number;
      codelists: Array<{ name?: string }>;
    };
    assert.ok(codelistsPayload.total > 0, `Expected codelists in ${filePath}`);

    const firstCodelist = codelistsPayload.codelists[0];
    if (firstCodelist?.name) {
      const codelistResponse = await getCodelist({
        document_id: documentId,
        name: firstCodelist.name,
        include_terms: true,
        response_format: "json",
      });
      assert.ok(
        codelistResponse.structuredContent,
        "Expected structuredContent for get codelist",
      );
    }

    const armResultsResponse = await listArmResults({
      document_id: documentId,
      offset: 0,
      limit: 500,
      response_format: "json",
    });
    const armPayload = armResultsResponse.structuredContent as {
      total: number;
      arm_results: Array<{ oid?: string }>;
    };

    if (armPayload.total > 0) {
      const firstArmResult = armPayload.arm_results[0];
      if (firstArmResult?.oid) {
        const armResultResponse = await getArmResult({
          document_id: documentId,
          oid: firstArmResult.oid,
          response_format: "json",
        });
        assert.ok(
          armResultResponse.structuredContent,
          "Expected structuredContent for get ARM result",
        );
      }
    }

    const closeResponse = await closeDocument({
      document_id: documentId,
      response_format: "json",
    });
    const closePayload = closeResponse.structuredContent as { closed: boolean };
    assert.equal(
      closePayload.closed,
      true,
      `Expected document to close for ${filePath}`,
    );
  }
});
