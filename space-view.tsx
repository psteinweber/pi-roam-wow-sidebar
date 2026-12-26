// A space: a title line and a flat list in the person's order. The rows are Pi Roam's own, as in the calm list.

import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	AddIcon,
	ConfirmSheet,
	DeleteIcon,
	EditIcon,
	Menu,
	MoreHorizIcon,
	useAction,
	useMessages,
	usePageSlot,
} from "@earendil-works/pi-roam/v1/web";
import type { CodingRailSection, RailModel, RailRow } from "@earendil-works/pi-roam/v1/web/coding";
import {
	createContext,
	type DragEvent,
	type KeyboardEvent,
	useContext,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import styles from "./calm.module.css";
import { LevelsOfList, Lines } from "./calm-list.tsx";
import { useInside } from "./inside.tsx";
import type { Line } from "./list.ts";
import { messages } from "./messages.ts";
import { NAME_MAX } from "./own.ts";
import type { MyPins } from "./pins.ts";
import { wowSidebarPlugin } from "./plugin.ts";
import { type Entry, entriesOf, keyOf, movedItem, renamed, type Space, withoutSpace } from "./spaces.ts";
import { Asked, Deleting, Picking, Renaming } from "./view.ts";

export const SpaceOfView = createContext<Space | undefined>(undefined);
export const ChangeSpaces = createContext<MyPins["changeSpaces"]>(undefined);

const LIST: CodingRailSection = {
	slot: "body",
	part: wowSidebarPlugin.id("space"),
	order: 0,
	component: SpaceView,
};

/** `model` with the space in place of the tree. */
export function modelOfSpace(model: RailModel): RailModel {
	return { ...model, sections: [...model.sections.filter(({ slot }) => slot === "header"), LIST] };
}

const never = () => () => {};
const NOTHING: readonly never[] = [];

/** What a space shows, with the row of each. */
function useSpaceRows(space: Space): {
	/** Whether it has nothing the person can see now. */
	readonly empty: boolean;
	readonly found: readonly { readonly entry: Entry; readonly row: RailRow }[];
} {
	const levels = useContext(LevelsOfList);
	const version = useSyncExternalStore(levels?.subscribe ?? never, () => levels?.version() ?? 0);
	const rows = useInside((known) => known.rows);
	const paths = useInside((known) => known.paths);
	// biome-ignore lint/correctness/useExhaustiveDependencies: `version` says that `levels` has something new.
	return useMemo(() => {
		if (levels === undefined || rows === undefined) return { empty: false, found: NOTHING };
		const pathOf = (workspace: WorkspaceId) => paths.get(workspace)?.map((each) => each.workspace);
		const all = rows.map(({ workspace, kind, path }) => ({
			workspace,
			kind,
			path: path.map((each) => each.workspace),
		}));
		const sessions = all.filter(({ kind }) => kind === SessionWorkspace.name);
		const things = all
			.filter(({ kind }) => kind !== SessionWorkspace.name)
			.flatMap(({ workspace, path }) =>
				(levels.read(workspace)?.content ?? []).flatMap((row) =>
					row.kind === "thing" ? [{ workspace, thing: row.thing, path }] : [],
				),
			);
		const entries = entriesOf(space, sessions, things, pathOf);
		const found = entries.flatMap((entry) => {
			const { workspace, thing } = entry;
			const parent = pathOf(workspace)?.at(-2);
			const row =
				thing !== undefined
					? ([...levels.thingsIn(workspace), ...(levels.read(workspace)?.content ?? [])].find(
							(each) => each.kind === "thing" && each.thing === thing,
						) ?? undefined)
					: parent === undefined
						? undefined
						: levels.read(parent)?.sessions.find((each) => each.workspace === workspace);
			return row === undefined ? [] : [{ entry, row }];
		});
		return { empty: entries.length === 0, found };
	}, [levels, version, space, rows, paths]);
}

function SpaceView({ model }: { readonly model: RailModel }) {
	const space = useContext(SpaceOfView);
	if (space === undefined) return null;
	return (
		<div data-wow-sidebar-space={space.id}>
			<Title space={space} />
			<SpaceList model={model} space={space} />
		</div>
	);
}

const nothing = () => {};

function SpaceList({ model, space }: { readonly model: RailModel; readonly space: Space }) {
	const { t } = useMessages(messages);
	const { empty, found } = useSpaceRows(space);
	const known = useInside(({ rows }) => rows !== undefined);
	const paths = useInside((all) => all.paths);
	const [, ask] = usePageSlot(Asked);
	const lines = useMemo((): readonly Line[] => {
		const names = new Map<string, number>();
		for (const { row } of found) names.set(row.name, (names.get(row.name) ?? 0) + 1);
		return found.map(({ entry, row }) => {
			const path = paths.get(row.workspace);
			return {
				kind: "row",
				key: keyOf(entry),
				row,
				// A thing is in its place, a session in the one above it. In no folder: nothing to say.
				where: path === undefined ? undefined : row.kind === "thing" ? nameAt(path, -1) : nameAt(path, -2),
				twin: (names.get(row.name) ?? 0) > 1,
			};
		});
	}, [found, paths]);
	const order = useOrder(space, found);
	if (!known) return null;
	if (space.folders.length === 0 && space.items.length === 0)
		return (
			<button className={styles.first} onClick={() => ask({ kind: "add", space: space.id })} type="button">
				<AddIcon />
				{t("firstIn")}
			</button>
		);
	if (empty) return <output className={styles.note}>{t("emptySpace")}</output>;
	return (
		<div {...order.handlers} className={styles.calm}>
			<Lines flip={nothing} label={space.name} lines={lines} model={model} root={model.root} showEmpties={nothing} />
			<span aria-live="polite" className={styles.said}>
				{order.said}
			</span>
		</div>
	);
}

const nameAt = (path: readonly { readonly name: string }[], at: number): string | undefined =>
	path.length + at > 0 ? path.at(at)?.name : undefined;

/** Marks a drag of a row of this list, so that no other drag moves anything. */
const DRAGGED = "application/x-wow-sidebar-space";

/**
 * Moving a row: by dragging it along the list, or with Shift and an arrow key. Dragged into a message it goes on being a
 * mention, as everywhere in Pi Roam. A finger scrolls; it has the menu.
 */
function useOrder(space: Space, found: readonly { readonly entry: Entry; readonly row: RailRow }[]) {
	const { t } = useMessages(messages);
	const action = useAction();
	const change = useContext(ChangeSpaces);
	const [said, say] = useState("");
	const dragged = useRef<{ readonly key: string; line: HTMLElement | undefined }>(undefined);
	const shown = found.map(({ entry }) => entry);
	const move = (key: string, to: number) => {
		const from = shown.findIndex((each) => keyOf(each) === key);
		if (from === -1 || to < 0 || to >= shown.length || to === from) return;
		say(t("movedTo", found[from]?.row.name ?? "", to + 1, shown.length));
		void action.overlap(async (context) => change?.(movedItem(space.id, key, to, shown), context));
	};
	const lineOf = (event: { readonly target: EventTarget }) =>
		event.target instanceof Element
			? (event.target.closest<HTMLElement>("[data-wow-sidebar-key]") ?? undefined)
			: undefined;
	/** Where the row would go, and which line shows it. */
	const placeOf = (event: DragEvent) => {
		const line = lineOf(event);
		const key = line?.dataset.wowSidebarKey;
		if (dragged.current === undefined || line === undefined || key === undefined) return undefined;
		const { top, height } = line.getBoundingClientRect();
		const after = event.clientY > top + height / 2;
		const from = shown.findIndex((each) => keyOf(each) === dragged.current?.key);
		const over = shown.findIndex((each) => keyOf(each) === key);
		if (over === -1) return undefined;
		const before = over + (after ? 1 : 0);
		return { line, after, to: before > from ? before - 1 : before };
	};
	const mark = (line: HTMLElement | undefined, after = false) => {
		const now = dragged.current;
		if (now?.line !== undefined && now.line !== line) delete now.line.dataset.wowSidebarDrop;
		if (line !== undefined) line.dataset.wowSidebarDrop = after ? "after" : "before";
		if (now !== undefined) now.line = line;
	};
	const end = () => {
		mark(undefined);
		dragged.current = undefined;
	};
	return {
		said,
		handlers: {
			onDragStart: (event: DragEvent) => {
				const key = lineOf(event)?.dataset.wowSidebarKey;
				if (key === undefined || change === undefined) return;
				event.dataTransfer.setData(DRAGGED, key);
				event.dataTransfer.effectAllowed = "copyMove";
				dragged.current = { key, line: undefined };
			},
			onDragOver: (event: DragEvent) => {
				const place = placeOf(event);
				if (place === undefined) return;
				event.preventDefault();
				event.dataTransfer.dropEffect = "move";
				mark(place.line, place.after);
			},
			onDragLeave: (event: DragEvent<HTMLElement>) => {
				if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)))
					mark(undefined);
			},
			onDrop: (event: DragEvent) => {
				const place = placeOf(event);
				const key = dragged.current?.key;
				if (place === undefined || key === undefined) return;
				event.preventDefault();
				end();
				move(key, place.to);
			},
			onDragEnd: end,
			onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
				const by = { ArrowUp: -1, ArrowDown: 1 }[event.key];
				const key = lineOf(event)?.dataset.wowSidebarKey;
				if (!event.shiftKey || by === undefined || key === undefined || event.target instanceof HTMLInputElement)
					return;
				event.preventDefault();
				move(key, shown.findIndex((each) => keyOf(each) === key) + by);
			},
		},
	};
}

