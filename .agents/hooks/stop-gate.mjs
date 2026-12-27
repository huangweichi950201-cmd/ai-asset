import { execSync } from "node:child_process";
import fs from "node:fs";

function readStdin() {
  try {
    return fs.readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

function getAddedDiffLines() {
  try {
    const unstaged = execSync("git diff -U0 -- . :(exclude).agents/hooks", {
      encoding: "utf8",
      timeout: 5000
    });
    const staged = execSync("git diff --cached -U0 -- . :(exclude).agents/hooks", {
      encoding: "utf8",
      timeout: 5000
    });
    return `${unstaged}\n${staged}`
      .split(/\r?\n/)
      .filter((line) => line.startsWith("+") && !line.startsWith("+++"));
  } catch {
    return [];
  }
}

function main() {
  const raw = readStdin().trim();
  let payload = {};
  if (raw) {
    try {
      payload = JSON.parse(raw);
    } catch {
      process.stdout.write("{}\n");
      return;
    }
  }

  if (
    payload?.continuationActive === true ||
    Number(payload?.executionNum ?? 0) > 0 ||
    payload?.terminationReason === "USER_CANCELED" ||
    payload?.terminationReason === "ERROR"
  ) {
    process.stdout.write("{}\n");
    return;
  }

  const addedLines = getAddedDiffLines();
  const cheatPatterns = [/\.skip\s*\(/, /\bxit\s*\(/, /\bit\.only\s*\(/, /@ts-ignore/];
  const hits = addedLines.filter((line) =>
    cheatPatterns.some((pattern) => pattern.test(line))
  );

  if (hits.length > 0) {
    process.stdout.write(
      JSON.stringify({
        decision: "continue",
        reason: `偵測到本輪新增了跳過測試或繞過型別標記（${hits[0].slice(1, 80)}），請移除後再結束。`
      }) + "\n"
    );
    return;
  }

  process.stdout.write("{}\n");
}

main();
