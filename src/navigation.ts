/**
 * Meetings' navigation, as it publishes it (AppPort/ui/1, GET /v1/ui: components/ui.ts) and as it hands a person
 * back to Workplace. Pure data and string building, imported by the browser and by the component.
 *
 * A meeting's code admits people to it (feltkit/_meeting.ts mayAttend), so no address published or handed out here
 * carries one. A meeting is addressed by its record id under /meetings/<id> instead: that address resolves only for
 * the meeting's host and invitees (meetings:locate), whose access never depended on the code. Nothing under /m/ is
 * ever published or handed back, and /m is not a published surface, so a host that keeps resource addresses under
 * published surfaces cannot keep a code.
 */
export const PRODUCT_ID = "meetings";
/** package.json "version" (tests/navigation.test.ts keeps them equal). */
export const PRODUCT_VERSION = "0.1.0";

export const UI_CONTRIBUTION = {
  protocol: "AppPort/ui/1",
  product: { id: PRODUCT_ID, version: PRODUCT_VERSION },
  surfaces: [
    { id: "home", title: "Meetings", route: "/", capabilities: [] as string[] },
    // /meetings alone is the same list; /meetings/<id> opens one meeting for its host and invitees.
    { id: "meetings", title: "Meeting", route: "/meetings", capabilities: [] as string[] },
  ],
  navigation: [{ id: "home", label: "Meetings", group: "Meetings", order: 0, surface: "home" }],
  composition: { requires: [] as string[] },
} as const;

/** A meeting record id as FeltDB issues it (also what /meetings/<id> accepts). */
export const MEETING_ID = /^[A-Za-z0-9_-]{8,64}$/;

export function meetingPath(id: string): string {
  return `/meetings/${encodeURIComponent(id)}`;
}

/** What the person has on screen. A meeting is named by its id, and only to its host and invitees. */
export type Here = { surface: "home" } | { surface: "meetings"; type: "meeting"; id: string };

/**
 * The address of Workplace's return page for this product, carrying what is on screen. The origin is this
 * deployment's configuration (WORKPLACE_ORIGIN, via orgapps:list), never a request value.
 */
export function workplaceReturnUrl(workplaceOrigin: string, here: Here): string {
  const url = new URL(`/return/${PRODUCT_ID}`, workplaceOrigin);
  url.searchParams.set("surface", here.surface);
  if (here.surface === "meetings") {
    url.searchParams.set("type", here.type);
    url.searchParams.set("id", here.id);
    url.searchParams.set("route", meetingPath(here.id));
  }
  return url.toString();
}

/** What a person on a meeting's page may be handed back as: the meeting, if they are its host or invited. */
export function hereForMeeting(meeting: { id: string; hostId: string; invited: readonly string[] } | undefined, me: string): Here {
  if (meeting && MEETING_ID.test(meeting.id) && (meeting.hostId === me || meeting.invited.includes(me))) return { surface: "meetings", type: "meeting", id: meeting.id };
  return { surface: "home" };
}

/** A configured Workplace origin: https, or http on a loopback name. Anything else is no Workplace at all. */
export function parseWorkplaceOrigin(value: string | undefined): string | null {
  if (!value || value.trim() === "" || value.trim() === "none") return null;
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }
  if (url.username || url.password || url.search || url.hash || (url.pathname !== "/" && url.pathname !== "")) return null;
  const loopback = url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]" || url.hostname.endsWith(".localhost");
  if (url.protocol === "https:" || (url.protocol === "http:" && loopback)) return url.origin;
  return null;
}
