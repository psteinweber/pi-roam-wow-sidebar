// The items in a project's own menu. Pi Roam calls them outside of React, so the rail keeps here what they need.

import type { Context, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	AddIcon,
	ChevronRightIcon,
	CloseIcon,
	EditIcon,
	FolderOpenIcon,
	KeepIcon,
	KeepOffIcon,
	KeyboardArrowDownIcon,
} from "@earendil-works/pi-roam/v1/web";
import type { RailAction, RailRow } from "@earendil-works/pi-roam/v1/web/coding";
import type { Inside } from "./inside.tsx";
import type { Levels } from "./levels.tsx";
import { filledIn } from "./list.ts";
import { BellIcon, BellOffIcon } from "./material-symbols.tsx";
import { messages } from "./messages.ts";
import { isMuted, withMute } from "./mutes.ts";
import type { MyPins } from "./pins.ts";
import { wowSidebarPlugin } from "./plugin.ts";
import { type At, isIn, type Space, withoutItem } from "./spaces.ts";
import type { Question } from "./view.ts";

type Now = Pick<MyPins, "ids" | "canLook" | "pin" | "unpin" | "changeMutes"> & {
	readonly inside: Inside;
	readonly pickIcon: (workspace: WorkspaceId, name: string) => void;
	/** The space that shows. */
	readonly space: Space | undefined;
	/** `undefined` when they can't be changed now. */
	readonly changeSpaces: MyPins["changeSpaces"];
	readonly ask: (question: Question) => void;
	/** Only while the calm list shows. */
	readonly calm:
		| {
				readonly levels: Levels;
				/** How many ids the path of a main folder has. */
				readonly main: number;
				readonly fold: (workspace: WorkspaceId, open: boolean) => void;
		  }
		| undefined;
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

const atOf = (row: RailRow): At =>
	row.kind === "thing" ? { workspace: row.workspace, thing: row.thing } : { workspace: row.workspace };
/** Whether it is a row that can be in a space: a session, a folder, or a thing with a place of its own. */
const canBeIn = (row: RailRow) =>
	now?.changeSpaces !== undefined &&
	(row.kind === "thing" ? row.from === null : row.presence.kind === "present" && row.path.length > 1);
/** The way to it, as far as a folder brings it: what is in a session comes only by hand. */
const wayTo = (row: RailRow): readonly WorkspaceId[] =>
	row.kind === "thing" && row.inSession === true ? [] : (now?.inside.pathOf(row.workspace, row.path) ?? []);
const isInSpace = (row: RailRow) =>
	canBeIn(row) && !isPlace(row) && now?.space !== undefined && isIn(now.space, atOf(row), wayTo(row));

/** The headings that go with a folder that has others in it: its own, unless a press on it folds them all, and theirs. */
const foldsIn = (row: RailRow): readonly WorkspaceId[] => {
	const calm = now?.calm;
	if (calm === undefined || !isPlace(row)) return [];
	const { read } = calm.levels;
	const below = filledIn(row.workspace, read);
	const level = read(row.workspace);
	const own = row.path.length > calm.main && level !== undefined && level.sessions.length + level.content.length > 0;
	return below.length === 0 ? [] : own ? [row.workspace, ...below] : below;
};
const hasOpen = (row: RailRow) => foldsIn(row).some((each) => now?.calm?.levels.isOpen(each) === true);
const foldAll = async (row: RailRow, open: boolean) => {
	for (const each of foldsIn(row)) now?.calm?.fold(each, open);
};

export const ROW_ACTIONS: readonly RailAction[] = [
	{
		id: wowSidebarPlugin.id("space-add"),
		title: messages.message("addToSpace"),
		icon: AddIcon,
		order: 3,
		appliesTo: canBeIn,
		run: async (row) => now?.ask({ kind: "space", ...atOf(row), folder: isPlace(row), name: row.name }),
	},
	{
		id: wowSidebarPlugin.id("space-remove"),
		title: messages.message("removeFromSpace"),
		icon: CloseIcon,
		order: 3,
		appliesTo: isInSpace,
		run: async (row, context: Context) => {
			const { space, changeSpaces } = now ?? {};
			if (space === undefined) return;
			await changeSpaces?.(withoutItem(space.id, atOf(row), wayTo(row)), context);
		},
	},
	{
		id: wowSidebarPlugin.id("open"),
		title: messages.message("open"),
		icon: FolderOpenIcon,
		order: 1,
		// A press on a heading of the calm list folds it.
		appliesTo: (row) => now?.calm !== undefined && isPlace(row),
		run: async (row, _context, links) => links.open({ kind: "workspace", workspace: row.workspace }),
	},
	{
		id: wowSidebarPlugin.id("fold-all"),
		title: messages.message("foldAll"),
		icon: ChevronRightIcon,
		order: 1,
		appliesTo: hasOpen,
		run: (row) => foldAll(row, false),
	},
	{
		id: wowSidebarPlugin.id("unfold-all"),
		title: messages.message("unfoldAll"),
		icon: KeyboardArrowDownIcon,
		order: 1,
		appliesTo: (row) => foldsIn(row).length > 0 && !hasOpen(row),
		run: (row) => foldAll(row, true),
	},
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
