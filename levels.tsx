// What the calm list knows of the places: each one's own level, as Pi Roam's rail reads it, and whether it is open.
//
// Pi Roam's own reads and folds are used (`RailModel.source`, `RailModel.state`), so rights, marks and order are the same
// here and in the tree. Below a folded main folder nothing is read.
//
// One thing differs: to Pi Roam a folder nobody has opened yet is folded, and it doesn't say which of the two. In the calm
// list a folder inside another is open until the person folds it here.

import { arr, str, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { plugin, slotOf, useHost, useMessages, usePageSlot } from "@earendil-works/pi-roam/v1/web";
import type { HeldLevel, LevelAnswer, RailModel, RailRow } from "@earendil-works/pi-roam/v1/web/coding";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { useEmpty } from "./inside.tsx";
import { KeepPinned } from "./keep.tsx";
import { foldKey, type Level, type PlaceRow, type Things } from "./list.ts";
import { messages } from "./messages.ts";
import { wowSidebarPlugin } from "./plugin.ts";

/** Outside of React's own state: many levels that come at once are one change. */
export class Levels {
	/** A place can be read for the whole list and for a pin at once: the last one counts. */
	readonly #levels = new Map<WorkspaceId, Map<symbol, Level>>();
	readonly #open = new Map<WorkspaceId, boolean>();
	/** All that lives in a place or a session, for the things a person put into a space. */
	readonly #things = new Map<WorkspaceId, readonly RailRow[]>();
	readonly #listeners = new Set<() => void>();
	#version = 0;
	#told = true;

	readonly version = () => this.#version;
	readonly read = (workspace: WorkspaceId): Level | undefined =>
		[...(this.#levels.get(workspace)?.values() ?? [])].at(-1);
	readonly isOpen = (workspace: WorkspaceId): boolean => this.#open.get(workspace) === true;

	readonly subscribe = (changed: () => void) => {
		this.#listeners.add(changed);
		return () => {
			this.#listeners.delete(changed);
		};
	};

	set(workspace: WorkspaceId, by: symbol, level: Level | undefined): void {
		const all = this.#levels.get(workspace) ?? new Map<symbol, Level>();
		if (level === undefined) all.delete(by);
		else all.set(by, level);
		if (all.size === 0) this.#levels.delete(workspace);
		else this.#levels.set(workspace, all);
		this.#tell();
	}

	readonly thingsIn = (workspace: WorkspaceId): readonly RailRow[] => this.#things.get(workspace) ?? NO_ROWS;

	setThings(workspace: WorkspaceId, rows: readonly RailRow[] | undefined): void {
		if (rows === undefined) this.#things.delete(workspace);
		else this.#things.set(workspace, rows);
		this.#tell();
	}

	setOpen(workspace: WorkspaceId, open: boolean): void {
		if (this.#open.get(workspace) === open) return;
		this.#open.set(workspace, open);
		this.#tell();
	}

	#tell(): void {
		if (!this.#told) return;
		this.#told = false;
		// Still before the page is painted.
		queueMicrotask(() => {
			this.#told = true;
			this.#version++;
			for (const changed of [...this.#listeners]) changed();
		});
	}
}

const NO_ROWS: readonly never[] = [];

type Props = {
	readonly levels: Levels;
	readonly model: RailModel;
	readonly workspace: WorkspaceId;
	readonly path: readonly WorkspaceId[];
};

/** Reads what a view shows. `onReady` comes once its first level is there. */
export const ReadView = memo(function ReadView({
	onReady,
	inside,
	...level
}: Props & {
	readonly onReady: (workspace: WorkspaceId) => void;
	/** Whether it starts at a pin: then all in it is below a main folder. */
	readonly inside: boolean;
}) {
	const { model, workspace, path } = level;
	const ready = model.source.useLevel(workspace, path).kind === "ready";
	useEffect(() => {
		if (ready) onReady(workspace);
	}, [ready, onReady, workspace]);
	return (
		<>
			<KeepPinned workspace={workspace} />
			<ReadLevel {...level} main={!inside} />
		</>
	);
});

/** `main`: whether the places in it are main folders. `alone`: what is below them isn't read. */
function ReadLevel({ main, alone = false, ...props }: Props & { readonly main: boolean; readonly alone?: boolean }) {
	const { model, workspace, path } = props;
	const answer = model.source.useLevel(workspace, path);
	const present = answer.kind === "ready" && answer.value.present;
	const places = answer.kind === "ready" && !alone ? model.level(answer.value).places : NO_ROWS;
	return (
		<>
			{present && model.thingsShown !== "none" ? (
				<WithContent {...props} answer={answer} />
			) : (
				<Put {...props} answer={answer} content={NO_ROWS} />
			)}
			{present && !alone && model.thingsShown === "all" ? (
				<ReadOpened levels={props.levels} model={model} rows={model.level(answer.value).sessions} />
			) : null}
			{places.map((row) =>
				row.kind !== "workspace" ? null : main ? (
					<ReadMain key={row.workspace} levels={props.levels} model={model} only={places.length === 1} row={row} />
				) : (
					<ReadPlace key={row.workspace} levels={props.levels} model={model} row={row} />
				),
			)}
		</>
	);
}

/** Reads one place, for the spaces. */
export const ReadAlone = memo(function ReadAlone(props: Props) {
	return <ReadLevel {...props} alone main={false} />;
});

/** Reads all things that live in a place or a session, whatever the switch in the sidebar's foot says. */
export const ReadThings = memo(function ReadThings(props: Props & { readonly session: boolean }) {
	const { levels, model, workspace, path, session } = props;
	const listed = model.source.useThings(workspace);
	const grouping = model.source.useGrouping();
	const things = (session ? model.sessionThings : model.things)(workspace, path, listed, grouping);
	useLayoutEffect(() => {
		if (things.kind === "ready")
			levels.setThings(workspace, [...things.content, ...things.here.flatMap(({ rows }) => rows)]);
	}, [levels, workspace, things]);
	useLayoutEffect(() => () => levels.setThings(workspace, undefined), [levels, workspace]);
	return null;
});

/** The lines that fold settings, and the sessions whose things show: those the person changed on this device. */
const Flipped = plugin(wowSidebarPlugin.name).pageSlot<readonly string[]>("flipped", {
	initial: [],
	stored: { version: 1, schema: arr(str()) },
});

export function useFlipped(): readonly [flipped: readonly string[], flip: (key: string) => void] {
	const [flipped] = usePageSlot(Flipped);
	return [flipped, useFlips().flip];
}

/** The same for a menu, which asks when it opens. */
export function useFlips() {
	const host = useHost();
	return useMemo(() => {
		const slot = slotOf(host, Flipped);
		const has = (key: string) => slot.read().includes(key);
		const flip = (key: string) =>
			slot.set(has(key) ? slot.read().filter((each) => each !== key) : [...slot.read(), key]);
		return { has, flip };
	}, [host]);
}

/** Of these sessions, reads the things of the ones the person asked for. */
function ReadOpened({ rows, ...props }: Pick<Props, "levels" | "model"> & { readonly rows: readonly RailRow[] }) {
	const [flipped] = usePageSlot(Flipped);
	if (flipped.length === 0) return null;
	return rows
		.filter(({ workspace }) => flipped.includes(foldKey("session", workspace)))
		.map(({ workspace, path }) => <ReadSession key={workspace} {...props} path={path} workspace={workspace} />);
}

function ReadSession({ levels, model, workspace, path }: Props) {
	const [by] = useState(() => Symbol());
	const things = model.sessionThings(workspace, path, model.source.useThings(workspace), model.source.useGrouping());
	useLayoutEffect(() => {
		if (things.kind === "loading") return;
		const content = things.kind === "ready" ? things.content : NO_ROWS;
		levels.set(workspace, by, { content, sessions: NO_ROWS, places: NO_ROWS, things });
	}, [levels, workspace, by, things]);
	useLayoutEffect(() => () => levels.set(workspace, by, undefined), [levels, workspace, by]);
	return null;
}

type Answered = Props & { readonly answer: LevelAnswer<HeldLevel> };

/** With the documents, boards and other things that have a view of their own, and with all things its settings. */
function WithContent(props: Answered) {
	const { model, workspace, path } = props;
	const things = model.things(workspace, path, model.source.useThings(workspace), model.source.useGrouping());
	return (
		<Put
			{...props}
			content={things.kind === "ready" ? things.content : NO_ROWS}
			things={model.thingsShown === "all" && things.kind !== "loading" ? things : undefined}
		/>
	);
}

function Put(props: Answered & { readonly content: readonly RailRow[]; readonly things?: Things | undefined }) {
	const { levels, model, workspace, answer, content, things } = props;
	const [by] = useState(() => Symbol());
	const away = useMessages(messages).t("unavailable");
	const level = useMemo((): Level => {
		const none = { content, sessions: NO_ROWS, places: NO_ROWS };
		if (answer.kind === "failed") return { ...none, failed: answer.error };
		if (answer.kind === "unavailable") return { ...none, failed: answer.why ?? away };
		if (answer.kind === "loading") return { ...none, loading: true };
		const { sessions, places } = model.level(answer.value);
		return {
			content,
			sessions: sessions as readonly PlaceRow[],
			places: places as readonly PlaceRow[],
			loading: answer.value.children === undefined,
			things,
		};
	}, [model, answer, content, things, away]);
	useLayoutEffect(() => levels.set(workspace, by, level), [levels, workspace, by, level]);
	useLayoutEffect(() => () => levels.set(workspace, by, undefined), [levels, workspace, by]);
	return null;
}

const FoldedHere = plugin(wowSidebarPlugin.name).pageSlot<readonly WorkspaceId[]>("folded", {
	initial: [],
	stored: { version: 1, schema: arr(WorkspaceId) },
});

/** Folds or opens a place, in the tree too. `inner`: it is inside a main folder. */
export function useFold(model: RailModel, inner: boolean): (workspace: WorkspaceId, open: boolean) => void {
	const host = useHost();
	const { toggle } = model;
	return useCallback(
		(workspace, open) => {
			if (inner) {
				const slot = slotOf(host, FoldedHere);
				const others = slot.read().filter((each) => each !== workspace);
				slot.set(open ? others : [...others, workspace]);
			}
			toggle(workspace, open);
		},
		[host, inner, toggle],
	);
}

type OfRow = { readonly levels: Levels; readonly model: RailModel; readonly row: PlaceRow };

const isThrough = (row: PlaceRow) => row.presence.kind === "inert";

function useOpen({ levels, model, row }: OfRow, inner: boolean): boolean {
	const opening = model.state.useOpening(row.workspace);
	const [folded] = usePageSlot(FoldedHere);
	// Where the person only passes through, Pi Roam always shows what is below.
	const open = opening !== "folded" || isThrough(row) || (inner && !folded.includes(row.workspace));
	useLayoutEffect(() => levels.setOpen(row.workspace, open), [levels, row.workspace, open]);
	return open;
}

/** `only`: there is no other main folder. Then it has no line to open it, and all in it shows. */
const ReadMain = memo(function ReadMain(props: OfRow & { readonly only: boolean }) {
	const { levels, model, row, only } = props;
	const open = useOpen(props, false);
	// Without a session in it, it can still have folders or documents.
	const empty = useEmpty(row.workspace);
	if (!open && !empty && !only) return null;
	return <ReadLevel levels={levels} main={false} model={model} path={row.path} workspace={row.workspace} />;
});

const ReadPlace = memo(function ReadPlace(props: OfRow) {
	const { levels, model, row } = props;
	useOpen(props, true);
	return <ReadLevel levels={levels} main={false} model={model} path={row.path} workspace={row.workspace} />;
});
