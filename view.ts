// Which view the sidebar shows: the person's choice, remembered on this device, and the detours the page takes when
// something outside of it is opened.

import { nul, union, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { plugin, slotOf, useHost, useMe, usePageSlot } from "@earendil-works/pi-roam/v1/web";
import { useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { type Detour, detourTo, UNREAD, type View } from "./pin-list.ts";
import { type MyPins, usePins } from "./pins.ts";
import { wowSidebarPlugin } from "./plugin.ts";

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
	const found = wanted === null || wanted === UNREAD || pins.shown.some(({ workspace }) => workspace === wanted);
	const detoured = detour !== undefined;
	const waits = !known || (!found && pins.state === "loading");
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
	const stays = before === null || before === UNREAD || pins.shown.some(({ workspace }) => workspace === before);
	const view = settled === undefined && stays ? before : settled;
	return useMemo(() => ({ ...pins, view, detoured, choose }), [pins, view, detoured, choose]);
}

/** Moves the view along when the page opens something outside of it. For the rail alone. */
export function useFollowPage({ shown, state, ids, choose }: Switcher): void {
	const host = useHost();
	const known = useMe() !== undefined;
	const route = useRoute();
	const path = route.kind === "target" ? route.path : undefined;
	const at = route.kind === "target" ? targetId(route.target) : undefined;
	const followed = useRef<string>(undefined);
	useLayoutEffect(() => {
		if (path === undefined || at === undefined) followed.current = undefined;
		if (path === undefined || at === undefined || !known || state === "loading" || followed.current === at) return;
		// Once for each thing opened: a pin the person presses afterwards stays.
		followed.current = at;
		const detour = slotOf(host, Detoured);
		const pins = shown.map(({ workspace }) => workspace);
		const chosen = slotOf(host, Chosen).read();
		detour.set(
			detourTo(
				path,
				chosen === UNREAD || (chosen !== null && pins.includes(chosen)) ? chosen : null,
				detour.read(),
				pins,
			),
		);
	}, [path, at, known, state, shown, host]);
	useLayoutEffect(() => {
		if (!known || state !== "ready") return;
		const chosen = slotOf(host, Chosen).read();
		// Unpinned: pinning it again later is no reason to go there.
		if (chosen !== null && chosen !== UNREAD && !ids.has(chosen)) choose(null);
	}, [known, state, ids, choose, host]);
}

function targetId(target: { readonly kind: string; readonly workspace: string }): string {
	return JSON.stringify(target);
}

function useLate(waits: boolean): boolean {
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
