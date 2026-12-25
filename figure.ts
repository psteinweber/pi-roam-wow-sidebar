// Which figure stands for a session, and whose colour it has. Pure. Nothing is stored: it comes from the session's id.

import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { Looks } from "./looks.ts";
import { SHAPES } from "./shapes.ts";

export const TILTS = [-14, -7, 0, 7, 14] as const;
/** Where the eyes look. */
export const GAZES = [
	[-2.4, 0],
	[2.4, 0],
	[0, -1.9],
	[1.9, -1.7],
	[-1.9, -1.7],
] as const;
export const TONES = 3;

export type Figure = { readonly shape: number; readonly tone: number; readonly tilt: number; readonly gaze: number };

/** Never change it: every session would look different. */
export function figureOf(id: string): Figure {
	let hash = 2166136261;
	for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 16777619);
	hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
	hash = Math.imul(hash ^ (hash >>> 13), 3266489909);
	hash = (hash ^ (hash >>> 16)) >>> 0;
	return {
		shape: hash % SHAPES.length,
		tone: (hash >>> 4) % TONES,
		tilt: (hash >>> 8) % TILTS.length,
		gaze: (hash >>> 12) % GAZES.length,
	};
}

/** The look of the nearest place on `path` that has one. */
export function categoryOf(path: readonly WorkspaceId[], looks: Looks): WorkspaceId | undefined {
	return path.findLast((workspace) => looks.has(workspace));
}
