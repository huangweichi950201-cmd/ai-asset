import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import type {
  DashboardResponse,
  GeneralAsset,
  LiabilityItem,
  MonthlySnapshot,
  SecurityHolding
} from "../../shared/src/types.ts";
import { createServer } from "../src/index.ts";

async function startTestServer(fetchFn?: typeof fetch) {
  const server = createServer({
    dbPath: ":memory:",
    fetchFn
  });
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;
  return {
    baseUrl,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      })
  };
}

test("CRUD round-trip for securities, general assets, and liabilities", async () => {
  const { baseUrl, close } = await startTestServer();
  try {
    // 1. Create security -> 201
    const createSecRes = await fetch(`${baseUrl}/api/securities`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "台積電",
        market: "TW",
        symbol: "2330",
        shares: 1000,
        fallbackPrice: 2120,
        averageCost: 1500,
        note: "核心持股"
      })
    });
    assert.equal(createSecRes.status, 201);
    const createdSec = (await createSecRes.json()) as SecurityHolding;
    assert.equal(createdSec.name, "台積電");

    // 2. Create general asset -> 201
    const createGenRes = await fetch(`${baseUrl}/api/general-assets`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "現金存款",
        category: "現金與存款",
        currency: "TWD",
        costOriginal: null,
        valueOriginal: 500000,
        updatedAt: "2026-12-28",
        note: ""
      })
    });
    assert.equal(createGenRes.status, 201);
    const createdGen = (await createGenRes.json()) as GeneralAsset;

    // 3. Create liability -> 201
    const createLiabRes = await fetch(`${baseUrl}/api/liabilities`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "信貸",
        amountTwd: 120000,
        note: ""
      })
    });
    assert.equal(createLiabRes.status, 201);
    const createdLiab = (await createLiabRes.json()) as LiabilityItem;

    // 4. Read back via GET /api/dashboard -> 200
    const dashRes = await fetch(`${baseUrl}/api/dashboard`);
    assert.equal(dashRes.status, 200);
    const dash = (await dashRes.json()) as DashboardResponse;
    assert.equal(dash.securities.length, 1);
    assert.equal(dash.generalAssets.length, 1);
    assert.equal(dash.liabilities.length, 1);
    assert.equal(dash.summary.totalAssetsTwd, 2620000);
    assert.equal(dash.summary.totalLiabilitiesTwd, 120000);
    assert.equal(dash.summary.netWorthTwd, 2500000);

    // 5. Update security -> 200
    const updateSecRes = await fetch(`${baseUrl}/api/securities/${createdSec.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "台積電",
        market: "TW",
        symbol: "2330",
        shares: 2000,
        fallbackPrice: 2120,
        averageCost: 1500,
        note: "加碼"
      })
    });
    assert.equal(updateSecRes.status, 200);

    // 6. Delete created items -> 204, then 404 on repeat
    const delSecRes = await fetch(`${baseUrl}/api/securities/${createdSec.id}`, {
      method: "DELETE"
    });
    assert.equal(delSecRes.status, 204);
    const delSecAgain = await fetch(`${baseUrl}/api/securities/${createdSec.id}`, {
      method: "DELETE"
    });
    assert.equal(delSecAgain.status, 404);

    assert.equal(
      (
        await fetch(`${baseUrl}/api/general-assets/${createdGen.id}`, {
          method: "DELETE"
        })
      ).status,
      204
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/liabilities/${createdLiab.id}`, {
          method: "DELETE"
        })
      ).status,
      204
    );
  } finally {
    await close();
  }
});

test("Validation rejects invalid payloads with 400", async () => {
  const { baseUrl, close } = await startTestServer();
  try {
    const badSec = await fetch(`${baseUrl}/api/securities`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "",
        market: "TW",
        symbol: "2330",
        shares: -10,
        fallbackPrice: null,
        averageCost: null,
        note: ""
      })
    });
    assert.equal(badSec.status, 400);

    const badGen = await fetch(`${baseUrl}/api/general-assets`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "測試",
        category: "不存在類別",
        currency: "TWD",
        costOriginal: null,
        valueOriginal: 100
      })
    });
    assert.equal(badGen.status, 400);
  } finally {
    await close();
  }
});

test("Sample data, offline quote fallback degradation, snapshots, and export", async () => {
  const failingFetch: typeof fetch = () =>
    Promise.reject(new Error("Network offline"));

  const { baseUrl, close } = await startTestServer(failingFetch);
  try {
    const sampleRes = await fetch(`${baseUrl}/api/sample-data`, {
      method: "POST"
    });
    assert.equal(sampleRes.status, 201);
    const sampleDash = (await sampleRes.json()) as DashboardResponse;
    assert.equal(Math.round(sampleDash.summary.totalAssetsTwd), 17332130);

    // Offline refresh still returns 200 and activates fallback flags
    const refreshRes = await fetch(`${baseUrl}/api/quotes/refresh`, {
      method: "POST"
    });
    assert.equal(refreshRes.status, 200);
    const refreshedDash = (await refreshRes.json()) as DashboardResponse;
    assert.equal(Math.round(refreshedDash.summary.totalAssetsTwd), 17332130);
    assert.equal(refreshedDash.exchangeRates.usedFallback.USD, true);
    assert.equal(refreshedDash.securities.every((s) => s.usedFallbackPrice), true);

    // Snapshot creation -> 201
    const snapRes = await fetch(`${baseUrl}/api/snapshots`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ snapshotDate: "2026-12-24" })
    });
    assert.equal(snapRes.status, 201);
    const snap = (await snapRes.json()) as MonthlySnapshot;
    assert.equal(Math.round(snap.totalAssetsTwd), 17332130);

    // Exports -> 200
    const jsonExport = await fetch(`${baseUrl}/api/export/json`);
    assert.equal(jsonExport.status, 200);
    const csvExport = await fetch(`${baseUrl}/api/export/csv`);
    assert.equal(csvExport.status, 200);
    const csvText = await csvExport.text();
    assert.ok(csvText.includes("台積電"));
  } finally {
    await close();
  }
});
