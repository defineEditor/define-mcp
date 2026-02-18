import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { SERVER_NAME, SERVER_VERSION } from "./constants.js";
import { DefineXmlService } from "./services/defineParser.js";
import { registerArmTools } from "./tools/arm.js";
import { registerCodelistTools } from "./tools/codelists.js";
import { registerDatasetTools } from "./tools/datasets.js";
import { registerDocumentTools } from "./tools/document.js";
import { registerSearchTools } from "./tools/search.js";
import { registerVariableTools } from "./tools/variables.js";

export const defineService = new DefineXmlService();

export const createServer = (): McpServer => {
  const server = new McpServer({
    name: SERVER_NAME,
    version: SERVER_VERSION,
  });

  registerDocumentTools(server, defineService);
  registerDatasetTools(server, defineService);
  registerVariableTools(server, defineService);
  registerCodelistTools(server, defineService);
  registerArmTools(server, defineService);
  registerSearchTools(server, defineService);

  return server;
};
