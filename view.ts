// Which view the sidebar shows: the person's choice, remembered on this device, and the detours the page takes when
// something outside of it is opened.

import { BACKGROUND_CONTEXT, nul, reportError, type ThingId, union, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { plugin, slotOf, useHost, useMe, usePageSlot } from "@earendil-works/pi-roam/v1/web";
import { useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { type Detour, detourTo, UNREAD, type View } from "./pin-list.ts";
import { type MyPins, usePins } from "./pins.ts";
import { wowSidebarPlugin } from "./plugin.ts";
import { isSpace, spaceOf, staysIn, withItem } from "./spaces.ts";

const page = plugin(wowSidebarPlugin.name);

const Chosen = page.pageSlot<View>("chosen", {
	initial: null,
	stored: { version: 1, schema: union([WorkspaceId, nul()]) },
});
const Detoured = page.pageSlot<Detour | undefined>("detour", { initial: undefined });

/** The place whose icon the person is choosing, and where they asked for it. */
export type PickingFor = {
	readonly workspace: WorkspaceId;
	readonly name: string;
	readonly from: "row" | "tree";
};
export const Picking = page.pageSlot<PickingFor | undefined>("picking-for", { initial: undefined });

/** What the sidebar asks the person in a list of its own. */
export type Question =
	| { readonly kind: "pin" }
	/** What to put into a space. */
	| { readonly kind: "add"; readonly space: string }
	/** In which folder a new session of a space goes. */
	| { readonly kind: "new"; readonly space: string }
	/** The form of a new project in a folder. */
	| { readonly kind: "project"; readonly workspace: WorkspaceId }
	/** Into which space to put something. */
	| {
			readonly kind: "space";
			readonly workspace: WorkspaceId;
			readonly thing?: ThingId | undefined;
			readonly folder: boolean;
			readonly name: string;
	  };
export const Asked = page.pageSlot<Question | undefined>("asked", { initial: undefined });
/** The space whose name is a field, and the one the person is asked about before it is deleted. */
export const Renaming = page.pageSlot<string | undefined>("renaming-space", { initial: undefined });
export const Deleting = page.pageSlot<string | undefined>("deleting-space", { initial: undefined });

/** A new session is on its way into a space: the next one the page opens that wasn't there before. */
type Coming = { readonly space: string; readonly known: readonly WorkspaceId[]; readonly from: string };
const ComingTo = page.pageSlot<Coming | undefined>("coming", { initial: undefined });

export type Switcher = MyPins & {
	/** Whether the page went to `view` by itself. */
	readonly detoured: boolean;
	/** `undefined` while it isn't known which one it is. */
	readonly view: View | undefined;
	readonly choose: (view: View) => void;
};

/** How long the sidebar may wait for the remembered pin before it shows the whole tree. */
const PATIENCE_MS = 2_000;

export function useSwitcher(root: WorkspaceId): Switcher {
	const host = useHost();
	const pins = usePins(root);
	const [chosen] = usePageSlot(Chosen);
	const [detour] = usePageSlot(Detoured);
	// What this device remembers can be read once the page knows its person.
	const known = useMe() !== undefined;
	const wanted = detour === undefined ? chosen : detour.view;
	const isThere = (view: View | undefined): boolean =>
		view === null ||
		view === UNREAD ||
		spaceOf(pins.spaces, view) !== undefined ||
		pins.shown.some(({ workspace }) => workspace === view);
	const found = isThere(wanted);
	const detoured = detour !== undefined;
	const waits = !known || (!found && (isSpace(wanted) ? pins.spacesLoading : pins.state === "loading"));
	const late = useLate(waits);
	const choose = useCallback(
		(view: View) => {
			slotOf(host, Detoured).set(undefined);
			slotOf(host, Chosen).set(view);
		},
		[host],
	);
	const settled = waits && !late ? undefined : found && known ? wanted : null;
	// A pin just added is on its way: what was there stays until it can be shown.
	const last = useRef<View>(undefined);
	useLayoutEffect(() => {
		if (settled !== undefined) last.current = settled;
	}, [settled]);
	const before = last.current;
	const stays = before !== undefined && isThere(before);
	const view = settled === undefined && stays ? before : settled;
	return useMemo(() => ({ ...pins, view, detoured, choose }), [pins, view, detoured, choose]);
}

/** Moves the view along when the page opens something outside of it. For the rail alone. */
export function useFollowPage({ shown, state, ids, choose, spaces, spacesLoading, changeSpaces }: Switcher): void {
	const host = useHost();
	const known = useMe() !== undefined;
	const route = useRoute();
	const path = route.kind === "target" ? route.path : undefined;
	const at = route.kind === "target" ? targetId(route.target) : undefined;
	const starts = route.kind === "target" && route.piece[0] === START;
	const [coming, setComing] = usePageSlot(ComingTo);
	const followed = useRef<string>(undefined);
	useLayoutEffect(() => {
		if (path === undefined || at === undefined) followed.current = undefined;
		if (path === undefined || at === undefined || !known || state === "loading" || followed.current === at) return;
		const detour = slotOf(host, Detoured);
		const chosen = slotOf(host, Chosen).read();
		if (isSpace(chosen) && spacesLoading) return;
		// Where a new session goes is asked in the space, and it stays.
		if (starts && detour.read() === undefined && isSpace(chosen)) return;
		const space = spaceOf(spaces, coming?.space as WorkspaceId | undefined);
		const opened = path.at(-1);
		if (coming !== undefined && at !== coming.from) {
			setComing(undefined);
			if (space !== undefined && opened !== undefined && !coming.known.includes(opened) && !staysIn(space, path)) {
				followed.current = at;
				changeSpaces?.(withItem(space.id, { workspace: opened }), BACKGROUND_CONTEXT).catch((error: unknown) =>
					reportError("wow-sidebar: a new session into its space", error, BACKGROUND_CONTEXT),
				);
				return;
			}
		}
		// Once for each thing opened: a pin the person presses afterwards stays.
		followed.current = at;
		const pins = shown.map(({ workspace }) => workspace);
		const has = (view: WorkspaceId) => {
			const its = spaceOf(spaces, view);
			return its === undefined ? path.includes(view) : staysIn(its, path);
		};
		detour.set(
			detourTo(
				path,
				chosen === UNREAD || (chosen !== null && (pins.includes(chosen) || spaceOf(spaces, chosen) !== undefined))
					? chosen
					: null,
				detour.read(),
				pins,
				has,
			),
		);
	}, [path, at, starts, known, state, shown, host, spaces, spacesLoading, changeSpaces, coming, setComing]);
	useLayoutEffect(() => {
		const chosen = slotOf(host, Chosen).read();
		if (isSpace(chosen)) {
			if (known && !spacesLoading && spaceOf(spaces, chosen) === undefined) choose(null);
			return;
		}
		if (!known || state !== "ready") return;
		// Unpinned: pinning it again later is no reason to go there.
		if (chosen !== null && chosen !== UNREAD && !ids.has(chosen)) choose(null);
	}, [known, state, ids, choose, host, spaces, spacesLoading]);
}

/** The first part of Pi Roam's own address of the start screen in a place. */
export const START = "~new";

/** Remembers that the next new session is for `space`. `known` are the ones there are. */
export function useComing(): (space: string, known: readonly WorkspaceId[]) => void {
	const host = useHost();
	const route = useRoute();
	const from = route.kind === "target" ? targetId(route.target) : "";
	return useCallback((space, known) => slotOf(host, ComingTo).set({ space, known, from }), [host, from]);
}

function targetId(target: { readonly kind: string; readonly workspace: string }): string {
	return JSON.stringify(target);
}

export function useLate(waits: boolean): boolean {
	const [late, setLate] = useState(false);
	useEffect(() => {
		if (!waits) return;
		const timer = setTimeout(() => setLate(true), PATIENCE_MS);
		return () => {
			clearTimeout(timer);
			setLate(false);
		};
	}, [waits]);
	return late && waits;
}
