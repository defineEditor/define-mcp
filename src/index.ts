import express from "express";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { DEFAULT_PORT, HTTP_ENDPOINT } from "./constants.js";
import { createServer } from "./server.js";

const parseTransportArg = (): "stdio" | "http" => {
  const cliArg = process.argv.find((arg) => arg.startsWith("--transport="));
  const cliValue = cliArg?.split("=")[1];
  const envValue = process.env.TRANSPORT;

  const transport = (cliValue ?? envValue ?? "stdio").toLowerCase();
  return transport === "http" ? "http" : "stdio";
};

const parsePort = (): number => {
  const cliArg = process.argv.find((arg) => arg.startsWith("--port="));
  const cliValue = cliArg?.split("=")[1];
  const envValue = process.env.PORT;

  const portText = cliValue ?? envValue;
  if (!portText) {
    return DEFAULT_PORT;
  }

  const parsedPort = Number.parseInt(portText, 10);
  if (Number.isNaN(parsedPort) || parsedPort <= 0) {
    return DEFAULT_PORT;
  }

  return parsedPort;
};

const runStdio = async (): Promise<void> => {
  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Define-XML MCP server running via stdio");
};

const runHttp = async (): Promise<void> => {
  const app = express();
  app.use(express.json({ limit: "50mb" }));

  app.post(HTTP_ENDPOINT, async (req, res) => {
    const transport = new StreamableHTTPServerTransport({
      enableJsonResponse: true,
    });

    res.on("close", () => {
      transport.close();
    });

    try {
      const server = createServer();
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!res.headersSent) {
        res.status(500).json({ error: message });
      }
    }
  });

  const port = parsePort();
  app.listen(port, () => {
    console.error(
      `Define-XML MCP server running on http://localhost:${port}${HTTP_ENDPOINT}`,
    );
  });
};

const main = async (): Promise<void> => {
  const transport = parseTransportArg();

  if (transport === "http") {
    await runHttp();
    return;
  }

  await runStdio();
};

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Server startup error: ${message}`);
  process.exit(1);
});
