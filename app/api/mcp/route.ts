import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { userByKey } from "@/lib/auth";
import { registerTools } from "@/lib/tools";

export const dynamic = "force-dynamic";

// Stateless MCP: each request gets a fresh server scoped to the teacher who owns the key.
async function handle(req: Request) {
  const url = new URL(req.url);
  const user = await userByKey(url.searchParams.get("key"));
  if (!user) return Response.json({ error: "Missing or invalid ?key=" }, { status: 401 });

  const site = `${req.headers.get("x-forwarded-proto") ?? url.protocol.slice(0, -1)}://${req.headers.get("host") ?? url.host}`;
  const server = new McpServer({ name: "QuizPlug", version: "1.0.0" });
  registerTools(server, user, site);

  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  return transport.handleRequest(req);
}

export { handle as GET, handle as POST, handle as DELETE };