function Title({ space }: { readonly space: Space }) {
	const { t } = useMessages(messages);
	const [, ask] = usePageSlot(Asked);
	const [, pick] = usePageSlot(Picking);
	const [renaming, rename] = usePageSlot(Renaming);
	const [, askDelete] = usePageSlot(Deleting);
	const change = useContext(ChangeSpaces);
	return (
		<div className={styles.spaceTitle} data-wow-sidebar-space-title="">
			{renaming === space.id ? (
				<NameField space={space} />
			) : (
				<h2 onDoubleClick={change === undefined ? undefined : () => rename(space.id)}>{space.name}</h2>
			)}
			{change === undefined ? null : (
				<Menu.Root>
					<Menu.Trigger
						render={<button aria-label={t("menuOf", space.name)} className={styles.more} type="button" />}
					>
						<MoreHorizIcon />
					</Menu.Trigger>
					<Menu.Portal>
						<Menu.Positioner align="end" sideOffset={4}>
							<Menu.Popup>
								<Menu.Item
									closeOnClick
									icon={<AddIcon />}
									onClick={() => ask({ kind: "add", space: space.id })}
								>
									{t("addTo")}
								</Menu.Item>
								<Menu.Item closeOnClick icon={<EditIcon />} onClick={() => rename(space.id)}>
									{t("rename")}
								</Menu.Item>
								<Menu.Item
									closeOnClick
									icon={<EditIcon />}
									onClick={() => pick({ workspace: space.id as WorkspaceId, name: space.name, from: "row" })}
								>
									{t("changeIcon")}
								</Menu.Item>
								<Menu.Separator />
								<Menu.Item closeOnClick icon={<DeleteIcon />} onClick={() => askDelete(space.id)}>
									{t("deleteSpace")}
								</Menu.Item>
							</Menu.Popup>
						</Menu.Positioner>
					</Menu.Portal>
				</Menu.Root>
			)}
		</div>
	);
}

