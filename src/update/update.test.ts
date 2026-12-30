import assert from "node:assert/strict";
import test from "node:test";
import { Sha256, base64ToBytes, sha256Hex } from "./sha256.ts";
import {
  DEFAULT_UPDATE_MANIFEST_URL,
  compareVersionName,
  decideUpdate,
  formatSizeTh,
  isCheckDue,
  isManifestUrlConfigured,
  validateManifest,
} from "./updateLogic.ts";
import type { UpdateManifest } from "./updateLogic.ts";

const goodManifest = {
  versionName: "0.2.0",
  versionCode: 2,
  apkUrl: "https://updates.krusabai.com/english-practice/EnglishPractice-v0.2.0.apk",
  sha256: "A".repeat(64),
  sizeBytes: 42_150_000,
  releaseNotesTh: "เพิ่มคลังโจทย์และปรับปรุงโหมดฝึกพูด",
  minSupportedVersionCode: 1,
  forceUpdate: false,
  publishedAt: "2026-12-30T19:00:00.000Z",
};

test("validateManifest accepts English Practice R2 manifest and normalizes sha256", () => {
  const r = validateManifest(goodManifest);
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.manifest.versionName, "0.2.0");
    assert.equal(r.manifest.versionCode, 2);
    assert.equal(
      r.manifest.apkUrl,
      "https://updates.krusabai.com/english-practice/EnglishPractice-v0.2.0.apk",
    );
    assert.equal(r.manifest.sha256, "a".repeat(64));
  }
});

test("validateManifest fills safe defaults for omitted optional fields", () => {
  const minimal = {
    versionName: "0.2.1",
    versionCode: 3,
    apkUrl: "https://updates.krusabai.com/english-practice/EnglishPractice-v0.2.1.apk",
    sha256: "b".repeat(64),
    sizeBytes: 39_000_000,
  };
  const r = validateManifest(minimal);
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.manifest.releaseNotesTh, "");
    assert.equal(r.manifest.minSupportedVersionCode, 0);
    assert.equal(r.manifest.forceUpdate, false);
    assert.equal(r.manifest.publishedAt, "");
  }
});

test("validateManifest rejects http, bad sha256, bad versionCode, bad sizeBytes, and non-object", () => {
  assert.equal(
    validateManifest({ ...goodManifest, apkUrl: "http://updates.krusabai.com/english-practice/a.apk" }).ok,
    false,
  );
  assert.equal(validateManifest({ ...goodManifest, sha256: "xyz" }).ok, false);
  assert.equal(validateManifest({ ...goodManifest, sha256: "a".repeat(63) }).ok, false);
  assert.equal(validateManifest({ ...goodManifest, versionCode: 0 }).ok, false);
  assert.equal(validateManifest({ ...goodManifest, versionCode: 1.5 }).ok, false);
  assert.equal(validateManifest({ ...goodManifest, versionName: "   " }).ok, false);
  assert.equal(validateManifest({ ...goodManifest, sizeBytes: 0 }).ok, false);
  assert.equal(validateManifest({ ...goodManifest, sizeBytes: -1 }).ok, false);
  assert.equal(validateManifest({ ...goodManifest, minSupportedVersionCode: -1 }).ok, false);
  assert.equal(validateManifest(null).ok, false);
  assert.equal(validateManifest([]).ok, false);
  assert.equal(validateManifest("nope").ok, false);
});

test("compareVersionName handles standard and multi-digit dotted versions", () => {
  assert.equal(compareVersionName("0.2.0", "0.1.0"), 1);
  assert.equal(compareVersionName("0.1.0", "0.2.0"), -1);
  assert.equal(compareVersionName("1.0", "1.0.0"), 0);
  assert.equal(compareVersionName("0.10.0", "0.9.9"), 1);
  assert.equal(compareVersionName("1.2.3", "1.2.3"), 0);
});

test("decideUpdate returns none, optional, or force accurately", () => {
  const base = (validateManifest(goodManifest) as { ok: true; manifest: UpdateManifest }).manifest;
  const m = (patch: Partial<UpdateManifest>): UpdateManifest => ({ ...base, ...patch });

  assert.equal(decideUpdate(2, m({})), "none");
  assert.equal(decideUpdate(3, m({})), "none");
  assert.equal(decideUpdate(1, m({})), "optional");
  assert.equal(decideUpdate(1, m({ forceUpdate: true })), "force");
  assert.equal(decideUpdate(1, m({ minSupportedVersionCode: 2 })), "force");
  assert.equal(decideUpdate(2, m({ forceUpdate: true, versionCode: 2 })), "none");
});

test("isCheckDue throttles automatic checks to once every 24 hours", () => {
  const now = 1_700_000_000_000;
  assert.equal(isCheckDue(null, now), true);
  assert.equal(isCheckDue(Number.NaN, now), true);
  assert.equal(isCheckDue(now - 60_000, now), false);
  assert.equal(isCheckDue(now - 24 * 60 * 60 * 1000, now), true);
});

test("isManifestUrlConfigured validates R2 HTTPS manifest URL and rejects placeholder/http", () => {
  assert.equal(isManifestUrlConfigured(DEFAULT_UPDATE_MANIFEST_URL), true);
  assert.equal(
    isManifestUrlConfigured("https://REPLACE-WITH-YOUR-R2-DOMAIN/english-practice/latest.json"),
    false,
  );
  assert.equal(
    isManifestUrlConfigured("http://updates.krusabai.com/english-practice/latest.json"),
    false,
  );
  assert.equal(isManifestUrlConfigured(""), false);
  assert.equal(isManifestUrlConfigured(undefined), false);
  assert.equal(isManifestUrlConfigured(null), false);
});

test("formatSizeTh formats bytes, KB, and MB in Thai", () => {
  assert.equal(formatSizeTh(512), "512 ไบต์");
  assert.equal(formatSizeTh(2048), "2 KB");
  assert.equal(formatSizeTh(40_622_622), "38.7 MB");
});

test("sha256Hex matches NIST FIPS 180-4 known-answer vectors", () => {
  const enc = new TextEncoder();
  assert.equal(
    sha256Hex(enc.encode("")),
    "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  );
  assert.equal(
    sha256Hex(enc.encode("abc")),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
  assert.equal(
    sha256Hex(enc.encode("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq")),
    "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1",
  );
});

test("Sha256 incremental chunked updates match one-shot digest across odd chunk sizes", () => {
  const data = new Uint8Array(100_003);
  for (let i = 0; i < data.length; i++) data[i] = (i * 31 + 7) & 0xff;
  const h = new Sha256();
  let offset = 0;
  for (const size of [1, 63, 64, 65, 1000, 65536, 7, 33333]) {
    h.update(data.subarray(offset, offset + size));
    offset += size;
  }
  h.update(data.subarray(offset));
  assert.equal(h.digestHex(), sha256Hex(data));
});

test("base64ToBytes decodes arbitrary byte chunks with all padding lengths", () => {
  for (const sample of [
    new Uint8Array([]),
    new Uint8Array([42]),
    new Uint8Array([0, 255]),
    new Uint8Array([0, 1, 2, 250, 251, 252, 253, 254, 255, 10, 20]),
  ]) {
    const b64 = Buffer.from(sample).toString("base64");
    assert.deepEqual(base64ToBytes(b64), sample);
  }
  // Handles embedded newlines returned by chunked base64 readers
  const wrapped = Buffer.from("EnglishPractice").toString("base64").replace(/(.{4})/g, "$1\n");
  assert.deepEqual(base64ToBytes(wrapped), new TextEncoder().encode("EnglishPractice"));
});
