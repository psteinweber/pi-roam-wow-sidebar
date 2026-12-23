// The items in a project's own menu. Pi Roam calls them outside of React, so the rail keeps here what they need.

import type { Context, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { EditIcon, KeepIcon, KeepOffIcon } from "@earendil-works/pi-roam/v1/web";
import type { RailAction, RailRow } from "@earendil-works/pi-roam/v1/web/coding";
import type { Inside } from "./inside.tsx";
import { BellIcon, BellOffIcon } from "./material-symbols.tsx";
import { messages } from "./messages.ts";
import { isMuted, withMute } from "./mutes.ts";
import type { MyPins } from "./pins.ts";
import { wowSidebarPlugin } from "./plugin.ts";

type Now = Pick<MyPins, "ids" | "canLook" | "pin" | "unpin" | "changeMutes"> & {
	readonly inside: Inside;
	readonly pickIcon: (workspace: WorkspaceId, name: string) => void;
};

let now: Now | undefined;

/** Keeps `next` for the menus until the returned call. */
export function keepForMenus(next: Now): () => void {
	now = next;
	return () => {
		if (now === next) now = undefined;
	};
}

const isPlace = (row: RailRow) =>
	row.kind === "workspace" && row.workspaceKind !== SessionWorkspace.name && row.presence.kind === "present";
const isPinned = (row: RailRow) => isPlace(row) && now?.ids.has(row.workspace) === true;

/** Whether it can be muted or unmuted, and is now what `muted` says. */
const isNow = (row: RailRow, muted: boolean): boolean => {
	if (row.kind !== "workspace" || row.presence.kind !== "present" || now?.changeMutes === undefined) return false;
	const { mutes } = now.inside.read();
	return mutes !== undefined && isMuted(now.inside.pathOf(row.workspace, row.path), mutes) === muted;
};

const setMuted = async (row: RailRow, muted: boolean, context: Context) => {
	const { inside, changeMutes } = now ?? {};
	if (inside === undefined || row.kind !== "workspace") return;
	const isIn = (workspace: WorkspaceId, place: WorkspaceId) => inside.pathOf(workspace, []).includes(place);
	await changeMutes?.(withMute(inside.pathOf(row.workspace, row.path), muted, isIn), context);
};

export const ROW_ACTIONS: readonly RailAction[] = [
	{
		id: wowSidebarPlugin.id("pin"),
		title: messages.message("pin"),
		icon: KeepIcon,
		order: 2,
		appliesTo: (row) => now !== undefined && isPlace(row) && !isPinned(row),
		run: async (row, context: Context) => now?.pin(row.workspace, context),
	},
	{
		id: wowSidebarPlugin.id("unpin"),
		title: messages.message("unpin"),
		icon: KeepOffIcon,
		order: 2,
		appliesTo: isPinned,
		run: async (row, context: Context) => now?.unpin(row.workspace, context),
	},
	{
		id: wowSidebarPlugin.id("icon"),
		title: messages.message("icon"),
		icon: EditIcon,
		order: 3,
		appliesTo: (row) => now?.canLook === true && isPlace(row),
		run: async (row) => now?.pickIcon(row.workspace, row.name),
	},
	{
		id: wowSidebarPlugin.id("mute"),
		title: messages.message("mute"),
		icon: BellOffIcon,
		order: 4,
		appliesTo: (row) => isNow(row, false),
		run: (row, context) => setMuted(row, true, context),
	},
	{
		id: wowSidebarPlugin.id("unmute"),
		title: messages.message("unmute"),
		icon: BellIcon,
		order: 4,
		appliesTo: (row) => isNow(row, true),
		run: (row, context) => setMuted(row, false, context),
	},
];
