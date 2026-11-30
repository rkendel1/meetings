/**
 * The organization's other applications, for the header's app switcher. Meetings is its own application; the
 * organization's EVE runs with its Multiplayer deployment (the "Eve application" Meetings connects to, EVE_APP_URL),
 * where work people ask EVE for in a meeting is handed over and done. MULTIPLAYER_URL overrides the link.
 */
import { s } from "@feltdb/feltkit";
import { app, orgAgents } from "./app.js";

const env = (name: string): string | undefined => (typeof process !== "undefined" ? process.env?.[name] : undefined) || undefined;

export const list = app.query({
  access: "agents.read",
  args: {},
  returns: s.object({ multiplayer: s.nullable(s.object({ url: s.string() })), eve: s.nullable(s.object({ name: s.string(), principalId: s.string() })) }),
  handler: async (ctx) => {
    const url = env("MULTIPLAYER_URL") ?? env("EVE_APP_URL") ?? (ctx.environment.production ? null : "http://localhost:3000");
    const [eve] = ((await ctx.db.find(orgAgents, { status: "active" })) as any[]).filter((a) => a.connector === "eve");
    return { multiplayer: url ? { url: url.replace(/\/$/, "") } : null, eve: eve ? { name: eve.name, principalId: eve.principalId } : null };
  },
});
