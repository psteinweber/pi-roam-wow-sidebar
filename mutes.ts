// What a person muted: sessions and places whose unread they don't want to see. Pure. `own.ts` says how it is stored.

import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { StoredMute } from "./own.ts";

/** `false`: heard, although something around it is muted. */
export type Mutes = ReadonlyMap<WorkspaceId, boolean>;

export const mutesOf = (stored: readonly StoredMute[]): Mutes =>
	new Map(stored.map(({ workspace, muted }) => [workspace, muted]));

/** Whether what is at `path` (the ids from the top down to it) is muted: the nearest word on it counts. */
export function isMuted(path: readonly WorkspaceId[], mutes: Mutes): boolean {
	const nearest = path.findLast((workspace) => mutes.has(workspace));
	return nearest !== undefined && mutes.get(nearest) === true;
}

/**
 * Mutes what is at `path`, or unmutes it. Nothing is stored that the places around it say already. Muting a place covers
 * all that is in it (`isIn`), also what was unmuted there before.
 */
export const withMute =
	(path: readonly WorkspaceId[], muted: boolean, isIn: (workspace: WorkspaceId, place: WorkspaceId) => boolean) =>
	(stored: readonly StoredMute[]): readonly StoredMute[] => {
		const workspace = path.at(-1);
		if (workspace === undefined) return stored;
		const others = stored.filter(
			(each) => each.workspace !== workspace && !(muted && !each.muted && isIn(each.workspace, workspace)),
		);
		return isMuted(path.slice(0, -1), mutesOf(others)) === muted ? others : [...others, { workspace, muted }];
	};
