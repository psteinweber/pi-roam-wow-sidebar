// The look a person gave a place: its icon and colour. Pure. `own.ts` says how it is stored.

import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { faceOf, isLibrarySymbol } from "./icons.ts";
import type { Pin, StoredLook } from "./own.ts";

export type Look = Pick<StoredLook, "icon" | "outline" | "color">;

/** The colours to choose from. The style sheet has them for light and dark; their names are stored: never change one. */
export const COLORS = [
	"red",
	"coral",
	"orange",
	"amber",
	"yellow",
	"lime",
	"green",
	"mint",
	"teal",
	"cyan",
	"blue",
	"navy",
	"indigo",
	"purple",
	"magenta",
	"pink",
	"wine",
	"brown",
	"slate",
] as const;
export type Color = (typeof COLORS)[number];

/** `undefined` for none, and for one of a later version. */
export const colorOf = (look: Look | undefined): Color | undefined => COLORS.find((color) => color === look?.color);

export type Looks = ReadonlyMap<WorkspaceId, Look>;

/**
 * Every place's look. A pin's own icon wins: it is the same one, or a version that doesn't know looks set it later.
 */
export function looksOf(stored: readonly StoredLook[], pins: readonly Pin[]): Looks {
	const looks = new Map<WorkspaceId, Look>();
	for (const { workspace, icon, outline, color } of stored) looks.set(workspace, { icon, outline, color });
	for (const { workspace, icon } of pins) {
		const look = looks.get(workspace);
		if (icon !== undefined && icon !== look?.icon) looks.set(workspace, { icon, color: look?.color });
	}
	return looks;
}

/** Whether there is an icon that this version can draw. */
export const hasIcon = (look: Look | undefined): boolean => faceOf(look?.icon, look?.outline).kind !== "letters";

/** The places with an icon of their own. */
export const placesWithIcon = (looks: Looks): readonly WorkspaceId[] =>
	[...looks].filter(([, look]) => hasIcon(look)).map(([workspace]) => workspace);

/** What a pin holds of a look: all that versions without looks can show. */
export const iconInPin = ({ icon }: Look): string | undefined => (isLibrarySymbol(icon) ? undefined : icon);

export type LooksEdit = (looks: readonly StoredLook[]) => readonly StoredLook[];

/** Gives a place `look`, whole. What a later version stored beside it stays. */
export const withLook =
	(workspace: WorkspaceId, { icon, outline, color }: Look): LooksEdit =>
	(looks) => {
		const before = looks.find((each) => each.workspace === workspace);
		const { icon: _icon, outline: _outline, color: _color, ...rest } = before ?? { workspace };
		const next: StoredLook = {
			...rest,
			...(icon === undefined ? {} : { icon }),
			...(outline === undefined ? {} : { outline }),
			...(color === undefined ? {} : { color }),
		};
		const others = looks.filter((each) => each !== before);
		return Object.keys(next).length > 1 ? [...others, next] : before === undefined ? looks : others;
	};
