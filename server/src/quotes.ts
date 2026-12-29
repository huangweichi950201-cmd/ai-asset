import { formatYahooSymbol } from "../../shared/src/formulas.ts";
import type { CurrencyCode, SecurityHolding } from "../../shared/src/types.ts";
import { type AssetRepository, quoteCacheKey } from "./db.ts";

interface YahooChartResponse {
  chart?: {
    result?: Array<{
      meta?: {
        regularMarketPrice?: number;
        previousClose?: number;
      };
    }>;
  };
}

const FX_SYMBOLS: Record<Exclude<CurrencyCode, "TWD">, string> = {
  USD: "USDTWD=X",
  HKD: "HKDTWD=X",
  JPY: "JPYTWD=X"
};

export async function fetchYahooPrice(
  yahooSymbol: string,
  fetchFn: typeof fetch = fetch
): Promise<number | null> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    yahooSymbol
  )}?range=1d&interval=1d`;

  try {
    const res = await fetchFn(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "ai-asset-local-dashboard/1.0"
      },
      signal: AbortSignal.timeout(5000)
    });
    if (!res.ok) {
      return null;
    }
    const data = (await res.json()) as YahooChartResponse;
    const meta = data.chart?.result?.[0]?.meta;
    const price = meta?.regularMarketPrice ?? meta?.previousClose;
    if (typeof price === "number" && Number.isFinite(price) && price > 0) {
      return price;
    }
    return null;
  } catch {
    return null;
  }
}

export async function fetchSecurityLivePrice(
  holding: SecurityHolding,
  fetchFn: typeof fetch = fetch
): Promise<number | null> {
  const primarySymbol = formatYahooSymbol(holding.market, holding.symbol);
  const primaryPrice = await fetchYahooPrice(primarySymbol, fetchFn);
  if (primaryPrice !== null) {
    return primaryPrice;
  }

  if (holding.market === "TW") {
    const otcSymbol = `${holding.symbol.trim().toUpperCase()}.TWO`;
    return fetchYahooPrice(otcSymbol, fetchFn);
  }

  return null;
}

export async function refreshMarketData(
  repo: AssetRepository,
  holdings: ReadonlyArray<SecurityHolding>,
  fetchFn: typeof fetch = fetch
): Promise<{
  fxSucceeded: number;
  quotesSucceeded: number;
}> {
  const now = new Date().toISOString();
  let fxSucceeded = 0;
  let quotesSucceeded = 0;

  const fxEntries = Object.entries(FX_SYMBOLS) as Array<
    [Exclude<CurrencyCode, "TWD">, string]
  >;

  await Promise.all([
    ...fxEntries.map(async ([currency, yahooSymbol]) => {
      const rate = await fetchYahooPrice(yahooSymbol, fetchFn);
      if (rate !== null) {
        repo.saveFxRate(currency, rate, now);
        fxSucceeded += 1;
      }
    }),
    ...holdings.map(async (holding) => {
      const price = await fetchSecurityLivePrice(holding, fetchFn);
      if (price !== null) {
        repo.saveQuote(quoteCacheKey(holding.market, holding.symbol), price, now);
        quotesSucceeded += 1;
      }
    })
  ]);

  return { fxSucceeded, quotesSucceeded };
}
