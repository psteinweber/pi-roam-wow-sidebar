// What is unread, muted and empty, for everything the sidebar shows: the dots of the tree and of the row, and the Unread
// view. One pair of lists for the whole tree, however many places it has, not one for each.

import { BACKGROUND_CONTEXT, type RolePlaceRow, reportError, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { useRolePlaces, useSelection } from "@earendil-works/pi-roam/v1/web";
import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { isMuted, type Mutes } from "./mutes.ts";
import { Unread } from "./own.ts";
import { wowSidebarPlugin } from "./plugin.ts";

type List = Extract<ReturnType<typeof useSelection<WorkspaceId>>, { readonly kind: "ready" }>;
/** An unread session as Pi Roam lists it. */
export type UnreadSession = List["rows"][number];

/** The names and ids from the top down to a place or a session. */
export type Path = readonly { readonly workspace: WorkspaceId; readonly name: string }[];

export type Known = {
	/** The unread sessions that aren't muted, the newest first; `undefined` while that isn't known. */
	readonly sessions: readonly UnreadSession[] | undefined;
	/** The places with one of them somewhere below. */
	readonly unread: ReadonlySet<WorkspaceId>;
	/** The places with a session somewhere below; `undefined` while that isn't known. */
	readonly filled: ReadonlySet<WorkspaceId> | undefined;
	/** The places with a session right in them; `undefined` while that isn't known. */
	readonly homes: ReadonlySet<WorkspaceId> | undefined;
	/** All sessions, places and what is on the way to them; `undefined` while that isn't known. */
	readonly rows: readonly RolePlaceRow[] | undefined;
	readonly paths: ReadonlyMap<WorkspaceId, Path>;
	/** `undefined` while that isn't known. */
	readonly mutes: Mutes | undefined;
};
const NOTHING: Known = {
	sessions: undefined,
	unread: new Set(),
	filled: undefined,
	homes: undefined,
	rows: undefined,
	paths: new Map(),
	mutes: undefined,
};

/** Outside of React's own state: a new message draws the few rows it changes, not the tree. */
export class Inside {
	#known: Known;
	readonly #listeners = new Set<() => void>();

	constructor(known: Known = NOTHING) {
		this.#known = known;
	}

	readonly read = () => this.#known;

	readonly subscribe = (changed: () => void) => {
		this.#listeners.add(changed);
		return () => {
			this.#listeners.delete(changed);
		};
	};

	set(known: Known): void {
		this.#known = known;
		for (const changed of this.#listeners) changed();
	}

	/** The ids down to `workspace`. A row in a flat list says only its parent: `row` is for what isn't known here. */
	pathOf(workspace: WorkspaceId, row: readonly WorkspaceId[]): readonly WorkspaceId[] {
		return this.#known.paths.get(workspace)?.map((each) => each.workspace) ?? row;
	}
}

/** Without one, nothing is muted. */
export const InsideOfTree = createContext(new Inside({ ...NOTHING, mutes: new Map() }));

/** What `pick` finds in what is known: it must answer the same object while that is the same. */
export function useInside<T>(pick: (known: Known) => T): T {
	const { subscribe, read } = useContext(InsideOfTree);
	return useSyncExternalStore(subscribe, () => pick(read()));
}

export const useUnreadIn = (workspace: WorkspaceId): boolean => useInside(({ unread }) => unread.has(workspace));
export const useEmpty = (workspace: WorkspaceId): boolean =>
	useInside(({ filled }) => filled?.has(workspace) === false);

/** Whether the person muted just this, not something around it. */
export const useMutedItself = (workspace: WorkspaceId): boolean =>
	useInside(({ mutes }) => mutes?.get(workspace) === true);

/** Whether an unread mark stays away: it is muted, or that isn't known yet. */
export function useQuiet(workspace: WorkspaceId, row: readonly WorkspaceId[]): boolean {
	const inside = useContext(InsideOfTree);
	return useInside(({ mutes }) => mutes === undefined || isMuted(inside.pathOf(workspace, row), mutes));
}

const EVERYTHING = {};
type Lists = ReadonlyMap<WorkspaceId, List["rows"] | undefined>;

/** Fills `inside` for everything below `root`. */
export function FillInside(props: { readonly root: WorkspaceId; readonly inside: Inside; readonly mutes: Mutes }) {
	const { root, inside, mutes } = props;
	const places = useRolePlaces(root, EVERYTHING);
	const rows = places.kind === "ready" ? places.rows : undefined;
	const paths = useMemo<Known["paths"]>(() => new Map(rows?.map(({ workspace, path }) => [workspace, path])), [rows]);
	const filled = useMemo(
		() =>
			rows === undefined
				? undefined
				: new Set(
						rows
							.filter(({ kind }) => kind === SessionWorkspace.name)
							.flatMap(({ path }) => path.slice(0, -1).map((each) => each.workspace)),
					),
		[rows],
	);
	const homes = useMemo(
		() =>
			rows &&
			new Set(
				rows
					.filter(({ kind }) => kind === SessionWorkspace.name)
					.flatMap(({ path }) => path.slice(-2, -1).map((each) => each.workspace)),
			),
		[rows],
	);
	// Someone who may see only some places can't list what is below the top: then below each of theirs.
	const tops = useMemo(() => {
		if (rows === undefined) return [];
		const own = rows.filter(({ kind }) => kind !== SessionWorkspace.name);
		const known = new Set(own.map(({ workspace }) => workspace));
		if (known.has(root)) return [root];
		return own
			.filter(({ path }) => !path.slice(0, -1).some((each) => known.has(each.workspace)))
			.map(({ workspace }) => workspace);
	}, [rows, root]);
	const [lists, setLists] = useState<Lists>(new Map());
	const sessions = useMemo(() => {
		if (rows === undefined || tops.some((top) => lists.get(top) === undefined)) return undefined;
		return tops
			.flatMap((top) => lists.get(top) ?? [])
			.filter(({ row }) => {
				const path = paths.get(row);
				return (
					path !== undefined &&
					!isMuted(
						path.map((each) => each.workspace),
						mutes,
					)
				);
			})
			.sort((a, b) => b.touchedAt - a.touchedAt);
	}, [rows, tops, lists, paths, mutes]);
	useEffect(() => {
		const above = (sessions ?? []).flatMap(({ row }) => (paths.get(row) ?? []).slice(0, -1));
		inside.set({
			sessions,
			unread: new Set(above.map(({ workspace }) => workspace)),
			filled,
			homes,
			rows,
			paths,
			mutes,
		});
	}, [inside, sessions, filled, homes, rows, paths, mutes]);
	return tops.map((top) => <UnreadBelow key={top} setLists={setLists} top={top} />);
}

/** So many are followed at most: what is further back is no news. */
const FOLLOWED_MAX = 1000;
const SCREEN = { screen: wowSidebarPlugin.id("tree") };

function UnreadBelow(props: {
	readonly top: WorkspaceId;
	readonly setLists: (change: (before: Lists) => Lists) => void;
}) {
	const { top, setLists } = props;
	const list = useSelection(Unread, { workspace: top, ...SCREEN });
	const rows = list.kind === "ready" ? list.rows : list.kind === "loading" ? undefined : NONE;
	useEffect(() => {
		setLists((before) => new Map(before).set(top, rows));
	}, [rows, top, setLists]);
	useEffect(
		() => () =>
			setLists((before) => {
				const next = new Map(before);
				next.delete(top);
				return next;
			}),
		[top, setLists],
	);
	const more = list.kind === "ready" && list.moreAfter && list.rows.length < FOLLOWED_MAX ? list.more : undefined;
	const count = rows?.length;
	// biome-ignore lint/correctness/useExhaustiveDependencies: once for each page that came.
	useEffect(() => {
		more?.(BACKGROUND_CONTEXT).catch((error: unknown) =>
			reportError("wow-sidebar: more unread sessions", error, BACKGROUND_CONTEXT),
		);
	}, [count, more !== undefined]);
	return null;
}
const NONE: List["rows"] = [];
