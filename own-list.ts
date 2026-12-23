// One of the person's own lists on the page (their pins, their looks): read live, and changed at once.

import { type Context, invalid, type JsonValue, type Preference } from "@earendil-works/pi-roam/v1";
import { MyPreferences, readPreferenceValue } from "@earendil-works/pi-roam/v1/preferences";
import { type PageSlot, type SlotValue, slotOf, useHeld, useHost, usePageSlot } from "@earendil-works/pi-roam/v1/web";
import { useLayoutEffect, useMemo, useRef } from "react";

export type Edit<T> = (list: readonly T[]) => readonly T[];
export type Change<T> = (edit: Edit<T>, context: Context) => Promise<void>;

export type OwnList<T> = {
	/** `off`: Pi Roam doesn't keep it now, for example because the plugin's server part isn't running or is older. */
	readonly state: "loading" | "ready" | "off";
	readonly list: readonly T[];
	readonly change: Change<T>;
};

const CURRENT = ["current"] as const;
const NONE: readonly never[] = [];

/** `pending`: the list as just changed, until the server has it. */
export function useOwnList<T extends JsonValue & SlotValue>(
	preference: Preference<T[]>,
	pending: PageSlot<readonly T[] | undefined>,
): OwnList<T> {
	const host = useHost();
	const hold = useHeld(MyPreferences, { key: preference.name }, CURRENT);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const current = held?.data.current;
	const [changed] = usePageSlot(pending);
	const stored = useMemo<readonly T[] | undefined>(
		// Another version: the server part is off or older, and would refuse a write.
		() => (current?.version === preference.version ? readPreferenceValue(preference, current) : undefined),
		[current, preference],
	);
	const latest = useRef(stored);
	useLayoutEffect(() => {
		latest.current = stored;
	}, [stored]);
	const change = useMemo<Change<T>>(() => {
		const slot = slotOf(host, pending);
		return async (edit, context) => {
			const before = slot.read() ?? latest.current;
			if (held === undefined || before === undefined)
				throw invalid("args", `wow-sidebar: ${preference.name} isn't loaded`);
			const next = edit(before);
			if (next === before) return;
			slot.set(next);
			try {
				await held.plain.set({ version: preference.version, value: [...next] }, context);
			} finally {
				// A later change is the one shown now.
				if (slot.read() === next) slot.set(undefined);
			}
		};
	}, [host, held, preference, pending]);
	const list = changed ?? stored ?? NONE;
	const state = hold.kind === "loading" ? "loading" : stored === undefined ? "off" : "ready";
	return useMemo(() => ({ state, list, change }), [state, list, change]);
}
