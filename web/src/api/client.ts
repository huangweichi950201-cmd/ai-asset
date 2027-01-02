import type {
  CreateGeneralAssetInput,
  CreateLiabilityInput,
  CreateSecurityInput,
  DashboardResponse,
  GeneralAsset,
  LiabilityItem,
  MonthlySnapshot,
  SecurityHolding,
  UpdateGeneralAssetInput,
  UpdateLiabilityInput,
  UpdateSecurityInput
} from "../../../shared/src/types.ts";
import { demoStore } from "./demoStore.ts";

export const IS_DEMO_MODE = import.meta.env.VITE_DEMO_MODE === "true";

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      ...init?.headers
    },
    ...init
  });

  if (!res.ok) {
    let message = `請求失敗 (HTTP ${res.status})`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) {
        message = data.error;
      }
    } catch {
      // Keep default HTTP error message when response is not JSON
    }
    throw new ApiError(res.status, message);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}

const httpClient = {
  getDashboard: () => requestJson<DashboardResponse>("/api/dashboard"),
  refreshQuotes: () =>
    requestJson<DashboardResponse>("/api/quotes/refresh", { method: "POST" }),
  loadSampleData: () =>
    requestJson<DashboardResponse>("/api/sample-data", { method: "POST" }),

  createSecurity: (input: CreateSecurityInput) =>
    requestJson<SecurityHolding>("/api/securities", {
      method: "POST",
      body: JSON.stringify(input)
    }),
  updateSecurity: (id: number, input: UpdateSecurityInput) =>
    requestJson<SecurityHolding>(`/api/securities/${id}`, {
      method: "PUT",
      body: JSON.stringify(input)
    }),
  deleteSecurity: (id: number) =>
    requestJson<void>(`/api/securities/${id}`, { method: "DELETE" }),

  createGeneralAsset: (input: CreateGeneralAssetInput) =>
    requestJson<GeneralAsset>("/api/general-assets", {
      method: "POST",
      body: JSON.stringify(input)
    }),
  updateGeneralAsset: (id: number, input: UpdateGeneralAssetInput) =>
    requestJson<GeneralAsset>(`/api/general-assets/${id}`, {
      method: "PUT",
      body: JSON.stringify(input)
    }),
  deleteGeneralAsset: (id: number) =>
    requestJson<void>(`/api/general-assets/${id}`, { method: "DELETE" }),

  createLiability: (input: CreateLiabilityInput) =>
    requestJson<LiabilityItem>("/api/liabilities", {
      method: "POST",
      body: JSON.stringify(input)
    }),
  updateLiability: (id: number, input: UpdateLiabilityInput) =>
    requestJson<LiabilityItem>(`/api/liabilities/${id}`, {
      method: "PUT",
      body: JSON.stringify(input)
    }),
  deleteLiability: (id: number) =>
    requestJson<void>(`/api/liabilities/${id}`, { method: "DELETE" }),

  createSnapshot: (snapshotDate: string) =>
    requestJson<MonthlySnapshot>("/api/snapshots", {
      method: "POST",
      body: JSON.stringify({ snapshotDate })
    }),
  deleteSnapshot: (id: number) =>
    requestJson<void>(`/api/snapshots/${id}`, { method: "DELETE" }),

  exportJson: () => {
    window.location.assign("/api/export/json");
  },
  exportCsv: () => {
    window.location.assign("/api/export/csv");
  }
};

export const apiClient = IS_DEMO_MODE ? demoStore : httpClient;
