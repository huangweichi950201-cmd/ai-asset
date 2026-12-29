import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import {
  attachPortfolioShares,
  calculateDashboardSummary,
  calculateGeneralAssetValuation,
  calculateSecurityValuation,
  calculateSnapshotAnalytics,
  calculateTotalUnrealizedReturnRate,
  resolveExchangeRate
} from "../../shared/src/formulas.ts";
import type {
  CurrencyCode,
  DashboardResponse,
  ExchangeRatesState
} from "../../shared/src/types.ts";
import { AssetRepository, quoteCacheKey } from "./db.ts";
import { refreshMarketData } from "./quotes.ts";
import {
  ValidationError,
  parsePositiveId,
  validateGeneralAssetInput,
  validateLiabilityInput,
  validateSecurityInput,
  validateSnapshotInput
} from "./validation.ts";

export interface ServerOptions {
  dbPath?: string;
  fetchFn?: typeof fetch;
  webDistDir?: string;
}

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

function sendJson(
  res: http.ServerResponse,
  status: number,
  payload: unknown
): void {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function sendNoContent(res: http.ServerResponse): void {
  res.writeHead(204);
  res.end();
}

async function readJsonBody(req: http.IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  const maxBytes = 1024 * 1024;

  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > maxBytes) {
      throw new ValidationError("請求內容過大");
    }
    chunks.push(buf);
  }

  const raw = Buffer.concat(chunks).toString("utf-8").trim();
  if (raw.length === 0) {
    return undefined;
  }

  try {
    return JSON.parse(raw) as unknown;
  } catch {
    throw new ValidationError("請求內容不是合法的 JSON 格式");
  }
}

function buildExchangeRatesState(
  cachedRates: Partial<Record<CurrencyCode, number>>,
  fetchedAt: string | null
): ExchangeRatesState {
  const currencies: CurrencyCode[] = ["TWD", "USD", "HKD", "JPY"];
  const rates = {} as Record<CurrencyCode, number>;
  const usedFallback = {} as Record<CurrencyCode, boolean>;

  for (const currency of currencies) {
    const resolved = resolveExchangeRate(currency, cachedRates);
    rates[currency] = resolved.rate;
    usedFallback[currency] = resolved.usedFallback;
  }

  return { rates, usedFallback, fetchedAt };
}

function buildDashboardResponse(repo: AssetRepository): DashboardResponse {
  const holdings = repo.listSecurities();
  const generalAssetsRaw = repo.listGeneralAssets();
  const liabilities = repo.listLiabilities();
  const snapshots = repo.listSnapshots();

  const fxCache = repo.getCachedFxRates();
  const quoteCache = repo.getCachedQuotes();

  const rawSecValuations = holdings.map((holding) => {
    const cachedPrice = quoteCache.prices[quoteCacheKey(holding.market, holding.symbol)];
    return calculateSecurityValuation(
      holding,
      typeof cachedPrice === "number" ? cachedPrice : null,
      fxCache.rates
    );
  });

  const rawGenValuations = generalAssetsRaw.map((asset) =>
    calculateGeneralAssetValuation(asset, fxCache.rates)
  );

  const summary = calculateDashboardSummary(
    rawSecValuations,
    rawGenValuations,
    liabilities
  );

  const { securities, generalAssets } = attachPortfolioShares(
    rawSecValuations,
    rawGenValuations,
    summary.totalAssetsTwd
  );

  const totalUnrealizedReturnRate = calculateTotalUnrealizedReturnRate(
    securities,
    generalAssets
  );

  const analytics = calculateSnapshotAnalytics(snapshots);
  const exchangeRates = buildExchangeRatesState(fxCache.rates, fxCache.fetchedAt);

  const lastRefreshedAt =
    fxCache.fetchedAt && quoteCache.fetchedAt
      ? fxCache.fetchedAt > quoteCache.fetchedAt
        ? fxCache.fetchedAt
        : quoteCache.fetchedAt
      : fxCache.fetchedAt ?? quoteCache.fetchedAt;

  return {
    summary,
    totalUnrealizedReturnRate,
    securities,
    generalAssets,
    liabilities,
    exchangeRates,
    snapshots,
    analytics,
    lastRefreshedAt
  };
}

