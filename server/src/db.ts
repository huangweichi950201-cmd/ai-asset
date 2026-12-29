import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type {
  AssetBackupPayload,
  CreateGeneralAssetInput,
  CreateLiabilityInput,
  CreateSecurityInput,
  CurrencyCode,
  GeneralAsset,
  GeneralAssetCategory,
  LiabilityItem,
  MarketCode,
  MonthlySnapshot,
  SecurityHolding,
  UpdateGeneralAssetInput,
  UpdateLiabilityInput,
  UpdateSecurityInput
} from "../../shared/src/types.ts";

interface SecurityRow {
  id: number;
  name: string;
  market: string;
  symbol: string;
  shares: number;
  fallback_price: number | null;
  average_cost: number | null;
  note: string;
}

interface GeneralAssetRow {
  id: number;
  name: string;
  category: string;
  currency: string;
  cost_original: number | null;
  value_original: number;
  updated_at: string;
  note: string;
}

interface LiabilityRow {
  id: number;
  name: string;
  amount_twd: number;
  note: string;
}

interface SnapshotRow {
  id: number;
  snapshot_date: string;
  total_assets_twd: number;
  securities_twd: number;
  real_and_movable_twd: number;
  funds_and_cash_twd: number;
  net_worth_twd: number;
  created_at: string;
}

interface FxCacheRow {
  currency: string;
  rate: number;
  fetched_at: string;
}

interface QuoteCacheRow {
  cache_key: string;
  price: number;
  fetched_at: string;
}

function mapSecurityRow(row: SecurityRow): SecurityHolding {
  return {
    id: Number(row.id),
    name: row.name,
    market: row.market as MarketCode,
    symbol: row.symbol,
    shares: Number(row.shares),
    fallbackPrice: row.fallback_price === null ? null : Number(row.fallback_price),
    averageCost: row.average_cost === null ? null : Number(row.average_cost),
    note: row.note
  };
}

function mapGeneralAssetRow(row: GeneralAssetRow): GeneralAsset {
  return {
    id: Number(row.id),
    name: row.name,
    category: row.category as GeneralAssetCategory,
    currency: row.currency as CurrencyCode,
    costOriginal: row.cost_original === null ? null : Number(row.cost_original),
    valueOriginal: Number(row.value_original),
    updatedAt: row.updated_at,
    note: row.note
  };
}

function mapLiabilityRow(row: LiabilityRow): LiabilityItem {
  return {
    id: Number(row.id),
    name: row.name,
    amountTwd: Number(row.amount_twd),
    note: row.note
  };
}

function mapSnapshotRow(row: SnapshotRow): MonthlySnapshot {
  return {
    id: Number(row.id),
    snapshotDate: row.snapshot_date,
    totalAssetsTwd: Number(row.total_assets_twd),
    securitiesTwd: Number(row.securities_twd),
    realAndMovableTwd: Number(row.real_and_movable_twd),
    fundsAndCashTwd: Number(row.funds_and_cash_twd),
    netWorthTwd: Number(row.net_worth_twd),
    createdAt: row.created_at
  };
}

export function quoteCacheKey(market: MarketCode, symbol: string): string {
  return `${market}:${symbol.trim().toUpperCase()}`;
}

export class AssetRepository {
  private readonly db: DatabaseSync;

