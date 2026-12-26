// What the sidebar asks in a list of its own: which project to pin, what to put into a space, into which space, and in
// which folder a new session of a space goes. A question is a page slot: Pi Roam's menus ask from outside of React.

import { BACKGROUND_CONTEXT, PI_WORKSPACE, reportError, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	AddIcon,
	AddThing,
	ErrorLine,
	FolderIcon,
	ForumIcon,
	useAction,
	useKindIcon,
	useLinks,
	useMe,
	useMessages,
	usePageSlot,
	useRolePlaces,
	useSelection,
} from "@earendil-works/pi-roam/v1/web";
import type { RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { Ask, type Choice, Choices } from "./choices.tsx";
import { useInside } from "./inside.tsx";
import { type Levels, ReadThings } from "./levels.tsx";
import { messages } from "./messages.ts";
import { SPACES_MAX, VIEWED, Viewed } from "./own.ts";
import { Face } from "./pin-face.tsx";
import { wowSidebarPlugin } from "./plugin.ts";
import {
	type At,
	isIn,
	keyOf,
	newSpaceId,
	type Space,
	type SpacesEdit,
	spaceOf,
	withFolder,
	withItem,
	withoutFolder,
	withoutItem,
	withSpace,
} from "./spaces.ts";
import { Asked, type Question, Renaming, START, type Switcher, useComing } from "./view.ts";

type Props = {
	readonly switcher: Switcher;
	readonly levels: Levels;
	readonly model: RailModel;
};

export function Questions(props: Props) {
	const { t } = useMessages(messages);
	const [asked, ask] = usePageSlot(Asked);
	const { spaces } = props.switcher;
	if (asked === undefined) return null;
	const close = () => ask(undefined);
	// Pi Roam's own sheet, at the form its "New…" leads to. Who may not make one there gets the list of what they may.
	if (asked.kind === "project")
		return (
			<AddThing
				key={asked.workspace}
				onAdded={close}
				onClose={close}
				opens
				start={{ kind: Project.name }}
				workspace={asked.workspace}
			/>
		);
	const space = asked.kind === "add" || asked.kind === "new" ? spaceOf(spaces, asked.space as WorkspaceId) : undefined;
	const title =
		asked.kind === "pin"
			? t("add")
			: asked.kind === "space"
				? t("addToSpace")
				: asked.kind === "new"
					? t("newWhere")
					: t("addTo");
	return (
		<Ask anchor={() => anchorOf(asked)} key={JSON.stringify(asked)} onClose={close} title={title}>
			{asked.kind === "pin" ? (
				<PinChoices {...props} close={close} />
			) : asked.kind === "space" ? (
				<SpaceChoices {...props} asked={asked} close={close} />
			) : space === undefined ? null : asked.kind === "new" ? (
				<NewChoices {...props} close={close} space={space} />
			) : (
				<AddChoices {...props} space={space} />
			)}
		</Ask>
	);
}

/** What was pressed for it, else what it is about. */
function anchorOf(asked: Exclude<Question, { readonly kind: "project" }>): HTMLElement | null {
	const seen = "[data-wow-sidebar-seen]";
	const plus = "[data-wow-sidebar-plus]";
	const wanted =
		asked.kind === "pin"
			? []
			: asked.kind === "new"
				? [`${seen} [data-coding-new]`]
				: asked.kind === "add"
					? [`${seen} [data-wow-sidebar-space="${asked.space}"] h2`, `[data-wow-sidebar-pin="${asked.space}"]`]
					: asked.thing === undefined
						? [`${seen} [data-coding-row="${asked.workspace}"]`]
						: [`${seen} [data-coding-thing="${asked.thing}"]`];
	for (const selector of [...wanted, plus]) {
		const found = [...document.querySelectorAll<HTMLElement>(selector)].find((each) => each.checkVisibility());
		if (found !== undefined) return found;
	}
	return null;
}

const namesOf = (path: readonly { readonly name: string }[]) => path.map(({ name }) => name).join(" › ");

/** The folders the person can see, by their place. */
function useFolders():
	| readonly { readonly workspace: WorkspaceId; readonly name: string; readonly above: string }[]
	| undefined {
	const places = useRolePlaces(PI_WORKSPACE, { containers: true });
	const rows = places.kind === "ready" ? places.rows : undefined;
	return useMemo(
		() =>
			rows
				?.filter(({ path }) => path.length > 1)
				.map(({ workspace, name, path }) => ({ workspace, name, above: namesOf(path.slice(1, -1)) }))
				.sort((a, b) => `${a.above} ${a.name}`.localeCompare(`${b.above} ${b.name}`)),
		[rows],
	);
}

type Closing = { readonly close: () => void };

function PinChoices({ switcher, close }: Props & Closing) {
	const { t } = useMessages(messages);
	const action = useAction();
	const folders = useFolders();
	const all = folders
		?.filter(({ workspace }) => !switcher.ids.has(workspace))
		.map(({ workspace, name, above }): Choice => ({ key: workspace, name, above, Icon: FolderIcon }));
	return (
		<Choices
			all={all}
			nothing={t(folders?.length === 0 ? "none" : "allPinned")}
			onPick={(key) => {
				close();
				void action.overlap((context) => {
					const saved = switcher.pin(key as WorkspaceId, context);
					switcher.choose(key as WorkspaceId);
					return saved;
				});
			}}
			search={t("search")}
		/>
	);
}

/** Changes the spaces, and says when that fails. */
function useChange({ changeSpaces }: Switcher) {
	const action = useAction();
	return {
		change: (edit: SpacesEdit) => void action.overlap(async (context) => changeSpaces?.(edit, context)),
		error: <ErrorLine text={action.error} />,
	};
}

/** Makes a space, with `then` in it, goes there, and makes its name a field. */
export function useNewSpace(switcher: Switcher): (then?: (id: string) => SpacesEdit) => void {
	const { t } = useMessages(messages);
	const { change } = useChange(switcher);
	const [, rename] = usePageSlot(Renaming);
	return (then) => {
		const id = newSpaceId();
		change((spaces) => {
			const made = withSpace(id, t("newSpace"))(spaces);
			return then?.(id)(made) ?? made;
		});
		switcher.choose(id as WorkspaceId);
		rename(id);
	};
}

function useAdding(levels: Levels) {
	const paths = useInside((known) => known.paths);
	const rows = useInside((known) => known.rows);
	const idsOf = (workspace: WorkspaceId) => paths.get(workspace)?.map((each) => each.workspace) ?? [workspace];
	/** The sessions of a folder as the list has them: by place, then as Pi Roam orders them. */
	const sessionsIn = (folder: WorkspaceId): readonly WorkspaceId[] => {
		const found = (rows ?? []).filter(
			({ workspace, kind }) => kind === SessionWorkspace.name && idsOf(workspace).includes(folder),
		);
		const rank = (workspace: WorkspaceId) => {
			const parent = idsOf(workspace).at(-2);
			const at =
				parent === undefined
					? -1
					: (levels.read(parent)?.sessions ?? []).findIndex((each) => each.workspace === workspace);
			return at === -1 ? Number.MAX_SAFE_INTEGER : at;
		};
		return found
			.map(({ workspace, path }) => ({ workspace, place: namesOf(path.slice(0, -1)), rank: rank(workspace) }))
			.sort((a, b) => a.place.localeCompare(b.place) || a.rank - b.rank || (a.workspace < b.workspace ? 1 : -1))
			.map(({ workspace }) => workspace);
	};
	/** The way to something, as far as a folder brings it: what is in a session comes only by hand. */
	const wayTo = ({ workspace, thing }: At): readonly WorkspaceId[] =>
		thing !== undefined && rows?.find((row) => row.workspace === workspace)?.kind === SessionWorkspace.name
			? []
			: idsOf(workspace);
	return { rows, paths, wayTo, sessionsIn };
}

/** In or out, by a press. */
function toggled(space: Space, at: At, folder: boolean, adding: ReturnType<typeof useAdding>): SpacesEdit {
	if (folder)
		return space.folders.includes(at.workspace)
			? withoutFolder(space.id, at.workspace)
			: withFolder(space.id, at.workspace, adding.sessionsIn(at.workspace));
	const path = adding.wayTo(at);
	return isIn(space, at, path) ? withoutItem(space.id, at, path) : withItem(space.id, at);
}

function SpaceChoices(props: Props & Closing & { readonly asked: Extract<Question, { readonly kind: "space" }> }) {
	const { switcher, levels, asked, close } = props;
	const { t } = useMessages(messages);
	const { change, error } = useChange(switcher);
	const newSpace = useNewSpace(switcher);
	const adding = useAdding(levels);
	const { workspace, thing, folder } = asked;
	const at: At = thing === undefined ? { workspace } : { workspace, thing };
	const all: Choice[] = switcher.spaces.map((space) => ({
		key: space.id,
		name: space.name,
		above: "",
		Icon: iconOf(space),
		on: folder ? space.folders.includes(workspace) : isIn(space, at, adding.wayTo(at)),
	}));
	if (switcher.spaces.length < SPACES_MAX) all.push({ key: NEW, name: t("newSpace"), above: "", Icon: AddIcon });
	return (
		<Choices
			all={all}
			nothing={t("nothingFound")}
			onPick={(key) => {
				close();
				if (key === NEW)
					return newSpace((id) =>
						folder ? withFolder(id, workspace, adding.sessionsIn(workspace)) : withItem(id, at),
					);
				const space = switcher.spaces.find(({ id }) => id === key);
				if (space !== undefined) change(toggled(space, at, folder, adding));
			}}
			search={t("searchSpaces")}
		>
			{error}
		</Choices>
	);
}
const NEW = "new";

const icons = new Map<string, () => React.ReactNode>();
/** One component for each icon. */
function iconOf({ icon, outline, name }: Space): () => React.ReactNode {
	const letter = [...name][0]?.toLocaleUpperCase() ?? "";
	const key = icon ?? letter;
	const known = icons.get(key) ?? (() => <Face letters={letter} look={{ icon, outline }} />);
	icons.set(key, known);
	return known;
}

function NewChoices({ close, space }: Props & Closing & { readonly space: Space }) {
	const { t } = useMessages(messages);
	const links = useLinks();
	const coming = useComing();
	const makes = useRolePlaces(PI_WORKSPACE, { makes: SessionWorkspace });
	const rows = useInside((known) => known.rows);
	const all = useMemo(() => {
		if (makes.kind !== "ready") return undefined;
		const inSpace = new Set<string>(space.folders);
		return makes.rows
			.filter(({ path }) => path.length > 1)
			.map(({ workspace, name, path }) => ({
				first: inSpace.has(workspace) ? 0 : path.some((each) => inSpace.has(each.workspace)) ? 1 : 2,
				choice: { key: workspace as string, name, above: namesOf(path.slice(1, -1)), Icon: FolderIcon } as Choice,
			}))
			.sort(
				(a, b) =>
					a.first - b.first ||
					`${a.choice.above} ${a.choice.name}`.localeCompare(`${b.choice.above} ${b.choice.name}`),
			)
			.map(({ choice }) => choice);
	}, [makes, space]);
	return (
		<Choices
			all={all}
			nothing={t("none")}
			onPick={(key) => {
				const workspace = key as WorkspaceId;
				coming(
					space.id,
					(rows ?? []).map((each) => each.workspace),
				);
				// With the sheet of a phone still open: the page takes its place in the history.
				links.open({ kind: "workspace", workspace }, { kind: "piece", piece: [START, workspace] });
				close();
			}}
			search={t("search")}
		/>
	);
}

/** So many things are found at most, the last used first. */
const THINGS_MAX = 1000;
/** Into so many sessions the page looks itself, for someone Pi Roam gives no list of all things. */
const LOOKED_MAX = 150;

type FoundThing = At & { readonly name: string; readonly kind: string };

function useThingsOfAll(root: WorkspaceId, owner: boolean): readonly FoundThing[] {
	const list = useSelection(Viewed, { workspace: root, screen: wowSidebarPlugin.id("viewed") });
	const more = list.kind === "ready" && list.moreAfter && list.rows.length < THINGS_MAX ? list.more : undefined;
	const count = list.kind === "ready" ? list.rows.length : 0;
	// biome-ignore lint/correctness/useExhaustiveDependencies: once for each page that came.
	useEffect(() => {
		more?.(BACKGROUND_CONTEXT).catch((error: unknown) =>
			reportError("wow-sidebar: more things", error, BACKGROUND_CONTEXT),
		);
	}, [count, more !== undefined]);
	return useMemo(
		() =>
			list.kind === "ready" && owner
				? list.rows.map(({ row, parent, name, kind }) => ({ workspace: parent, thing: row as never, name, kind }))
				: [],
		[list, owner],
	);
}

function AddChoices(props: Props & { readonly space: Space }) {
	const me = useMe();
	const owner = me?.kind === "person" && me.owner;
	return owner ? <OfOwner {...props} /> : <OfOthers {...props} />;
}

type Adding = Props & { readonly space: Space };

function OfOwner(props: Adding) {
	return <AddList {...props} things={useThingsOfAll(props.model.root, true)} />;
}

function OfOthers(props: Adding) {
	const { levels, model } = props;
	const rows = useInside((known) => known.rows);
	useSyncExternalStore(levels.subscribe, levels.version);
	const sessions = useMemo(
		() =>
			(rows ?? [])
				.filter(({ kind }) => kind === SessionWorkspace.name)
				.sort((a, b) => (a.workspace < b.workspace ? 1 : -1))
				.slice(0, LOOKED_MAX)
				.map(({ workspace, path }) => ({ workspace, path: path.map((each) => each.workspace) })),
		[rows],
	);
	const things = (rows ?? [])
		.flatMap(({ workspace }) => [...levels.thingsIn(workspace), ...(levels.read(workspace)?.content ?? [])])
		.flatMap((row) =>
			row.kind === "thing" && (VIEWED as readonly string[]).includes(row.thingKind)
				? [{ workspace: row.workspace, thing: row.thing, name: row.name, kind: row.thingKind }]
				: [],
		);
	return (
		<>
			{sessions.map((each) => (
				<ReadThings key={each.workspace} levels={levels} model={model} session {...each} />
			))}
			<AddList {...props} things={things} />
		</>
	);
}

function AddList({ switcher, levels, space, things }: Adding & { readonly things: readonly FoundThing[] }) {
	const { t } = useMessages(messages);
	const { change, error } = useChange(switcher);
	const adding = useAdding(levels);
	const kindIcon = useKindIcon();
	const { rows, paths } = adding;
	const found = useMemo(() => {
		const all = new Map<string, { readonly at: At; readonly folder: boolean; readonly choice: Choice }>();
		const add = (at: At, folder: boolean, choice: Omit<Choice, "key">) => {
			const key = keyOf(at);
			all.set(key, { at, folder, choice: { key, ...choice } });
		};
		const sorted = (rows ?? [])
			.filter(({ path }) => path.length > 1)
			.map((row) => ({ row, name: namesOf(row.path.slice(1)) }))
			.sort((a, b) => a.name.localeCompare(b.name));
		for (const { row } of sorted) {
			const session = row.kind === SessionWorkspace.name;
			const at = { workspace: row.workspace };
			add(at, !session, {
				name: row.name,
				above: namesOf(row.path.slice(1, -1)),
				Icon: session ? ForumIcon : FolderIcon,
				on: session
					? isIn(
							space,
							at,
							row.path.map((each) => each.workspace),
						)
					: space.folders.includes(row.workspace),
			});
		}
		const sessions = new Set(
			(rows ?? []).filter(({ kind }) => kind === SessionWorkspace.name).map(({ workspace }) => workspace),
		);
		for (const { workspace, thing, name, kind } of things) {
			const path = paths.get(workspace);
			if (path === undefined) continue;
			const at = { workspace, thing };
			// What is in a session says which.
			add(at, false, {
				name,
				above: namesOf(path.slice(1)),
				Icon: kindIcon(kind as never),
				on: isIn(space, at, sessions.has(workspace) ? [] : path.map((each) => each.workspace)),
				hidden: true,
			});
		}
		return all;
	}, [rows, paths, things, space, kindIcon]);
	return (
		<Choices
			all={rows === undefined ? undefined : [...found.values()].map(({ choice }) => choice)}
			nothing={t("nothingFound")}
			onPick={(key) => {
				const picked = found.get(key);
				if (picked !== undefined) change(toggled(space, picked.at, picked.folder, adding));
			}}
			search={t("searchAll")}
		>
			{error}
		</Choices>
	);
}
