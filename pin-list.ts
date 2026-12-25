// Changes of a person's pins, and which view the sidebar shows. Pure.

import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { Pin } from "./own.ts";

export type PinEdit = (pins: readonly Pin[]) => readonly Pin[];

export const added =
	(workspace: WorkspaceId, icon?: string): PinEdit =>
	(pins) =>
		pins.some((pin) => pin.workspace === workspace)
			? pins
			: [...pins, icon === undefined ? { workspace } : { workspace, icon }];

export const removed =
	(workspace: WorkspaceId): PinEdit =>
	(pins) =>
		pins.filter((pin) => pin.workspace !== workspace);

/** `undefined`: back to the first letter. */
export const withIcon =
	(workspace: WorkspaceId, icon: string | undefined): PinEdit =>
	(pins) =>
		pins.some((pin) => pin.workspace === workspace && pin.icon !== icon)
			? pins.map((pin) =>
					pin.workspace !== workspace ? pin : icon === undefined ? { workspace } : { workspace, icon },
				)
			: pins;

/** Moves a pin to place `to` among the `shown` ones. Pins the person can't see now keep their place between the others. */
export const moved =
	(workspace: WorkspaceId, to: number, shown: readonly WorkspaceId[]): PinEdit =>
	(pins) => {
		const pin = pins.find((each) => each.workspace === workspace);
		const from = shown.indexOf(workspace);
		const target = shown[to];
		if (pin === undefined || from === -1 || target === undefined || from === to) return pins;
		const others = pins.filter((each) => each !== pin);
		const at = others.findIndex((each) => each.workspace === target);
		return at === -1 ? pins : others.toSpliced(from < to ? at + 1 : at, 0, pin);
	};

/** What the sidebar shows: a pin, `UNREAD`, or `null` for the whole tree. */
export type View = WorkspaceId | null;

/**
 * The Unread view. In the shape of an id, which it can't be: older versions read it on the same device, find no such pin
 * and show the whole tree.
 */
export const UNREAD = "unread" as WorkspaceId;

/** A view the page went to by itself, because something outside the person's own choice was opened. */
export type Detour = { readonly view: View };

/**
 * Where the sidebar goes when the page opens something at `path` (the ids from the top down to it). It stays if that is
 * inside what it shows, and the whole tree has everything. The Unread view stays too: it is a list to go through. Else it goes to the person's `chosen` pin if it is in there,
 * to the nearest pin around it, or to the whole tree.
 */
export function detourTo(
	path: readonly WorkspaceId[],
	chosen: View,
	detour: Detour | undefined,
	pins: readonly WorkspaceId[],
	/** Whether it is in there. */
	has: (view: WorkspaceId) => boolean = (view) => path.includes(view),
): Detour | undefined {
	const view = detour === undefined ? chosen : detour.view;
	// The top itself (Pi Roam's own settings, a person's page) is in no project.
	if (path.length < 2 || view === null || view === UNREAD || has(view)) return detour;
	if (chosen !== null && has(chosen)) return undefined;
	return { view: path.findLast((workspace) => pins.includes(workspace)) ?? null };
}
