// What the plugin's server and page parts share: a person's pins, looks and mutes, and which sessions put a dot on one. Data only.

import { arr, bool, obj, opt, type Static, str, unread, WorkspaceId } from "@earendil-works/pi-roam/v1";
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

/** The most places a person can give a look. */
export const LOOKS_MAX = 300;

/**
 * The icon and colour a person gave to places, pinned or not. An icon of the library comes with its outline: the page
 * draws it without the library, and so does a version whose library doesn't have it.
 *
 * It is apart from the pins because versions before it refuse a pin with more in it. They go on reading and changing
 * `Pins`, whose own icon wins (`looks.ts`). Open, so that a later version can add to it.
 */
export const Looks = wowSidebarPlugin.preference("looks", {
	version: 1,
	schema: arr(
		obj(
			{
				workspace: WorkspaceId,
				icon: opt(str({ min: 1, max: 64 })),
				outline: opt(str({ min: 1, max: 6000 })),
				color: opt(str({ min: 1, max: 32 })),
			},
			{ open: true },
		),
		{ max: LOOKS_MAX },
	),
	default: [],
});
export type StoredLook = Static<typeof Looks.schema>[number];

/** The most places and sessions a person can mute one by one. */
export const MUTES_MAX = 1000;

/**
 * What a person muted, places and sessions; `muted: false` for one they hear although something around it is muted. Apart
 * from the others, so that older versions, which don't know it, leave it alone. Open, as the looks are.
 */
export const Mutes = wowSidebarPlugin.preference("mutes", {
	version: 1,
	schema: arr(obj({ workspace: WorkspaceId, muted: bool() }, { open: true }), { max: MUTES_MAX }),
	default: [],
});
export type StoredMute = Static<typeof Mutes.schema>[number];

/** The sessions anywhere in a place with an answer the person hasn't seen, by the same rule as Pi Roam's own mark. */
export const Unread = wowSidebarPlugin.selection("unread", {
	kinds: [SessionWorkspace],
	depth: "below",
	where: unread(ReadAt, SessionSummary.field("answeredAt")),
	sort: [{ by: "touchedAt", dir: "desc" }],
});
