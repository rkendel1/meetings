/**
 * Navigation publication (GET /v1/ui) and meetings by id (/meetings/<id>, meetings:locate), against the real
 * FeltKit runtime. A meeting's id opens it only for its host and invitees; for anyone else an unknown id, a
 * deleted meeting and a meeting they are not invited to give the same answer. No address handed to Workplace
 * carries a meeting code.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { filterUiContribution, validateUiContribution } from "@appport/protocol";
import { createTestApp } from "@feltdb/feltkit/testing";
import { api } from "../feltkit/_generated/api";
import { PRODUCT_VERSION, UI_CONTRIBUTION, hereForMeeting, parseWorkplaceOrigin, workplaceReturnUrl } from "../src/navigation";

const CODE = /[a-z]{3}-[a-z]{4}-[a-z]{3}/;

async function refused(p: Promise<unknown>): Promise<{ code: string; message: string }> {
  try {
    await p;
  } catch (e: any) {
    return { code: e.code, message: e.message };
  }
  throw new Error("expected a refusal");
}

test("the publication is a valid AppPort/ui/1 contribution that names no meeting and no code route", () => {
  const valid = validateUiContribution(UI_CONTRIBUTION);
  assert.equal(valid.product.id, "meetings");
  assert.equal(valid.product.version, JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version);
  assert.equal(PRODUCT_VERSION, valid.product.version);
  const anonymous = filterUiContribution(valid, []);
  assert.deepEqual(anonymous.surfaces.map((s) => [s.id, s.route]), [["home", "/"], ["meetings", "/meetings"]]);
  assert.doesNotMatch(JSON.stringify(valid), CODE);
  assert.ok(valid.surfaces.every((s) => !s.route.startsWith("/m/") && s.route !== "/m"), "no code route is a surface");
});

test("meetings:locate opens a meeting by id for its host and invitees only; everyone else sees nothing", async () => {
  const t = await createTestApp();
  try {
    const open = await t.as("ada").mutation(api.meetings.create, { title: "Open planning", access: "link", invited: ["grace"] });
    const closed = await t.as("ada").mutation(api.meetings.create, { title: "Board", access: "invited", invited: ["grace"] });

    // Host and invitee: the meeting's own address (they may already use its code).
    assert.deepEqual(await t.as("ada").query(api.meetings.locate, { id: open.id }), { code: open.code });
    assert.deepEqual(await t.as("grace").query(api.meetings.locate, { id: closed.id }), { code: closed.code });

    // Alan holds neither role. A link meeting would admit him with its code, but its id is not its code.
    const notInvitedLink = await refused(t.as("alan").query(api.meetings.locate, { id: open.id }));
    const notInvitedClosed = await refused(t.as("alan").query(api.meetings.locate, { id: closed.id }));
    const unknown = await refused(t.as("alan").query(api.meetings.locate, { id: "mzzzzzzzzzzzzzzzzzzz" }));
    const malformed = await refused(t.as("alan").query(api.meetings.locate, { id: "../m/abc-defg-hij" }));
    for (const r of [notInvitedLink, notInvitedClosed, unknown, malformed]) assert.deepEqual(r, unknown, "indistinguishable");
    assert.equal(unknown.code, "NOT_FOUND");
    assert.doesNotMatch(unknown.message, CODE);

    // Signed out: refused before anything is looked up.
    assert.equal((await refused(t.query(api.meetings.locate, { id: open.id }))).code, "UNAUTHORIZED");

    // A deleted meeting resolves to nothing, not to another meeting.
    await t.as("ada").mutation(api.meetings.remove, { code: closed.code });
    assert.deepEqual(await refused(t.as("grace").query(api.meetings.locate, { id: closed.id })), unknown);
    // Removing an invitee takes the address away from them at once.
    await t.as("ada").mutation(api.meetings.update, { code: open.code, invited: [] });
    assert.deepEqual(await refused(t.as("grace").query(api.meetings.locate, { id: open.id })), unknown);
  } finally {
    await t.close?.();
  }
});

test("the Workplace link names a meeting by id, only for its host and invitees, and never carries its code", () => {
  const meeting = { id: "mabc12345xyz", code: "abc-defg-hij", hostId: "ada", invited: ["grace"] };
  for (const me of ["ada", "grace"]) {
    const url = new URL(workplaceReturnUrl("https://workplace.example", hereForMeeting(meeting, me)));
    assert.equal(url.origin, "https://workplace.example");
    assert.equal(url.pathname, "/return/meetings");
    assert.equal(url.searchParams.get("surface"), "meetings");
    assert.equal(url.searchParams.get("type"), "meeting");
    assert.equal(url.searchParams.get("id"), meeting.id);
    assert.equal(url.searchParams.get("route"), `/meetings/${meeting.id}`);
    assert.doesNotMatch(url.toString(), CODE);
  }
  // Someone who came in with the link: Workplace gets the product, not the meeting.
  const alan = new URL(workplaceReturnUrl("https://workplace.example", hereForMeeting(meeting, "alan")));
  assert.deepEqual([...alan.searchParams.entries()], [["surface", "home"]]);
  assert.deepEqual(hereForMeeting(undefined, "ada"), { surface: "home" });
});

test("orgapps:list names the organization's Workplace only when it is configured, and only a safe origin", async () => {
  const before = process.env.WORKPLACE_ORIGIN;
  try {
    for (const [value, expected] of [[undefined, null], ["https://workplace.example/", { origin: "https://workplace.example" }], ["http://workplace.example", null], ["https://workplace.example/next", null]] as const) {
      if (value === undefined) delete process.env.WORKPLACE_ORIGIN;
      else process.env.WORKPLACE_ORIGIN = value;
      const t = await createTestApp();
      try {
        assert.deepEqual((await t.as("grace").query(api.orgapps.list, {})).workplace, expected, String(value));
      } finally {
        await t.close?.();
      }
    }
    assert.equal(parseWorkplaceOrigin("javascript:alert(1)"), null);
  } finally {
    if (before === undefined) delete process.env.WORKPLACE_ORIGIN;
    else process.env.WORKPLACE_ORIGIN = before;
  }
});
