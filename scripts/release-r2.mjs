// Release tooling for English Practice: build latest.json for a built APK and
// (optionally) upload APK, content-pack.json, and manifest to Cloudflare R2.
//
// Defaults:
//   R2_BUCKET          = "school-apps-updates"
//   R2_PUBLIC_BASE_URL = "https://updates.krusabai.com"
//   prefix             = "english-practice"
//
// Usage (dry-run is the default — writes manifest locally, prints the exact
// wrangler upload commands, uploads nothing until --upload is passed):
//
//   node scripts/release-r2.mjs \
//     --apk ./EnglishPractice-v0.1.0.apk \
//     --version 0.1.0 --version-code 1 \
//     --notes "เปิดตัว English Practice v0.1.0" \
//     [--min-supported 1] [--force] [--out dist-release] \
//     [--content-pack ./content-pack.json] [--upload]
//
// Independent content-pack upload (does NOT touch latest.json):
//
//   node scripts/release-r2.mjs \
//     --content-pack-only ./content-pack.json [--upload]
//
// Layout on R2 (bucket: school-apps-updates):
//   english-practice/EnglishPractice-v<version>.apk  (immutable, long cache — uploaded FIRST)
//   english-practice/content-pack.json               (no-cache — uploaded SECOND / or independently)
//   english-practice/latest.json                     (no-cache — uploaded LAST)
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";

const PREFIX = "english-practice";

function printUsage() {
  console.log(`การใช้งาน scripts/release-r2.mjs (ค่าเริ่มต้นเป็น dry-run — ไม่อัปโหลดจริงจนกว่าจะใส่ --upload):

  1) สร้าง manifest (latest.json) และ/หรืออัปโหลด APK:
     node scripts/release-r2.mjs \\
       --apk <path> --version <x.y.z> --version-code <n> \\
       --notes "<รายละเอียดอัปเดตภาษาไทย>" \\
       [--min-supported <n>] [--force] [--out dist-release] \\
       [--content-pack <path>] [--upload]

  2) อัปโหลดเฉพาะ content-pack.json โดยไม่แตะ latest.json:
     node scripts/release-r2.mjs --content-pack-only <path> [--upload]

ตัวแปรสภาพแวดล้อมเสริม:
  R2_BUCKET          (ค่าเริ่มต้น: school-apps-updates)
  R2_PUBLIC_BASE_URL (ค่าเริ่มต้น: https://updates.krusabai.com)
  CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID (ใช้เมื่อใส่ --upload)`);
}

function parseArgs(argv) {
  const args = {
    upload: false,
    force: false,
    minSupported: 0,
    out: "dist-release",
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      const v = argv[++i];
      if (v === undefined) throw new Error(`missing value for ${a}`);
      return v;
    };
    if (a === "--help" || a === "-h") args.help = true;
    else if (a === "--apk") args.apk = next();
    else if (a === "--version") args.version = next();
    else if (a === "--version-code") args.versionCode = Number(next());
    else if (a === "--notes") args.notes = next();
    else if (a === "--min-supported") args.minSupported = Number(next());
    else if (a === "--out") args.out = next();
    else if (a === "--content-pack") args.contentPack = next();
    else if (a === "--content-pack-only") args.contentPackOnly = next();
    else if (a === "--force") args.force = true;
    else if (a === "--upload") args.upload = true;
    else throw new Error(`unknown argument: ${a}`);
  }
  return args;
}

async function sha256File(filePath) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(filePath)) hash.update(chunk);
  return hash.digest("hex");
}

function validateContentPackFile(filePath) {
  const resolved = resolve(filePath);
  const stat = statSync(resolved);
  const raw = readFileSync(resolved, "utf8");
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new Error(`ไฟล์ content-pack ไม่ใช่ JSON ที่ถูกต้อง (${resolved}): ${err.message}`);
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`ไฟล์ content-pack ต้องเป็น JSON object (${resolved})`);
  }
  if (parsed.schemaVersion !== 1) {
    throw new Error(`content-pack ต้องมี schemaVersion = 1 (พบ: ${parsed.schemaVersion})`);
  }
  if (!Number.isInteger(parsed.packVersion) || parsed.packVersion < 1) {
    throw new Error(`content-pack ต้องมี packVersion เป็นจำนวนเต็ม >= 1 (พบ: ${parsed.packVersion})`);
  }
  return { resolved, sizeBytes: stat.size, parsed };
}

