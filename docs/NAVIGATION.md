# Navigation (AppPort/ui/1)

Meetings publishes its own navigation so a host, such as Boundry Workplace, can link to it without keeping a copy
of its routes. It uses the existing AppPort/ui/1 contract (`@appport/protocol` 1.8.0, `ui.ts`). It adds no other
protocol.

## What is published

`GET /v1/ui` is served by the `ui` component (`components/ui.ts`) mounted on `/v1/`. It answers only `/v1/ui`:
other methods get 405, and other paths under `/v1/` get 404. The data is in `src/navigation.ts`. The document is
anonymous, the same for every caller, and `Cache-Control: no-store`.

| Surface id | Title | Route | What it is |
|---|---|---|---|
| `home` | Meetings | `/` | The meetings home every member opens |
| `meetings` | Meeting | `/meetings` | The prefix of a meeting's address by id. It is not a page of its own: see below |

Navigation has one entry, `home`, labelled "Meetings" in the group "Meetings". Every `capabilities` list is empty.

## A meeting's address never carries its code

A meeting's code admits people to it (`feltkit/_meeting.ts` `mayAttend`). The join route `/m/<code>` is
therefore never published or handed out, and `/m` is not a published surface. A host that only keeps resource
addresses under published surfaces cannot keep a code.

Instead, this slice adds the smallest product-native deep link:

| Resource type | Address | Resolves |
|---|---|---|
| `meeting` | `/meetings/<meetingId>` | `MeetingById` (`src/App.tsx`) calls the `meetings:locate` query |

`meetings:locate` (`feltkit/meetings.ts`):
- returns the code **only** to the meeting's host or an invitee, whose access never depended on the code;
- answers everyone else with the same `NOT_FOUND`, for a meeting that does not exist and for one that is not
  theirs, so the address reveals nothing;
- validates the id shape (`MEETING_ID`) before reading.

The page then opens `/m/<code>` in Meetings, on the person's own session. A person who may not attend sees
"Meeting unavailable" (`data-testid="meeting-unavailable"`). The code is never shown, and the address is never
rewritten to the code route.

## Handing a person back to Workplace

When the organization has a Workplace (`WORKPLACE_ORIGIN`), `orgapps:list` returns it in a new `workplace` field
(`null` otherwise), checked by `parseWorkplaceOrigin`:
- https only, except http on loopback or `*.localhost`;
- no credentials, path, query or fragment;
- `none` or empty turns it off.

The top bar shows a Workplace link (`data-testid="workplace-link"`). It is hidden during a call, so it cannot cut
a call short.

- On a meeting's page, or its recap (`/m/<code>/recap`), the link names the meeting by **id**:
  `<WORKPLACE_ORIGIN>/return/meetings?surface=meetings&type=meeting&id=<meetingId>&route=/meetings/<meetingId>`.
  It does so only for its host and invitees (`hereForMeeting`). Anyone else gets the home surface.
- It never carries the code, a title or a credential.

## Configuration

| Variable | Meaning | Default |
|---|---|---|
| `WORKPLACE_ORIGIN` | The Workplace this organization's people go back to | unset: no link |

## Compatibility

- Existing URLs (`/`, `/m/<code>`, `/m/<code>/recap`) are unchanged, and so are their permissions.
- `/meetings/<id>` is new.
- `orgapps:list` gained the `workplace` field. `tests/orgapps.test.ts` now expects `workplace: null` when
  nothing is configured.

## Tests

`tests/navigation.test.ts` (4 tests) checks:
- the publication is valid AppPort/ui/1 and names no meeting and no code route;
- `meetings:locate` answers the host and invitees only, and everyone else gets the same `NOT_FOUND`;
- the Workplace link names a meeting by id only for its host and invitees, and never carries the code;
- `orgapps:list` returns a Workplace only when one is configured, and only a safe origin.

The Workplace browser e2e runs against this server:
- a meeting is handed back by id, and its host continues to it;
- another person following the same address sees "Meeting unavailable", and the code appears nowhere.
