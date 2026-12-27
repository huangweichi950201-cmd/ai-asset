import { execSync } from "node:child_process";
import fs from "node:fs";

function readStdin() {
  try {
    return fs.readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

function main() {
  const raw = readStdin().trim();
  if (!raw) {
    process.stdout.write("{}\n");
    return;
  }

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    process.stdout.write("{}\n");
    return;
  }

  const targetPath = String(
    payload?.toolCall?.args?.Path ?? payload?.toolCall?.args?.path ?? ""
  ).replace(/\\/g, "/");

  const isSkeleton =
    /(^|\/)(server|shared)\//.test(targetPath) ||
    /\/?(package\.json|tsconfig.*\.json|eslint\.config\.js)$/.test(targetPath);

  if (!isSkeleton) {
    process.stdout.write("{}\n");
    return;
  }

  try {
    execSync("npm run typecheck", {
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 12000,
      encoding: "utf8"
    });
    process.stdout.write("{}\n");
  } catch (err) {
    const out = [err?.stdout, err?.stderr].filter(Boolean).join("\n").slice(0, 1200);
    process.stdout.write(
      JSON.stringify({
        overwriteResult: `骨架快檢 (npm run typecheck) 失敗：\n${out}`
      }) + "\n"
    );
  }
}

main();