function quoteArg(arg) {
  if (/[\s;"']/u.test(arg)) {
    return `"${arg.replace(/"/g, '\\"')}"`;
  }
  return arg;
}

function formatWranglerCommand(wranglerArgs) {
  return "wrangler " + wranglerArgs.map(quoteArg).join(" ");
}

function resolveWranglerRunner() {
  const isWin = process.platform === "win32";
  try {
    execFileSync(isWin ? "wrangler.cmd" : "wrangler", ["--version"], { stdio: "ignore", shell: isWin });
    return { cmd: isWin ? "wrangler.cmd" : "wrangler", prefix: [], shell: isWin };
  } catch {
    return { cmd: isWin ? "npx.cmd" : "npx", prefix: ["--yes", "wrangler@4"], shell: isWin };
  }
}

function runWranglerPut(runner, wranglerArgs) {
  const fullArgs = [...runner.prefix, ...wranglerArgs];
  const execArgs = runner.shell ? fullArgs.map(quoteArg) : fullArgs;
  execFileSync(runner.cmd, execArgs, { stdio: "inherit", shell: runner.shell });
}

const args = parseArgs(process.argv.slice(2));
if (args.help) {
  printUsage();
  process.exit(0);
}

const bucket = process.env.R2_BUCKET ?? "school-apps-updates";
const baseUrl = (process.env.R2_PUBLIC_BASE_URL ?? "https://updates.krusabai.com").replace(/\/+$/, "");

if (!bucket || !baseUrl) {
  console.error("ต้องตั้ง env R2_BUCKET และ R2_PUBLIC_BASE_URL");
  process.exit(1);
}
if (!baseUrl.startsWith("https://")) {
  console.error("R2_PUBLIC_BASE_URL ต้องเป็น HTTPS เท่านั้น (แอปปฏิเสธ http)");
  process.exit(1);
}

const contentPackKey = `${PREFIX}/content-pack.json`;

// Mode 1: Independent content-pack.json upload (never touches latest.json)
if (args.contentPackOnly) {
  if (args.apk || args.contentPack) {
    console.error("ไม่สามารถใช้ --content-pack-only ร่วมกับ --apk หรือ --content-pack ได้");
    process.exit(1);
  }
  const packInfo = validateContentPackFile(args.contentPackOnly);
  const packSha = await sha256File(packInfo.resolved);
  const wranglerArgsContentPack = [
    "r2", "object", "put", `${bucket}/${contentPackKey}`,
    "--file", packInfo.resolved,
    "--content-type", "application/json; charset=utf-8",
    "--cache-control", "no-cache",
    "--remote",
  ];

  console.log(`content-pack: ${packInfo.resolved}`);
  console.log(JSON.stringify({
    key: contentPackKey,
    url: `${baseUrl}/${contentPackKey}`,
    schemaVersion: packInfo.parsed.schemaVersion,
    packVersion: packInfo.parsed.packVersion,
    updatedAt: packInfo.parsed.updatedAt ?? null,
    sizeBytes: packInfo.sizeBytes,
    sha256: packSha,
  }, null, 2));

  if (!args.upload) {
    console.log("\n[dry-run] ยังไม่อัปโหลด (ไม่แตะ latest.json) คำสั่งที่จะใช้จริง:");
    console.log("  " + formatWranglerCommand(wranglerArgsContentPack));
    console.log("\nใส่ --upload เพื่ออัปโหลด content-pack.json จริง (ต้อง login wrangler หรือตั้ง CLOUDFLARE_API_TOKEN ก่อน)");
  } else {
    const runner = resolveWranglerRunner();
    console.log("\nกำลังอัปโหลด content-pack.json (ไม่แตะ latest.json)…");
    runWranglerPut(runner, wranglerArgsContentPack);
    console.log(`\nเสร็จ: ${baseUrl}/${contentPackKey}`);
  }
  process.exit(0);
}

// Mode 2: APK release (+ optional content-pack) -> latest.json
if (!args.apk || !args.version || !Number.isInteger(args.versionCode) || args.versionCode <= 0) {
  console.error("ต้องระบุ --apk <path> --version <x.y.z> --version-code <n> (หรือใช้ --content-pack-only <path>)");
  process.exit(1);
}
if (!Number.isInteger(args.minSupported) || args.minSupported < 0) {
  console.error("--min-supported ต้องเป็นจำนวนเต็ม >= 0");
  process.exit(1);
}

const apkPath = resolve(args.apk);
const sizeBytes = statSync(apkPath).size;
const sha256 = await sha256File(apkPath);
const apkKey = `${PREFIX}/${basename(apkPath)}`;
const manifestKey = `${PREFIX}/latest.json`;

let contentPackInfo = null;
if (args.contentPack) {
  contentPackInfo = validateContentPackFile(args.contentPack);
}

const manifest = {
  versionName: args.version,
  versionCode: args.versionCode,
  apkUrl: `${baseUrl}/${apkKey}`,
  sha256,
  sizeBytes,
  releaseNotesTh: args.notes ?? "",
  minSupportedVersionCode: args.minSupported,
  forceUpdate: args.force,
  publishedAt: new Date().toISOString(),
};

mkdirSync(args.out, { recursive: true });
const manifestPath = join(args.out, "latest.json");
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
console.log(`manifest: ${manifestPath}`);
console.log(JSON.stringify(manifest, null, 2));

const wranglerArgsApk = [
  "r2", "object", "put", `${bucket}/${apkKey}`,
  "--file", apkPath,
  "--content-type", "application/vnd.android.package-archive",
  "--cache-control", "public, max-age=31536000, immutable",
  "--remote",
];
const wranglerArgsContentPack = contentPackInfo
  ? [
      "r2", "object", "put", `${bucket}/${contentPackKey}`,
      "--file", contentPackInfo.resolved,
      "--content-type", "application/json; charset=utf-8",
      "--cache-control", "no-cache",
      "--remote",
    ]
  : null;
const wranglerArgsManifest = [
  "r2", "object", "put", `${bucket}/${manifestKey}`,
  "--file", resolve(manifestPath),
  "--content-type", "application/json; charset=utf-8",
  "--cache-control", "no-cache",
  "--remote",
];

if (!args.upload) {
  console.log("\n[dry-run] ยังไม่อัปโหลด คำสั่งที่จะใช้จริง (เรียงลำดับ APK -> content-pack -> latest.json):");
  console.log("  " + formatWranglerCommand(wranglerArgsApk));
  if (wranglerArgsContentPack) {
    console.log("  " + formatWranglerCommand(wranglerArgsContentPack));
  }
  console.log("  " + formatWranglerCommand(wranglerArgsManifest));
  console.log("\nใส่ --upload เพื่ออัปโหลดจริง (ต้อง login wrangler หรือตั้ง CLOUDFLARE_API_TOKEN ก่อน)");
} else {
  const runner = resolveWranglerRunner();
  // STRICT ORDER: APK first, optional content-pack second, latest.json LAST
  // so clients never see a manifest pointing at an APK not yet uploaded.
  console.log("\n[1] กำลังอัปโหลด APK…");
  runWranglerPut(runner, wranglerArgsApk);
  if (wranglerArgsContentPack) {
    console.log("[2] กำลังอัปโหลด content-pack.json…");
    runWranglerPut(runner, wranglerArgsContentPack);
  }
  console.log(`[${wranglerArgsContentPack ? "3" : "2"}] กำลังอัปโหลด latest.json (ไฟล์สุดท้าย)…`);
  runWranglerPut(runner, wranglerArgsManifest);
  console.log(`\nเสร็จ: ${baseUrl}/${manifestKey}`);
  if (wranglerArgsContentPack) {
    console.log(`content-pack: ${baseUrl}/${contentPackKey}`);
  }
}
