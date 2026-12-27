import http from "node:http";

function resolveConfig(): { port: number; host: string; dbPath: string } {
  const rawPort = process.env.PORT ?? "3001";
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error("Invalid environment variable: PORT");
  }

  const host = process.env.HOST ?? "127.0.0.1";
  if (!host.trim()) {
    throw new Error("Missing environment variable: HOST");
  }

  const dbPath = process.env.DB_PATH ?? "data/assets.db";
  if (!dbPath.trim()) {
    throw new Error("Missing environment variable: DB_PATH");
  }

  return { port, host, dbPath };
}

export function createServer(): http.Server {
  return http.createServer((req, res) => {
    if (req.method === "GET" && req.url === "/api/health") {
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ status: "ok" }));
      return;
    }

    res.writeHead(404, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: "Not Found" }));
  });
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("index.ts")) {
  const config = resolveConfig();
  const server = createServer();
  server.listen(config.port, config.host, () => {
    console.log(`Server listening on http://${config.host}:${config.port}`);
  });
}
