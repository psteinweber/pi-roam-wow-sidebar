// What the plugin's server and page parts share: a person's pins, looks and mutes, and which sessions put a dot on one. Data only.

import {
	arr,
	bool,
	bytes,
	type KindName,
	method,
	obj,
	oneOf,
	opt,
	PersonId,
	Server,
	type Static,
	str,
	ThingId,
	unread,
	WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { ReadAt, SessionSummary, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { BASE64_MAX, FAVICON_KEY } from "./favicon.ts";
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

/** How the sidebar lists what there is: the calm list, or Pi Roam's own tree. */
export const Listing = wowSidebarPlugin.preference("listing", {
	version: 1,
	schema: oneOf("calm", "tree"),
	default: "calm",
});
export type StoredListing = Static<typeof Listing.schema>;

/** What stands for a session in the calm list: today's shapes, or a small bot of squares. */
export const Figures = wowSidebarPlugin.preference("figures", {
	version: 1,
	schema: oneOf("shapes", "pixels"),
	default: "shapes",
});
export type StoredFigures = Static<typeof Figures.schema>;

/** The most spaces a person can have, and what each can hold. */
export const SPACES_MAX = 20;
export const ITEMS_MAX = 300;
export const OUT_MAX = 300;
export const NAME_MAX = 60;

const IN_SPACE = { workspace: WorkspaceId, thing: opt(ThingId) };

/**
 * A person's spaces: lists of sessions and things in their own order. `folders` bring all that is in them; `items` is the
 * order, with `own` for what the person put there by hand; `out` is what they took out although a folder brings it. Apart
 * from the pins: older versions don't know it and leave it alone. Open, as the looks are.
 */
export const Spaces = wowSidebarPlugin.preference("spaces", {
	version: 1,
	schema: arr(
		obj(
			{
				id: str({ min: 1, max: 64 }),
				name: str({ min: 1, max: NAME_MAX }),
				icon: opt(str({ min: 1, max: 64 })),
				outline: opt(str({ min: 1, max: 6000 })),
				folders: arr(WorkspaceId, { max: 50 }),
				items: arr(obj({ ...IN_SPACE, own: opt(bool()) }, { open: true }), { max: ITEMS_MAX }),
				out: arr(obj(IN_SPACE, { open: true }), { max: OUT_MAX }),
			},
			{ open: true },
		),
		{ max: SPACES_MAX },
	),
	default: [],
});
export type StoredSpace = Static<typeof Spaces.schema>[number];

/** The websites' icons of the signed-in person. */
export const Favicons = wowSidebarPlugin.remote("favicons", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({ person: PersonId }),
	methods: {
		/** The picture as the site has it: to be drawn, never to be stored or opened. */
		find: method(obj({ address: str({ max: 2000 }) }), obj({ type: str(), bytes: bytes() })),
		/** Keeps a small PNG and answers what a look holds for it. */
		save: method(obj({ base64: str({ max: BASE64_MAX }) }), obj({ icon: str() })),
	},
});

/** One of the person's pictures, each read on its own: the looks, sent whole at each change, only name it. Empty: none. */
export const Favicon = wowSidebarPlugin.remote("favicon", {
	version: 1,
	params: { key: str({ pattern: FAVICON_KEY.source }) },
	hostAddress: () => Server(),
	admission: obj({ person: PersonId }),
	state: { base64: str() },
});

/**
 * The things with a view of their own that Pi Roam comes with, by name: they are found in the picker of a space. Pi Roam
 * answers this only to its owners; for others the page looks into each place.
 */
export const VIEWED = ["pi.html-widgets.widget", "pi.markdown-documents.document", "pi.canvas.board"] as const;
export const Viewed = wowSidebarPlugin.selection("viewed", {
	kinds: VIEWED.map((name) => ({ name: name as KindName })),
	// Also in sessions, which "below" leaves out.
	depth: "everything",
	sort: [{ by: "touchedAt", dir: "desc" }],
});

/** The sessions anywhere in a place with an answer the person hasn't seen, by the same rule as Pi Roam's own mark. */
export const Unread = wowSidebarPlugin.selection("unread", {
	kinds: [SessionWorkspace],
	depth: "below",
	where: unread(ReadAt, SessionSummary.field("answeredAt")),
	sort: [{ by: "touchedAt", dir: "desc" }],
});
