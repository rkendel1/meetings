/**
 * The app switcher's source: Multiplayer's URL (where the organization's EVE runs) and the organization's Eve-connected
 * agent, for signed-in members only. Meetings stays its own application: this is a link, not shared state.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createTestApp } from "@feltdb/feltkit/testing";
import { api } from "../feltkit/_generated/api";

test("orgapps:list names Multiplayer and the organization's Eve-connected agent, to members only", async () => {
  const before = process.env.MULTIPLAYER_URL;
  process.env.MULTIPLAYER_URL = "https://eve-builder.fly.dev/";
  const t = await createTestApp();
  try {
    let out = await t.as("ada").query(api.orgapps.list, {});
    assert.deepEqual(out, { multiplayer: { url: "https://eve-builder.fly.dev" }, eve: null, workplace: null });
    await t.as("ada").mutation(api.orgagents.register, { principalId: "eve", name: "EVE", connector: "eve", connectorGrant: "wg_test" });
    await t.as("ada").mutation(api.orgagents.register, { principalId: "claude", name: "Claude" });
    out = await t.as("grace").query(api.orgapps.list, {});
    assert.deepEqual(out.eve, { name: "EVE", principalId: "eve" });
    await t.as("ada").mutation(api.orgagents.setStatus, { principalId: "eve", status: "disabled" });
    assert.equal((await t.as("grace").query(api.orgapps.list, {})).eve, null);
    await assert.rejects(t.asAnonymous ? t.asAnonymous().query(api.orgapps.list, {}) : t.as(null as any).query(api.orgapps.list, {}));
  } finally {
    if (before === undefined) delete process.env.MULTIPLAYER_URL; else process.env.MULTIPLAYER_URL = before;
    await t.close?.();
  }
});