  constructor(dbPath: string) {
    if (dbPath !== ":memory:") {
      fs.mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.initSchema();
  }

  close(): void {
    this.db.close();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS securities (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        market TEXT NOT NULL,
        symbol TEXT NOT NULL,
        shares REAL NOT NULL,
        fallback_price REAL,
        average_cost REAL,
        note TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS general_assets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        currency TEXT NOT NULL,
        cost_original REAL,
        value_original REAL NOT NULL,
        updated_at TEXT NOT NULL,
        note TEXT NOT NULL DEFAULT ''
      );

      CREATE TABLE IF NOT EXISTS liabilities (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        amount_twd REAL NOT NULL,
        note TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS monthly_snapshots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        snapshot_date TEXT NOT NULL UNIQUE,
        total_assets_twd REAL NOT NULL,
        securities_twd REAL NOT NULL,
        real_and_movable_twd REAL NOT NULL,
        funds_and_cash_twd REAL NOT NULL,
        net_worth_twd REAL NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS fx_cache (
        currency TEXT PRIMARY KEY,
        rate REAL NOT NULL,
        fetched_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS quote_cache (
        cache_key TEXT PRIMARY KEY,
        price REAL NOT NULL,
        fetched_at TEXT NOT NULL
      );
    `);
  }

  listSecurities(): SecurityHolding[] {
    const rows = this.db
      .prepare(
        `SELECT id, name, market, symbol, shares, fallback_price, average_cost, note
         FROM securities
         ORDER BY id ASC`
      )
      .all() as unknown as SecurityRow[];
    return rows.map(mapSecurityRow);
  }

  createSecurity(input: CreateSecurityInput): SecurityHolding {
    const now = new Date().toISOString();
    const result = this.db
      .prepare(
        `INSERT INTO securities (name, market, symbol, shares, fallback_price, average_cost, note, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.name,
        input.market,
        input.symbol,
        input.shares,
        input.fallbackPrice,
        input.averageCost,
        input.note,
        now
      );
    return { id: Number(result.lastInsertRowid), ...input };
  }

  updateSecurity(id: number, input: UpdateSecurityInput): SecurityHolding | null {
    const now = new Date().toISOString();
    const result = this.db
      .prepare(
        `UPDATE securities
         SET name = ?, market = ?, symbol = ?, shares = ?, fallback_price = ?, average_cost = ?, note = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(
        input.name,
        input.market,
        input.symbol,
        input.shares,
        input.fallbackPrice,
        input.averageCost,
        input.note,
        now,
        id
      );
    if (result.changes === 0) {
      return null;
    }
    return { id, ...input };
  }

  deleteSecurity(id: number): boolean {
    const result = this.db.prepare("DELETE FROM securities WHERE id = ?").run(id);
    return Number(result.changes) > 0;
  }

  listGeneralAssets(): GeneralAsset[] {
    const rows = this.db
      .prepare(
        `SELECT id, name, category, currency, cost_original, value_original, updated_at, note
         FROM general_assets
         ORDER BY id ASC`
      )
      .all() as unknown as GeneralAssetRow[];
    return rows.map(mapGeneralAssetRow);
  }

  createGeneralAsset(input: CreateGeneralAssetInput): GeneralAsset {
    const result = this.db
      .prepare(
        `INSERT INTO general_assets (name, category, currency, cost_original, value_original, updated_at, note)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.name,
        input.category,
        input.currency,
        input.costOriginal,
        input.valueOriginal,
        input.updatedAt,
        input.note
      );
    return { id: Number(result.lastInsertRowid), ...input };
  }

  updateGeneralAsset(
    id: number,
    input: UpdateGeneralAssetInput
  ): GeneralAsset | null {
    const result = this.db
      .prepare(
        `UPDATE general_assets
         SET name = ?, category = ?, currency = ?, cost_original = ?, value_original = ?, updated_at = ?, note = ?
         WHERE id = ?`
      )
      .run(
        input.name,
        input.category,
        input.currency,
        input.costOriginal,
        input.valueOriginal,
        input.updatedAt,
        input.note,
        id
      );
    if (result.changes === 0) {
      return null;
    }
    return { id, ...input };
  }

  deleteGeneralAsset(id: number): boolean {
    const result = this.db
      .prepare("DELETE FROM general_assets WHERE id = ?")
      .run(id);
    return Number(result.changes) > 0;
  }

  listLiabilities(): LiabilityItem[] {
    const rows = this.db
      .prepare(
        `SELECT id, name, amount_twd, note
         FROM liabilities
         ORDER BY id ASC`
      )
      .all() as unknown as LiabilityRow[];
    return rows.map(mapLiabilityRow);
  }

  createLiability(input: CreateLiabilityInput): LiabilityItem {
    const now = new Date().toISOString();
    const result = this.db
      .prepare(
        `INSERT INTO liabilities (name, amount_twd, note, updated_at)
         VALUES (?, ?, ?, ?)`
      )
      .run(input.name, input.amountTwd, input.note, now);
    return { id: Number(result.lastInsertRowid), ...input };
  }

  updateLiability(id: number, input: UpdateLiabilityInput): LiabilityItem | null {
    const now = new Date().toISOString();
    const result = this.db
      .prepare(
        `UPDATE liabilities
         SET name = ?, amount_twd = ?, note = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(input.name, input.amountTwd, input.note, now, id);
    if (result.changes === 0) {
      return null;
    }
    return { id, ...input };
  }

  deleteLiability(id: number): boolean {
    const result = this.db.prepare("DELETE FROM liabilities WHERE id = ?").run(id);
    return Number(result.changes) > 0;
  }

  listSnapshots(): MonthlySnapshot[] {
    const rows = this.db
      .prepare(
        `SELECT id, snapshot_date, total_assets_twd, securities_twd, real_and_movable_twd, funds_and_cash_twd, net_worth_twd, created_at
         FROM monthly_snapshots
         ORDER BY snapshot_date ASC`
      )
      .all() as unknown as SnapshotRow[];
    return rows.map(mapSnapshotRow);
  }

  upsertSnapshot(input: Omit<MonthlySnapshot, "id" | "createdAt">): MonthlySnapshot {
    const createdAt = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO monthly_snapshots (
           snapshot_date, total_assets_twd, securities_twd, real_and_movable_twd, funds_and_cash_twd, net_worth_twd, created_at
         )
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(snapshot_date) DO UPDATE SET
           total_assets_twd = excluded.total_assets_twd,
           securities_twd = excluded.securities_twd,
           real_and_movable_twd = excluded.real_and_movable_twd,
           funds_and_cash_twd = excluded.funds_and_cash_twd,
           net_worth_twd = excluded.net_worth_twd,
           created_at = excluded.created_at`
      )
      .run(
        input.snapshotDate,
        input.totalAssetsTwd,
        input.securitiesTwd,
        input.realAndMovableTwd,
        input.fundsAndCashTwd,
        input.netWorthTwd,
        createdAt
      );

    const row = this.db
      .prepare(
        `SELECT id, snapshot_date, total_assets_twd, securities_twd, real_and_movable_twd, funds_and_cash_twd, net_worth_twd, created_at
         FROM monthly_snapshots
         WHERE snapshot_date = ?`
      )
      .get(input.snapshotDate) as unknown as SnapshotRow;
    return mapSnapshotRow(row);
  }

  deleteSnapshot(id: number): boolean {
    const result = this.db
      .prepare("DELETE FROM monthly_snapshots WHERE id = ?")
      .run(id);
    return Number(result.changes) > 0;
  }

  getCachedFxRates(): {
    rates: Partial<Record<CurrencyCode, number>>;
    fetchedAt: string | null;
  } {
    const rows = this.db
      .prepare("SELECT currency, rate, fetched_at FROM fx_cache")
      .all() as unknown as FxCacheRow[];
    const rates: Partial<Record<CurrencyCode, number>> = {};
    let latest: string | null = null;
    for (const row of rows) {
      rates[row.currency as CurrencyCode] = Number(row.rate);
      if (latest === null || row.fetched_at > latest) {
        latest = row.fetched_at;
      }
    }
    return { rates, fetchedAt: latest };
  }

  saveFxRate(currency: CurrencyCode, rate: number, fetchedAt: string): void {
    this.db
      .prepare(
        `INSERT INTO fx_cache (currency, rate, fetched_at)
         VALUES (?, ?, ?)
         ON CONFLICT(currency) DO UPDATE SET
           rate = excluded.rate,
           fetched_at = excluded.fetched_at`
      )
      .run(currency, rate, fetchedAt);
  }

  getCachedQuotes(): {
    prices: Record<string, number>;
    fetchedAt: string | null;
  } {
    const rows = this.db
      .prepare("SELECT cache_key, price, fetched_at FROM quote_cache")
      .all() as unknown as QuoteCacheRow[];
    const prices: Record<string, number> = {};
    let latest: string | null = null;
    for (const row of rows) {
      prices[row.cache_key] = Number(row.price);
      if (latest === null || row.fetched_at > latest) {
        latest = row.fetched_at;
      }
    }
    return { prices, fetchedAt: latest };
  }

  saveQuote(cacheKey: string, price: number, fetchedAt: string): void {
    this.db
      .prepare(
        `INSERT INTO quote_cache (cache_key, price, fetched_at)
         VALUES (?, ?, ?)
         ON CONFLICT(cache_key) DO UPDATE SET
           price = excluded.price,
           fetched_at = excluded.fetched_at`
      )
      .run(cacheKey, price, fetchedAt);
  }

  seedVerificationSample(): void {
    const now = new Date().toISOString();
    this.db.exec("BEGIN");
    try {
      this.db.exec("DELETE FROM securities");
      this.db.exec("DELETE FROM general_assets");
      this.db.exec("DELETE FROM liabilities");
      this.db.exec("DELETE FROM fx_cache");
      this.db.exec("DELETE FROM quote_cache");

      const sampleSecurities: CreateSecurityInput[] = [
        {
          name: "台積電",
          market: "TW",
          symbol: "2330",
          shares: 1000,
          fallbackPrice: 2120,
          averageCost: 1500,
          note: "2026-12-24 驗算範例"
        },
        {
          name: "元大台灣50",
          market: "TW",
          symbol: "0050",
          shares: 5000,
          fallbackPrice: 89.25,
          averageCost: 75,
          note: "2026-12-24 驗算範例"
        },
        {
          name: "元大高股息",
          market: "TW",
          symbol: "0056",
          shares: 4000,
          fallbackPrice: 44.76,
          averageCost: 38,
          note: "2026-12-24 驗算範例"
        },
        {
          name: "Vanguard S&P 500 ETF",
          market: "US",
          symbol: "VOO",
          shares: 15,
          fallbackPrice: 680.68,
          averageCost: 520,
          note: "2026-12-24 驗算範例"
        }
      ];

      for (const item of sampleSecurities) {
        this.createSecurity(item);
      }

      const sampleGeneral: CreateGeneralAssetInput[] = [
        {
          name: "自住公寓（台中）",
          category: "不動產",
          currency: "TWD",
          costOriginal: 10500000,
          valueOriginal: 12500000,
          updatedAt: "2026-12-24",
          note: "2026-12-24 驗算範例"
        },
        {
          name: "自用休旅車",
          category: "動產",
          currency: "TWD",
          costOriginal: 950000,
          valueOriginal: 720000,
          updatedAt: "2026-12-24",
          note: "2026-12-24 驗算範例"
        },
        {
          name: "全球科技股票型基金",
          category: "基金",
          currency: "TWD",
          costOriginal: 320000,
          valueOriginal: 380000,
          updatedAt: "2026-12-24",
          note: "2026-12-24 驗算範例"
        },
        {
          name: "活期與定期存款",
          category: "現金與存款",
          currency: "TWD",
          costOriginal: null,
          valueOriginal: 650000,
          updatedAt: "2026-12-24",
          note: `基準日期 ${now.slice(0, 10)}`
        }
      ];

      for (const item of sampleGeneral) {
        this.createGeneralAsset(item);
      }

      this.db.exec("COMMIT");
    } catch (err) {
      this.db.exec("ROLLBACK");
      throw err;
    }
  }

  getBackupPayload(): AssetBackupPayload {
    return {
      exportedAt: new Date().toISOString(),
      version: 1,
      securities: this.listSecurities(),
      generalAssets: this.listGeneralAssets(),
      liabilities: this.listLiabilities(),
      snapshots: this.listSnapshots()
    };
  }
}