function escapeCsvCell(value: string | number | null): string {
  if (value === null) {
    return "";
  }
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCsvExport(dashboard: DashboardResponse): string {
  const header = [
    "資產大類",
    "名稱",
    "市場/子類別",
    "代號",
    "數量/股數",
    "計價幣別",
    "單價/原幣市值",
    "匯率",
    "折合台幣市值",
    "折合台幣成本",
    "未實現損益(TWD)",
    "未實現報酬率(%)",
    "佔總資產比例(%)",
    "備援狀態",
    "備註"
  ];

  const rows: string[] = [header.map(escapeCsvCell).join(",")];

  for (const s of dashboard.securities) {
    rows.push(
      [
        "證券",
        s.holding.name,
        s.holding.market,
        s.querySymbol,
        s.holding.shares,
        s.currency,
        s.unitPrice,
        s.exchangeRate,
        Math.round(s.twdMarketValue),
        s.twdCost !== null ? Math.round(s.twdCost) : null,
        s.unrealizedPnl !== null ? Math.round(s.unrealizedPnl) : null,
        s.unrealizedReturnRate !== null
          ? Number((s.unrealizedReturnRate * 100).toFixed(2))
          : null,
        Number((s.portfolioShare * 100).toFixed(2)),
        s.usedFallbackPrice || s.usedFallbackRate ? "使用備援" : "即時",
        s.holding.note
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }

  for (const g of dashboard.generalAssets) {
    rows.push(
      [
        g.asset.category,
        g.asset.name,
        g.asset.category,
        "",
        1,
        g.asset.currency,
        g.asset.valueOriginal,
        g.exchangeRate,
        Math.round(g.twdMarketValue),
        g.twdCost !== null ? Math.round(g.twdCost) : null,
        g.unrealizedPnl !== null ? Math.round(g.unrealizedPnl) : null,
        g.unrealizedReturnRate !== null
          ? Number((g.unrealizedReturnRate * 100).toFixed(2))
          : null,
        Number((g.portfolioShare * 100).toFixed(2)),
        g.usedFallbackRate ? "使用備援匯率" : "即時匯率",
        g.asset.note
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }

  return `\uFEFF${rows.join("\r\n")}`;
}

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon"
};

function tryServeStatic(
  reqPath: string,
  webDistDir: string,
  res: http.ServerResponse
): boolean {
  const indexPath = path.join(webDistDir, "index.html");
  if (!fs.existsSync(indexPath)) {
    return false;
  }

  const safePath = reqPath === "/" ? "/index.html" : reqPath;
  const resolved = path.resolve(webDistDir, `.${safePath}`);
  if (!resolved.startsWith(path.resolve(webDistDir))) {
    return false;
  }

  const target =
    fs.existsSync(resolved) && fs.statSync(resolved).isFile()
      ? resolved
      : indexPath;
  const ext = path.extname(target).toLowerCase();
  const contentType = MIME_TYPES[ext] ?? "application/octet-stream";

  res.writeHead(200, { "Content-Type": contentType });
  fs.createReadStream(target).pipe(res);
  return true;
}

export function createServer(options: ServerOptions = {}): http.Server {
  const dbPath = options.dbPath ?? process.env.DB_PATH ?? "data/assets.db";
  const fetchFn = options.fetchFn ?? fetch;
  const webDistDir =
    options.webDistDir ?? path.resolve(import.meta.dirname, "../../dist/web");

  const repo = new AssetRepository(dbPath);

  const server = http.createServer((req, res) => {
    void (async () => {
      try {
        const method = req.method ?? "GET";
        const url = new URL(req.url ?? "/", "http://127.0.0.1");
        const pathname = url.pathname;

        if (method === "GET" && pathname === "/api/health") {
          sendJson(res, 200, { status: "ok" });
          return;
        }

        if (method === "GET" && pathname === "/api/dashboard") {
          sendJson(res, 200, buildDashboardResponse(repo));
          return;
        }

        if (method === "POST" && pathname === "/api/quotes/refresh") {
          const holdings = repo.listSecurities();
          await refreshMarketData(repo, holdings, fetchFn);
          sendJson(res, 200, buildDashboardResponse(repo));
          return;
        }

        if (method === "POST" && pathname === "/api/securities") {
          const input = validateSecurityInput(await readJsonBody(req));
          const created = repo.createSecurity(input);
          sendJson(res, 201, created);
          return;
        }

        const secMatch = /^\/api\/securities\/([^/]+)$/.exec(pathname);
        if (secMatch) {
          const id = parsePositiveId(secMatch[1]);
          if (method === "PUT") {
            const input = validateSecurityInput(await readJsonBody(req));
            const updated = repo.updateSecurity(id, input);
            if (!updated) {
              sendJson(res, 404, { error: "找不到指定證券項目" });
              return;
            }
            sendJson(res, 200, updated);
            return;
          }
          if (method === "DELETE") {
            const deleted = repo.deleteSecurity(id);
            if (!deleted) {
              sendJson(res, 404, { error: "找不到指定證券項目" });
              return;
            }
            sendNoContent(res);
            return;
          }
        }

        if (method === "POST" && pathname === "/api/general-assets") {
          const input = validateGeneralAssetInput(await readJsonBody(req));
          const created = repo.createGeneralAsset(input);
          sendJson(res, 201, created);
          return;
        }

        const genMatch = /^\/api\/general-assets\/([^/]+)$/.exec(pathname);
        if (genMatch) {
          const id = parsePositiveId(genMatch[1]);
          if (method === "PUT") {
            const input = validateGeneralAssetInput(await readJsonBody(req));
            const updated = repo.updateGeneralAsset(id, input);
            if (!updated) {
              sendJson(res, 404, { error: "找不到指定一般資產項目" });
              return;
            }
            sendJson(res, 200, updated);
            return;
          }
          if (method === "DELETE") {
            const deleted = repo.deleteGeneralAsset(id);
            if (!deleted) {
              sendJson(res, 404, { error: "找不到指定一般資產項目" });
              return;
            }
            sendNoContent(res);
            return;
          }
        }

        if (method === "POST" && pathname === "/api/liabilities") {
          const input = validateLiabilityInput(await readJsonBody(req));
          const created = repo.createLiability(input);
          sendJson(res, 201, created);
          return;
        }

        const liabMatch = /^\/api\/liabilities\/([^/]+)$/.exec(pathname);
        if (liabMatch) {
          const id = parsePositiveId(liabMatch[1]);
          if (method === "PUT") {
            const input = validateLiabilityInput(await readJsonBody(req));
            const updated = repo.updateLiability(id, input);
            if (!updated) {
              sendJson(res, 404, { error: "找不到指定負債項目" });
              return;
            }
            sendJson(res, 200, updated);
            return;
          }
          if (method === "DELETE") {
            const deleted = repo.deleteLiability(id);
            if (!deleted) {
              sendJson(res, 404, { error: "找不到指定負債項目" });
              return;
            }
            sendNoContent(res);
            return;
          }
        }

        if (method === "POST" && pathname === "/api/snapshots") {
          const { snapshotDate } = validateSnapshotInput(await readJsonBody(req));
          const current = buildDashboardResponse(repo);
          const created = repo.upsertSnapshot({
            snapshotDate,
            totalAssetsTwd: current.summary.totalAssetsTwd,
            securitiesTwd: current.summary.securitiesTotalTwd,
            realAndMovableTwd: current.summary.realAndMovableTotalTwd,
            fundsAndCashTwd: current.summary.fundsAndCashTotalTwd,
            netWorthTwd: current.summary.netWorthTwd
          });
          sendJson(res, 201, created);
          return;
        }

        const snapMatch = /^\/api\/snapshots\/([^/]+)$/.exec(pathname);
        if (snapMatch && method === "DELETE") {
          const id = parsePositiveId(snapMatch[1]);
          const deleted = repo.deleteSnapshot(id);
          if (!deleted) {
            sendJson(res, 404, { error: "找不到指定快照紀錄" });
            return;
          }
          sendNoContent(res);
          return;
        }

        if (method === "POST" && pathname === "/api/sample-data") {
          repo.seedVerificationSample();
          sendJson(res, 201, buildDashboardResponse(repo));
          return;
        }

        if (method === "GET" && pathname === "/api/export/json") {
          const payload = repo.getBackupPayload();
          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
            "Content-Disposition": 'attachment; filename="ai-asset-backup.json"'
          });
          res.end(JSON.stringify(payload, null, 2));
          return;
        }

        if (method === "GET" && pathname === "/api/export/csv") {
          const csv = buildCsvExport(buildDashboardResponse(repo));
          res.writeHead(200, {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": 'attachment; filename="ai-asset-export.csv"'
          });
          res.end(csv);
          return;
        }

        if (!pathname.startsWith("/api/") && method === "GET") {
          if (tryServeStatic(pathname, webDistDir, res)) {
            return;
          }
        }

        sendJson(res, 404, { error: "Not Found" });
      } catch (err) {
        if (err instanceof ValidationError) {
          sendJson(res, 400, { error: err.message });
          return;
        }
        const message = err instanceof Error ? err.message : "Internal Server Error";
        sendJson(res, 500, { error: message });
      }
    })();
  });

  server.on("close", () => {
    repo.close();
  });

  return server;
}

if (
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith("index.ts")
) {
  const config = resolveConfig();
  const server = createServer({ dbPath: config.dbPath });
  server.listen(config.port, config.host, () => {
    console.log(`Server listening on http://${config.host}:${config.port}`);
  });
}
