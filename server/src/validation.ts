import type {
  CreateGeneralAssetInput,
  CreateLiabilityInput,
  CreateSecurityInput,
  CurrencyCode,
  GeneralAssetCategory,
  MarketCode
} from "../../shared/src/types.ts";

const VALID_MARKETS = new Set<MarketCode>(["TW", "US", "HK", "JP"]);
const VALID_CURRENCIES = new Set<CurrencyCode>(["TWD", "USD", "HKD", "JPY"]);
const VALID_CATEGORIES = new Set<GeneralAssetCategory>([
  "不動產",
  "動產",
  "基金",
  "現金與存款"
]);

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

function asRecord(body: unknown): Record<string, unknown> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new ValidationError("請求內容必須為 JSON 物件");
  }
  return body as Record<string, unknown>;
}

function requireNonEmptyString(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new ValidationError(`${field} 不可為空`);
  }
  return value.trim();
}

function optionalString(value: unknown): string {
  if (value === undefined || value === null) {
    return "";
  }
  if (typeof value !== "string") {
    throw new ValidationError("備註欄位必須為字串");
  }
  return value.trim();
}

function requireNonNegativeNumber(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new ValidationError(`${field} 必須為大於或等於 0 的有效數字`);
  }
  return value;
}

function optionalNonNegativeNumber(
  value: unknown,
  field: string
): number | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  return requireNonNegativeNumber(value, field);
}

export function validateDateString(value: unknown, field: string): string {
  const str = requireNonEmptyString(value, field);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str) || Number.isNaN(Date.parse(`${str}T00:00:00Z`))) {
    throw new ValidationError(`${field} 必須為 YYYY-MM-DD 格式`);
  }
  return str;
}

export function parsePositiveId(rawId: string | undefined): number {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ValidationError("無效的資源識別碼");
  }
  return id;
}

export function validateSecurityInput(body: unknown): CreateSecurityInput {
  const obj = asRecord(body);
  const name = requireNonEmptyString(obj.name, "股票名稱");
  const market = requireNonEmptyString(obj.market, "市場代碼") as MarketCode;
  if (!VALID_MARKETS.has(market)) {
    throw new ValidationError("市場代碼必須為 TW、US、HK 或 JP");
  }
  const symbol = requireNonEmptyString(obj.symbol, "股票代號").toUpperCase();
  const shares = requireNonNegativeNumber(obj.shares, "持股股數");
  const fallbackPrice = optionalNonNegativeNumber(obj.fallbackPrice, "手動備援價");
  const averageCost = optionalNonNegativeNumber(obj.averageCost, "平均成本");
  const note = optionalString(obj.note);

  return {
    name,
    market,
    symbol,
    shares,
    fallbackPrice,
    averageCost,
    note
  };
}

export function validateGeneralAssetInput(body: unknown): CreateGeneralAssetInput {
  const obj = asRecord(body);
  const name = requireNonEmptyString(obj.name, "資產名稱");
  const category = requireNonEmptyString(
    obj.category,
    "資產類別"
  ) as GeneralAssetCategory;
  if (!VALID_CATEGORIES.has(category)) {
    throw new ValidationError("資產類別必須為 不動產、動產、基金 或 現金與存款");
  }
  const currency = requireNonEmptyString(obj.currency, "計價幣別") as CurrencyCode;
  if (!VALID_CURRENCIES.has(currency)) {
    throw new ValidationError("計價幣別必須為 TWD、USD、HKD 或 JPY");
  }
  const costOriginal = optionalNonNegativeNumber(obj.costOriginal, "取得成本");
  const valueOriginal = requireNonNegativeNumber(obj.valueOriginal, "目前價值");
  const updatedAt =
    obj.updatedAt === undefined || obj.updatedAt === null || obj.updatedAt === ""
      ? new Date().toISOString().slice(0, 10)
      : validateDateString(obj.updatedAt, "更新日期");
  const note = optionalString(obj.note);

  return {
    name,
    category,
    currency,
    costOriginal,
    valueOriginal,
    updatedAt,
    note
  };
}

export function validateLiabilityInput(body: unknown): CreateLiabilityInput {
  const obj = asRecord(body);
  const name = requireNonEmptyString(obj.name, "負債名稱");
  const amountTwd = requireNonNegativeNumber(obj.amountTwd, "負債金額");
  const note = optionalString(obj.note);

  return {
    name,
    amountTwd,
    note
  };
}

export function validateSnapshotInput(body: unknown): { snapshotDate: string } {
  if (body === undefined || body === null) {
    return { snapshotDate: new Date().toISOString().slice(0, 10) };
  }
  const obj = asRecord(body);
  if (obj.snapshotDate === undefined || obj.snapshotDate === null || obj.snapshotDate === "") {
    return { snapshotDate: new Date().toISOString().slice(0, 10) };
  }
  return { snapshotDate: validateDateString(obj.snapshotDate, "快照日期") };
}