function NameField({ space }: { readonly space: Space }) {
	const { t } = useMessages(messages);
	const action = useAction();
	const change = useContext(ChangeSpaces);
	const [, rename] = usePageSlot(Renaming);
	const [name, setName] = useState(space.name);
	const field = useRef<HTMLInputElement>(null);
	const done = useRef(false);
	const opened = useRef(performance.now());
	useLayoutEffect(() => {
		// After the menu has given the focus back.
		const timer = setTimeout(() => field.current?.select(), 0);
		field.current?.focus();
		return () => clearTimeout(timer);
	}, []);
	const save = () => {
		if (done.current) return;
		done.current = true;
		rename(undefined);
		const next = name.trim();
		if (next !== "" && next !== space.name)
			void action.overlap(async (context) => change?.(renamed(space.id, next), context));
	};
	return (
		<input
			aria-label={t("spaceName")}
			maxLength={NAME_MAX}
			onBlur={() => {
				// The menu that asked for it gives the focus back to its button as it closes.
				if (performance.now() - opened.current < 400) requestAnimationFrame(() => field.current?.focus());
				else save();
			}}
			onChange={({ target }) => setName(target.value)}
			onKeyDown={(event) => {
				if (event.nativeEvent.isComposing) return;
				if (event.key === "Enter") save();
				else if (event.key === "Escape") {
					done.current = true;
					rename(undefined);
				} else return;
				event.preventDefault();
				event.stopPropagation();
			}}
			ref={field}
			value={name}
		/>
	);
}

/** Asks once before a space goes. */
export function DeleteSpace({
	spaces,
	change,
}: {
	readonly spaces: readonly Space[];
	readonly change: MyPins["changeSpaces"];
}) {
	const { t } = useMessages(messages);
	const [asked, ask] = usePageSlot(Deleting);
	const space = spaces.find(({ id }) => id === asked);
	if (space === undefined || change === undefined) return null;
	return (
		<ConfirmSheet
			act={t("deleteSpace")}
			data={{ "data-wow-sidebar-delete-space": space.id }}
			onClose={() => ask(undefined)}
			onConfirm={(context) => change(withoutSpace(space.id), context)}
			text={t("deleteText")}
			title={t("deleteTitle", space.name)}
		/>
	);
}
