import { test } from "node:test";
import assert from "node:assert/strict";
import demo from "../demo.json";
import { DEMO, demoActive } from "../src/demo";

// demo.json turns on the shared personas for the public demo. A deployment with single sign-on has no password
// accounts for them, so it is never a demo: no persona picker, no "this is a demo" banner, no demo retention.
test("demo mode follows demo.json where password accounts exist", () => {
  assert.equal(DEMO, demo.personas === true);
  assert.equal(demoActive({ password: true }), DEMO);
  assert.equal(demoActive(undefined), DEMO);
});
test("demo mode is off when the deployment signs in only through its identity provider", () => {
  assert.equal(demoActive({ password: false }), false);
});
