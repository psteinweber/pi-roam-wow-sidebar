// The signed-in person's pins on the page: read live, with what the person may see of each, and changed at once.

import { type Context, invalid, Locate, NOT_ASKED, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { MyPreferences, readPreferenceValue } from "@earendil-works/pi-roam/v1/preferences";
import { plugin, slotOf, useHeld, useHeldEach, useHost, usePageSlot } from "@earendil-works/pi-roam/v1/web";
import { useLayoutEffect, useMemo, useRef } from "react";
import { lettersOf } from "./icons.ts";
import { type Pin, Pins } from "./own.ts";
import type { PinEdit } from "./pin-list.ts";
import { wowSidebarPlugin } from "./plugin.ts";

/** A pin the person can see. */
export type ShownPin = {
	readonly workspace: WorkspaceId;
	readonly name: string;
	readonly kind: string;
	/** The ids from the top down to it. */
	readonly path: readonly WorkspaceId[];
	/** What the person chose, as it is stored: `faceOf` reads it. */
	readonly icon: string | undefined;
	/** What stands for it without one. */
	readonly letters: string;
};

export type ChangePins = (edit: PinEdit, context: Context) => Promise<void>;

export type MyPins = {
	/** `off`: Pi Roam doesn't keep pins now, for example because the plugin's server part isn't running. */
	readonly state: "loading" | "ready" | "off";
	readonly shown: readonly ShownPin[];
	readonly ids: ReadonlySet<WorkspaceId>;
	readonly change: ChangePins;
};

/** The pins as just changed, until the server has them. */
const Pending = plugin(wowSidebarPlugin.name).pageSlot<readonly Pin[] | undefined>("pending", { initial: undefined });

const CURRENT = ["current"] as const;
const LOCATED = ["located"] as const;
const NONE: readonly Pin[] = [];

/** The person's pins below `root`, the place the sidebar starts at. */
export function usePins(root: WorkspaceId | undefined): MyPins {
	const host = useHost();
	const hold = useHeld(MyPreferences, { key: Pins.name }, CURRENT);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const current = held?.data.current;
	const [pending] = usePageSlot(Pending);
	const stored = useMemo(
		// Another version: the server part is off or older, and would refuse a write.
		() => (current?.version === Pins.version ? readPreferenceValue(Pins, current) : undefined),
		[current],
	);
	const latest = useRef(stored);
	useLayoutEffect(() => {
		latest.current = stored;
	}, [stored]);
	const pins = pending ?? stored ?? NONE;
	const holds = useHeldEach(
		Locate,
		useMemo(() => pins.map(({ workspace }) => ({ ...NOT_ASKED, workspace })), [pins]),
		LOCATED,
	);
	const change = useMemo<ChangePins>(() => {
		const slot = slotOf(host, Pending);
		return async (edit, context) => {
			const before = slot.read() ?? latest.current;
			if (held === undefined || before === undefined) throw invalid("args", "wow-sidebar: the pins aren't loaded");
			const next = edit(before);
			if (next === before) return;
			slot.set(next);
			try {
				await held.plain.set({ version: Pins.version, value: [...next] }, context);
			} finally {
				// A later change is the one shown now.
				if (slot.read() === next) slot.set(undefined);
			}
		};
	}, [host, held]);
	return useMemo(() => {
		const seen = pins.flatMap(({ workspace, icon }, at) => {
			const answer = holds[at];
			const located = answer?.kind === "ready" ? answer.held.data.located : undefined;
			if (located?.kind !== "ready") return [];
			const last = located.path.at(-1);
			const path = located.path.map((row) => row.workspace);
			if (last?.workspace !== workspace || !last.present || workspace === root) return [];
			if (root !== undefined && !path.includes(root)) return [];
			return [{ workspace, icon, path, name: last.name, kind: last.kind }];
		});
		const letters = lettersOf(seen.map(({ name }) => name));
		const waits = hold.kind === "loading" || holds.some(({ kind }) => kind === "loading");
		return {
			state: hold.kind !== "loading" && stored === undefined ? "off" : waits ? "loading" : "ready",
			shown: seen.map((pin, at) => ({ ...pin, letters: letters[at] ?? "" })),
			ids: new Set(pins.map(({ workspace }) => workspace)),
			change,
		};
	}, [pins, holds, hold.kind, stored, root, change]);
}
