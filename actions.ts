// The items in a project's own menu. Pi Roam calls them outside of React, so the rail keeps here what they need.

import type { Context, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { EditIcon, KeepIcon, KeepOffIcon } from "@earendil-works/pi-roam/v1/web";
import type { RailAction, RailRow } from "@earendil-works/pi-roam/v1/web/coding";
import { messages } from "./messages.ts";
import { added, removed } from "./pin-list.ts";
import type { ChangePins } from "./pins.ts";
import { wowSidebarPlugin } from "./plugin.ts";

type Now = {
	readonly ids: ReadonlySet<WorkspaceId>;
	readonly change: ChangePins;
	readonly pickIcon: (workspace: WorkspaceId) => void;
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

const change = async (edit: Parameters<ChangePins>[0], context: Context) => now?.change(edit, context);

export const ROW_ACTIONS: readonly RailAction[] = [
	{
		id: wowSidebarPlugin.id("pin"),
		title: messages.message("pin"),
		icon: KeepIcon,
		order: 2,
		appliesTo: (row) => now !== undefined && isPlace(row) && !isPinned(row),
		run: (row, context) => change(added(row.workspace), context),
	},
	{
		id: wowSidebarPlugin.id("unpin"),
		title: messages.message("unpin"),
		icon: KeepOffIcon,
		order: 2,
		appliesTo: isPinned,
		run: (row, context) => change(removed(row.workspace), context),
	},
	{
		id: wowSidebarPlugin.id("icon"),
		title: messages.message("icon"),
		icon: EditIcon,
		order: 3,
		appliesTo: isPinned,
		run: async (row) => now?.pickIcon(row.workspace),
	},
];
