// A person's spaces: lists of their own, in their order. Pure. `own.ts` says how they are stored.
//
// What is in one: what the person put there by hand, and what the folders bring that they put there: every session in
// them, and what stands in them such as documents. Nothing is moved, and nobody gets access to anything.

import type { ThingId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { ITEMS_MAX, OUT_MAX, SPACES_MAX, type StoredSpace } from "./own.ts";
import type { View } from "./pin-list.ts";

export type Space = StoredSpace;
/** A session, or a thing in a place or a session. */
export type At = { readonly workspace: WorkspaceId; readonly thing?: ThingId | undefined };
export type Entry = At & { readonly own?: boolean | undefined };
/** The ids from the top down to something. */
type Ids = readonly WorkspaceId[];
export type SpacesEdit = (spaces: readonly Space[]) => readonly Space[];

/** In the shape of an id, which it can't be: older versions find no such pin and show the whole tree. */
const PREFIX = "space-";
export const viewOf = ({ id }: Space): WorkspaceId => id as WorkspaceId;
export const isSpace = (view: View | undefined): view is WorkspaceId => view?.startsWith(PREFIX) === true;
export const spaceOf = (spaces: readonly Space[], view: View | undefined): Space | undefined =>
	spaces.find(({ id }) => id === view);

export const keyOf = ({ workspace, thing }: At): string => (thing === undefined ? workspace : `${workspace} ${thing}`);
const same = (a: At, b: At) => a.workspace === b.workspace && a.thing === b.thing;
const brings = ({ folders }: Space, path: Ids) => folders.some((folder) => path.includes(folder));

/** Whether something at `path` is in there. A thing's path ends with where it is. */
export function isIn(space: Space, at: At, path: Ids): boolean {
	if (space.items.some((item) => item.own === true && same(item, at))) return true;
	return brings(space, path) && !space.out.some((each) => same(each, at));
}

/** Whether the sidebar stays in the space when the page opens what is at `path`. */
export function staysIn(space: Space, path: Ids): boolean {
	const workspace = path.at(-1);
	if (workspace === undefined) return false;
	return (
		space.items.some((item) => item.own === true && item.workspace === workspace) || isIn(space, { workspace }, path)
	);
}

type Found = At & { readonly path: Ids };

/**
 * What a space shows, in its order. `sessions` are all that the person can see, `things` those that stand in the space's
 * folders, `pathOf` the way to a place or a session, `undefined` for one they can't see.
 */
export function entriesOf(
	space: Space,
	sessions: readonly Found[],
	things: readonly Found[],
	pathOf: (workspace: WorkspaceId) => Ids | undefined,
): readonly Entry[] {
	const brought = new Map(
		[...sessions, ...things]
			.filter((each) => brings(space, each.path) && !space.out.some((out) => same(out, each)))
			.map((each) => [keyOf(each), each]),
	);
	const placed = space.items.filter((item) =>
		item.own === true ? pathOf(item.workspace) !== undefined : brought.has(keyOf(item)),
	);
	const known = new Set(space.items.map(keyOf));
	// Ids grow with time: what was made last is last.
	const later = [...brought.values()]
		.filter((each) => !known.has(keyOf(each)))
		.sort((a, b) => (idOf(a) < idOf(b) ? -1 : 1));
	return [...placed, ...later].map(({ workspace, thing, ...rest }) => ({
		workspace,
		...(thing === undefined ? {} : { thing }),
		...("own" in rest && rest.own === true ? { own: true } : {}),
	}));
}
const idOf = ({ workspace, thing }: At): string => thing ?? workspace;

/** Not more than can be stored: what a folder brings is there without it, only at the end. */
function bounded(items: readonly Entry[]): Space["items"] {
	let over = items.length - ITEMS_MAX;
	if (over <= 0) return [...items];
	const fewer = items.filter(({ own }) => own === true || over-- <= 0);
	return fewer.slice(0, ITEMS_MAX);
}

const onSpace =
	(id: string, change: (space: Space) => Space): SpacesEdit =>
	(spaces) =>
		spaces.map((space) => (space.id === id ? change(space) : space));

export const withSpace =
	(id: string, name: string): SpacesEdit =>
	(spaces) =>
		spaces.length >= SPACES_MAX || spaces.some((space) => space.id === id)
			? spaces
			: [...spaces, { id, name, folders: [], items: [], out: [] }];

export const newSpaceId = (): string => `${PREFIX}${crypto.randomUUID()}`;

export const withoutSpace =
	(id: string): SpacesEdit =>
	(spaces) =>
		spaces.filter((space) => space.id !== id);

export const renamed = (id: string, name: string): SpacesEdit => onSpace(id, (space) => ({ ...space, name }));

export const withSpaceIcon = (id: string, icon: string | undefined, outline: string | undefined): SpacesEdit =>
	onSpace(id, ({ icon: _icon, outline: _outline, ...space }) => ({
		...space,
		...(icon === undefined ? {} : { icon }),
		...(outline === undefined ? {} : { outline }),
	}));

export const movedSpace =
	(from: number, to: number): SpacesEdit =>
	(spaces) => {
		const space = spaces[from];
		return space === undefined || spaces[to] === undefined
			? spaces
			: spaces.toSpliced(from, 1).toSpliced(to, 0, space);
	};

/** Puts something in there by hand, at the end. Where it is already, it stays at its place. */
export const withItem = (id: string, { workspace, thing }: At): SpacesEdit =>
	onSpace(id, (space) => {
		const at: At = thing === undefined ? { workspace } : { workspace, thing };
		const item = { ...at, own: true };
		return {
			...space,
			out: space.out.filter((each) => !same(each, at)),
			items: bounded(
				space.items.some((each) => same(each, at))
					? space.items.map((each) => (same(each, at) ? { ...each, own: true } : each))
					: [...space.items, item],
			),
		};
	});

/** Puts a folder in there with the `sessions` it has now, in this order. */
export const withFolder = (id: string, folder: WorkspaceId, sessions: Ids): SpacesEdit =>
	onSpace(id, (space) =>
		space.folders.includes(folder)
			? space
			: {
					...space,
					folders: [...space.folders, folder],
					out: space.out.filter(({ workspace }) => !sessions.includes(workspace)),
					items: bounded([
						...space.items,
						...sessions
							.filter((workspace) => !space.items.some((each) => same(each, { workspace })))
							.map((workspace) => ({ workspace })),
					]),
				},
	);

/** Takes a folder out with what it brought. What the person put there by hand stays. */
export const withoutFolder = (id: string, folder: WorkspaceId): SpacesEdit =>
	onSpace(id, (space) => {
		const folders = space.folders.filter((each) => each !== folder);
		// Without a folder left, nothing is brought any more: what was only brought needs no place.
		return folders.length > 0
			? { ...space, folders }
			: { ...space, folders, out: [], items: space.items.filter(({ own }) => own === true) };
	});

/** Takes something out. `path` leads to it. */
export const withoutItem = (id: string, { workspace, thing }: At, path: Ids): SpacesEdit =>
	onSpace(id, (space) => {
		const at: At = thing === undefined ? { workspace } : { workspace, thing };
		const others = space.out.filter((each) => !same(each, at));
		return {
			...space,
			items: space.items.filter((each) => !same(each, at)),
			out: brings(space, path) ? [...others, at].slice(-OUT_MAX) : others,
		};
	});

/** Moves `key` to place `to` among the `shown`. What the person can't see now keeps its place between the others. */
export const movedItem = (id: string, key: string, to: number, shown: readonly Entry[]): SpacesEdit =>
	onSpace(id, (space) => {
		const from = shown.findIndex((each) => keyOf(each) === key);
		const target = shown[to];
		const moving = shown[from];
		if (moving === undefined || target === undefined || from === to) return space;
		const known = new Set(space.items.map(keyOf));
		const all = [...space.items, ...shown.filter((each) => !known.has(keyOf(each)))];
		const own = all.find((each) => same(each, moving)) ?? moving;
		const others = all.filter((each) => !same(each, moving));
		const at = others.findIndex((each) => same(each, target));
		return { ...space, items: bounded(others.toSpliced(from < to ? at + 1 : at, 0, own)) };
	});
