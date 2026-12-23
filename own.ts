// What the plugin's server and page parts share: a person's pins, and which sessions put a dot on one. Data only.

import { arr, obj, opt, type Static, str, unread, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { ReadAt, SessionSummary, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { wowSidebarPlugin } from "./plugin.ts";

/** The most pins a person can have. */
export const PINS_MAX = 50;

/** The longest icon: an emoji can be many characters long. `icons.ts` says how a line icon is stored. */
export const ICON_MAX = 32;

/** A person's own pins, in their order. One they can't see now stays, and is back once they can. */
export const Pins = wowSidebarPlugin.preference("pins", {
	version: 1,
	schema: arr(obj({ workspace: WorkspaceId, icon: opt(str({ min: 1, max: ICON_MAX })) }), { max: PINS_MAX }),
	default: [],
});
export type Pin = Static<typeof Pins.schema>[number];

/** The sessions anywhere in a place with an answer the person hasn't seen, by the same rule as Pi Roam's own mark. */
export const Unread = wowSidebarPlugin.selection("unread", {
	kinds: [SessionWorkspace],
	depth: "below",
	where: unread(ReadAt, SessionSummary.field("answeredAt")),
	sort: [{ by: "touchedAt", dir: "desc" }],
});
