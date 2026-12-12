import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { xeetDir } from "../feltkit/observations";

const layout = (dir: string) => { mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, "xeet_wasm.js"), ""); writeFileSync(join(dir, "xeet_wasm_bg.wasm"), ""); };

test("xeet is found in a checkout (public/xeet) and in a built image (dist/client/xeet, no public/)", () => {
  const root = mkdtempSync(join(tmpdir(), "xeet-"));
  try {
    layout(join(root, "dist", "client", "xeet"));
    assert.equal(xeetDir(root), join(root, "dist", "client", "xeet"));
    layout(join(root, "public", "xeet"));
    assert.equal(xeetDir(root), join(root, "public", "xeet"), "the checkout's copy first");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("without xeet, observations say they are unavailable instead of failing on a missing file", () => {
  const root = mkdtempSync(join(tmpdir(), "xeet-"));
  try {
    assert.throws(() => xeetDir(root), (e: any) => e.code === "UNAVAILABLE");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
