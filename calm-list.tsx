// The calm list, in place of Pi Roam's tree: sessions are what one presses, folders are the headings between them, and
// nothing is indented. `list.ts` says which lines there are.
//
// Every session and every folder is Pi Roam's own row (`RailRowView`), with its link, menu, rename, marks and dragging.
// Settings, when all things show, are its rows too, as small grey lines on the same columns. Around it are only the fold, the plus and the names of the folders between. A press on a folder folds it. Pi Roam's own section goes on drawing the
// Archive. If anything here fails, that section shows the whole tree again.

import { thingsMessages, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	AddIcon,
	ErrorLine,
	FolderIcon,
	KeyboardArrowDownIcon,
	LayersIcon,
	plugin,
	SubdirectoryArrowRightIcon,
	useLinks,
	useMessages,
	useNarrowViewport,
	usePageSlot,
	VisibilityOffIcon,
} from "@earendil-works/pi-roam/v1/web";
import {
	type CodingRailSection,
	type RailModel,
	type RailRow,
	RailRowView,
} from "@earendil-works/pi-roam/v1/web/coding";
import { useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import {
	type CSSProperties,
	createContext,
	type MouseEvent,
	memo,
	useCallback,
	useContext,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import styles from "./calm.module.css";
import { useInside, useUnreadIn } from "./inside.tsx";
import { usePinnedIn } from "./keep.tsx";
import { type Levels, useFlipped, useFold } from "./levels.tsx";
import { DESKTOP, type Heights, type Line, linesOf, PHONE, type PlaceRow, startsOf } from "./list.ts";
import { hasIcon } from "./looks.ts";
import { messages } from "./messages.ts";
import { CALM_LIST, SHOW_OPENED } from "./movement.ts";
import { Face } from "./pin-face.tsx";
import { PinOfView, rowOf } from "./pin-model.tsx";
import { wowSidebarPlugin } from "./plugin.ts";
import { Safe } from "./safe.tsx";
import { PlainIcons, Shape, tileOf } from "./shape.tsx";
import { Bell, LooksOfPlaces, sessionLook } from "./tree-look.tsx";
import { START } from "./view.ts";
import { rem, useDrawn } from "./window.ts";

/** What the calm list reads from. Without it, Pi Roam's tree is drawn. */
export const LevelsOfList = createContext<Levels | undefined>(undefined);

/** Pi Roam's own section with the tree and the Archive, by its documented name. */
const PLACES = "pi.coding.places";

type Section = CodingRailSection["component"];
const wrapped = new WeakMap<Section, Section>();

/** `model` with the calm list in place of the tree. */
export function modelWithCalmList(model: RailModel): RailModel {
	return {
		...model,
		look: (row) => {
			const builtIn = model.look(row);
			if (row.kind === "thing") return { ...builtIn, icon: tileOf(builtIn.icon) };
			if (row.workspaceKind !== SessionWorkspace.name) return builtIn;
			return { ...sessionLook(builtIn), lead: "icon", icon: SHAPE };
		},
		sections: model.sections.map((section) =>
			section.part === PLACES && section.slot === "body"
				? { ...section, component: calmOf(section.component) }
				: section,
		),
	};
}

const SHAPE = { kind: "row", component: Shape } as const;

/** One wrapper per section, so that a new model keeps what is drawn. */
function calmOf(Tree: Section): Section {
	const known = wrapped.get(Tree);
	if (known !== undefined) return known;
	const Calm: Section = ({ root, model }) => {
		const tree = <Tree model={model} root={root} />;
		const levels = useContext(LevelsOfList);
		const archive = useMemo(() => modelOfArchive(model), [model]);
		if (levels === undefined) return tree;
		return (
			<Safe instead={tree}>
				{/* Pi Roam's name for where the tree is: from a row that goes away, it looks here for the next one to focus. */}
				<div className={styles.calm} data-coding-places={root}>
					<CalmList levels={levels} model={model} root={root} />
					<Tree model={archive} root={root} />
				</div>
			</Safe>
		);
	};
	wrapped.set(Tree, Calm);
	return Calm;
}

/** `model` with nothing in its first level: what is left of Pi Roam's section is the Archive. */
function modelOfArchive(model: RailModel): RailModel {
	const empty = { kind: "ready", value: { path: model.rootPath, present: true, children: [] } } as const;
	return { ...model, thingsShown: "none", source: { ...model.source, useLevel: () => empty } };
}

const EmptiesShown = plugin(wowSidebarPlugin.name).pageSlot<readonly WorkspaceId[]>("empties", { initial: [] });

/** A list this long is drawn as a whole: the browser's own search finds everything in it. */
const WHOLE_MAX = 40;

type Models = Readonly<Record<"row" | "folder" | "top", RailModel>>;

function CalmList(props: { readonly root: WorkspaceId; readonly model: RailModel; readonly levels: Levels }) {
	const { root, model, levels } = props;
	const pin = useContext(PinOfView);
	const inside = pin !== undefined;
	const version = useSyncExternalStore(levels.subscribe, levels.version);
	const homes = useInside((known) => known.homes);
	const hidden = usePinnedIn(root);
	const [shownEmpties, setShownEmpties] = usePageSlot(EmptiesShown);
	const [flipped, flip] = useFlipped();
	// biome-ignore lint/correctness/useExhaustiveDependencies: `version` says that `levels` has something new.
	const lines = useMemo(
		() =>
			linesOf(
				root,
				{
					read: levels.read,
					isOpen: levels.isOpen,
					isHome: (workspace) => homes?.has(workspace) !== false,
					showsEmpties: (workspace) => shownEmpties.includes(workspace),
					hidden,
					isFlipped: (key) => flipped.includes(key),
				},
				inside,
			),
		[root, levels, version, homes, shownEmpties, hidden, flipped, inside],
	);
	const showEmpties = useCallback(
		(workspace: WorkspaceId, open: boolean) =>
			setShownEmpties([...shownEmpties.filter((each) => each !== workspace), ...(open ? [workspace] : [])]),
		[shownEmpties, setShownEmpties],
	);
	const { t } = useMessages(messages);
	return (
		<Lines
			flip={flip}
			label={pin?.name ?? t("all")}
			lines={lines}
			model={model}
			root={root}
			showEmpties={showEmpties}
		/>
	);
}

/** The lines as they are drawn: only those near the window in a long list. */
export function Lines(props: {
	readonly root: WorkspaceId;
	readonly model: RailModel;
	readonly lines: readonly Line[];
	readonly label: string;
	readonly showEmpties: (workspace: WorkspaceId, open: boolean) => void;
	/** Folds or opens a line of settings, by its key. */
	readonly flip: (key: string) => void;
}) {
	const { root, model, lines, label, showEmpties, flip } = props;
	const narrow = useNarrowViewport();
	const heights = narrow ? PHONE : DESKTOP;
	const starts = useMemo(() => startsOf(lines, heights), [lines, heights]);
	const list = useRef<HTMLUListElement>(null);
	const { first, last, show } = useDrawn(list, starts);
	const whole = useHeightsDiffer(list, lines);
	// The row that has the focus, or whose menu or dialog is open, stays drawn wherever the person scrolls.
	const [held, hold] = useState<string>();
	const models = useMemo<Models>(
		() => ({
			row: model,
			folder: { ...model, look: (row) => ({ ...model.look(row), lead: "none", icon: FOLDER, line: UnreadInside }) },
			top: { ...model, look: (row) => ({ ...model.look(row), lead: "none", icon: FOLDER, line: undefined }) },
		}),
		[model],
	);
	useShowOpened(list, lines, show);
	const all = whole || lines.length <= WHOLE_MAX;
	const heldAt = all || held === undefined ? Number.NaN : lines.findIndex(({ key }) => key === held);
	const drawn: { readonly at: number; readonly line: Line }[] = [];
	for (const [at, line] of lines.entries())
		if (all || (at >= first && at <= last) || Math.abs(at - heldAt) <= 1) drawn.push({ at, line });
	let end = 0;
	const gap = (to: number) => {
		const size = (starts[to] ?? 0) - (starts[end] ?? 0);
		return size > 0 ? <li aria-hidden="true" className={styles.gap} style={{ blockSize: `${size}rem` }} /> : null;
	};
	return (
		<ul
			aria-label={label}
			className={styles.list}
			ref={list}
			style={settingSizes(heights)}
			{...{ [CALM_LIST]: root }}
		>
			{drawn.flatMap(({ at, line }) => {
				const before = gap(at);
				end = at + 1;
				const item = (
					<Item
						at={at + 1}
						count={lines.length}
						flip={flip}
						hold={hold}
						key={line.key}
						line={line}
						models={models}
						showEmpties={showEmpties}
					/>
				);
				return before === null ? [item] : [<Gap key={`before ${line.key}`}>{before}</Gap>, item];
			})}
			{gap(lines.length)}
		</ul>
	);
}

const settingSizes = ({ setting, settingName }: Heights) =>
	({ "--setting": `${setting}rem`, "--setting-name": `${settingName}rem` }) as CSSProperties;

const Gap = ({ children }: { readonly children: React.ReactNode }) => children;

/** Pi Roam's rows are as high as the style sheet says, or, if that changes one day, all of them are drawn. */
function useHeightsDiffer(list: React.RefObject<HTMLElement | null>, lines: readonly Line[]): boolean {
	const [differ, setDiffer] = useState(false);
	const known = lines.length > 0;
	const settings = lines.some(({ kind }) => kind === "setting");
	useEffect(() => {
		for (const kind of [...(known ? ["row"] : []), ...(settings ? ["setting"] : [])]) {
			const row = list.current?.querySelector<HTMLElement>(`[data-wow-sidebar-line="${kind}"]`);
			if (!row?.checkVisibility()) continue;
			const want = Number.parseFloat(getComputedStyle(row).getPropertyValue(`--${kind}`)) * rem();
			if (Math.abs(row.getBoundingClientRect().height - want) > 1) setDiffer(true);
		}
	}, [known, settings, list]);
	return differ;
}

/** Brings what the page shows into sight when the sidebar went along with it. */
function useShowOpened(
	list: React.RefObject<HTMLElement | null>,
	lines: readonly Line[],
	show: (at: number) => void,
): void {
	const route = useRoute();
	const target = route.kind === "target" ? route.target : undefined;
	const opened = target?.workspace;
	const thing = target?.kind === "thing" ? `${target.workspace} ${target.thing}` : undefined;
	useLayoutEffect(() => {
		const element = list.current;
		if (element === null) return;
		const onAsked = () => {
			const own = lines.findIndex(({ key }) => key === thing);
			const at = own === -1 ? lines.findIndex(({ key }) => key === opened) : own;
			if (at !== -1) show(at);
		};
		element.addEventListener(SHOW_OPENED, onAsked);
		return () => element.removeEventListener(SHOW_OPENED, onAsked);
	}, [list, lines, opened, thing, show]);
}

type ItemProps = {
	readonly line: Line;
	readonly at: number;
	readonly count: number;
	readonly models: Models;
	readonly hold: (key: string) => void;
	readonly showEmpties: (workspace: WorkspaceId, open: boolean) => void;
	readonly flip: (key: string) => void;
};

const Item = memo(
	function Item({ line, at, count, models, hold, showEmpties, flip }: ItemProps) {
		const row = "row" in line ? line.row : undefined;
		return (
			<li
				aria-posinset={at}
				aria-setsize={count}
				className={`${styles.line} ${styles[line.kind] ?? ""}`}
				data-bare={line.kind === "top" || ("bare" in line && line.bare) ? "" : undefined}
				data-coding-item={row === undefined ? undefined : row.kind === "thing" ? row.thing : row.workspace}
				data-coding-item-of={
					row === undefined || line.kind === "setting" ? undefined : line.kind === "row" ? "session" : "place"
				}
				data-wow-sidebar-key={line.key}
				data-wow-sidebar-line={line.kind}
				data-wow-sidebar-twin={"twin" in line && line.twin ? "" : undefined}
				onFocus={() => hold(line.key)}
				style={"where" in line && line.where !== undefined ? whereOf(line.where) : undefined}
			>
				<Drawn flip={flip} line={line} models={models} showEmpties={showEmpties} />
			</li>
		);
	},
	(a, b) =>
		a.models === b.models &&
		a.hold === b.hold &&
		a.showEmpties === b.showEmpties &&
		a.flip === b.flip &&
		a.at === b.at &&
		a.count === b.count &&
		sameLine(a.line, b.line),
);

/** A text for the style sheet, which puts it behind the name in Pi Roam's own row. */
const whereOf = (name: string) =>
	({ "--where": `"${name.replace(/["\\\n]/g, (each) => `\\${each.charCodeAt(0).toString(16)} `)}"` }) as CSSProperties;

function sameLine(a: Line, b: Line): boolean {
	const [one, two] = [a, b] as unknown as Readonly<Record<string, unknown>>[];
	return Object.keys({ ...a, ...b }).every((key) => {
		const [x, y] = [one?.[key], two?.[key]];
		return Array.isArray(x) && Array.isArray(y)
			? x.length === y.length && x.every((each, i) => each === y[i])
			: x === y;
	});
}

type DrawnProps = Pick<ItemProps, "line" | "models" | "showEmpties" | "flip">;

/** Apart from its place in the list: a session that moves to the top moves all below it, and draws none of them. */
const Drawn = memo(
	DrawnLine,
	(a, b) => a.models === b.models && a.showEmpties === b.showEmpties && a.flip === b.flip && sameLine(a.line, b.line),
);

function DrawnLine({ line, models, showEmpties, flip }: DrawnProps) {
	const { t } = useMessages(messages);
	switch (line.kind) {
		case "row":
			return <RailRowView model={models.row} row={line.row} />;
		case "main":
			return <Heading fold={line.folds ? line.open : undefined} model={models.folder} row={line.row} />;
		case "top":
			return <Heading fold={undefined} model={models.top} row={line.row} />;
		case "sub":
			return (
				<>
					{line.steps.map((step) => (
						<Step key={step.workspace} model={models.folder} row={step} />
					))}
					<Heading
						fold={!line.folds || line.row.presence.kind === "inert" ? undefined : line.open}
						inner
						model={models.folder}
						row={line.row}
					/>
				</>
			);
		case "empties":
			return (
				<button
					aria-expanded={line.open}
					className={styles.quiet}
					data-wow-sidebar-empties={line.of}
					onClick={() => showEmpties(line.of, !line.open)}
					type="button"
				>
					{line.settings === 0 ? t("empties", line.count) : t("emptiesWith", line.count, line.settings)}
					<Chevron open={line.open} />
				</button>
			);
		case "setting":
			return (
				<PlainIcons value={true}>
					<RailRowView model={models.row} row={line.row} />
				</PlainIcons>
			);
		case "settings":
			return <SettingsFold flip={flip} line={line} />;
		case "global":
			return <Global flip={flip} line={line} model={models.row} />;
		case "elsewhere":
			return <span className={styles.quiet}>{t("inPinned", line.count)}</span>;
		case "failed":
			return <ErrorLine text={line.text} />;
	}
}

type Folding<Kind> = {
	readonly line: Extract<Line, { readonly kind: Kind }>;
	readonly flip: (key: string) => void;
};

const FOLD_ICONS = {
	above: SubdirectoryArrowRightIcon,
	hidden: VisibilityOffIcon,
	session: LayersIcon,
	group: FolderIcon,
} as const;

/** As a setting's row, with a count and a chevron at its end. */
function SettingsFold({ line, flip }: Folding<"settings">) {
	const { t } = useMessages(messages);
	const { of, icon: Icon = FOLD_ICONS[of], title, count, open, key } = line;
	return (
		<button
			aria-expanded={open}
			className={styles.settingsFold}
			data-wow-sidebar-settings={of}
			onClick={() => flip(key)}
			type="button"
		>
			<span className={styles.settingIcon}>
				<Icon />
			</span>
			<span className={styles.settingName}>{of === "group" ? title : t(of)}</span>
			<span className={styles.count}>{count}</span>
			<Chevron open={open} />
		</button>
	);
}

/** Pi Roam's own word for its top level, as in its tree. A rail that starts lower has that place's name. */
function Global({ line, flip, model }: Folding<"global"> & { readonly model: RailModel }) {
	const { t } = useMessages(thingsMessages);
	const name = model.source.useName(model.root);
	return (
		<button aria-expanded={line.open} className={styles.quiet} onClick={() => flip(line.key)} type="button">
			{model.rootPath.length === 1 ? t("root") : name.kind === "ready" ? name.value : null}
			<Chevron open={line.open} />
		</button>
	);
}

/** The line above a view that is no place: words alone, where a pin has its heading. */
export const ViewTitle = ({ text }: { readonly text: string }) => (
	<h2 className={styles.viewTitle} data-wow-sidebar-view-title="">
		{text}
	</h2>
);

function AllTitle() {
	const { t } = useMessages(messages);
	return (
		<div className={styles.apart}>
			<ViewTitle text={t("allView")} />
		</div>
	);
}

const ALL_TITLE: CodingRailSection = {
	slot: "body",
	part: wowSidebarPlugin.id("all-title"),
	order: 0,
	component: AllTitle,
};

/** `model` of the whole list with its title above. */
export const modelWithTitle = (model: RailModel): RailModel => ({
	...model,
	sections: [ALL_TITLE, ...model.sections],
});

/** A pin's own line above its list: a heading as any other, as its icon is chosen right above. */
export function CalmTitle({ model }: { readonly model: RailModel }) {
	const pin = useContext(PinOfView);
	const row = useMemo(() => (pin === undefined ? undefined : rowOf(pin)), [pin]);
	const own = useMemo<RailModel>(
		() => ({ ...model, look: (each) => ({ ...model.look(each), lead: "none", icon: FOLDER, line: undefined }) }),
		[model],
	);
	if (row === undefined) return null;
	return (
		<div className={`${styles.line} ${styles.main} ${styles.title}`} data-wow-sidebar-title="">
			<Heading fold={undefined} model={own} row={row} />
		</div>
	);
}

type OfRow = { readonly row: RailRow };

/** For the head of a folder's menu on a phone. In the list a folder is only its name. */
function FolderFace({ row }: OfRow) {
	const look = useContext(LooksOfPlaces).get(row.workspace);
	return hasIcon(look) ? <Face letters="" look={look} /> : <FolderIcon />;
}
const FOLDER = { kind: "row", component: FolderFace } as const;

/** Only for a folded one: else the sessions below say it. */
function UnreadInside({ row }: OfRow) {
	const { t } = useMessages(messages);
	const levels = useContext(LevelsOfList);
	const open = useSyncExternalStore(levels?.subscribe ?? never, () => levels?.isOpen(row.workspace) === true);
	const unread = useUnreadIn(row.workspace);
	if (open || !unread) return null;
	return <span aria-label={t("unreadInside")} className={styles.dot} data-wow-sidebar-unread-inside="" role="img" />;
}
const never = () => () => {};

const Chevron = ({ open }: { readonly open: boolean }) => (
	<span aria-hidden="true" className={styles.chevron} data-folded={open ? undefined : ""}>
		<KeyboardArrowDownIcon />
	</span>
);

/** Whether it is a plain press on a row's name. With a key held it is a link, as any row, to copy or open elsewhere. */
const isPress = (event: MouseEvent): boolean =>
	!(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) &&
	event.target instanceof Element &&
	event.target.closest("a") !== null;

/** A folder's own row, with its fold right behind its name and a plus. `fold`: `undefined` with nothing to fold. */
function Heading(props: {
	readonly row: PlaceRow;
	readonly model: RailModel;
	readonly fold: boolean | undefined;
	/** Whether it is inside a main folder. */
	readonly inner?: boolean;
}) {
	const { row, model, fold, inner = false } = props;
	const toggle = useFold(model, inner);
	const { access } = row;
	const marked = access !== undefined && (access.private || access.count > 0 || access.elevated > 0);
	const { t } = useMessages(messages);
	const onClick = (event: MouseEvent) => {
		if (fold === undefined || !isPress(event)) return;
		event.preventDefault();
		event.stopPropagation();
		toggle(row.workspace, !fold);
	};
	return (
		<div
			className={styles.heading}
			data-folded={fold === false ? "" : undefined}
			data-marked={marked ? "" : undefined}
			onClickCapture={onClick}
		>
			<RailRowView model={model} row={row} />
			{/* As wide as the name in the row below it, so that the fold stands behind it. */}
			<span className={styles.behind}>
				<span aria-hidden="true" className={styles.ghost} data-name={row.name} />
				<Bell row={row} />
				{fold === undefined ? null : (
					<button
						aria-expanded={fold}
						aria-label={t(fold ? "fold" : "unfold", row.name)}
						className={styles.fold}
						data-wow-sidebar-fold={row.workspace}
						onClick={() => toggle(row.workspace, !fold)}
						type="button"
					>
						<Chevron open={fold} />
					</button>
				)}
			</span>
			{row.presence.kind === "present" ? <Plus model={model} row={row} /> : null}
		</div>
	);
}

function Plus({ row, model }: { readonly row: PlaceRow; readonly model: RailModel }) {
	const { t } = useMessages(messages);
	const links = useLinks();
	const facts = model.source.useFacts(row.workspace);
	const narrow = useNarrowViewport();
	// On a phone "New" is in the menu.
	if (narrow || facts.kind !== "ready" || !facts.value.makes.includes(SessionWorkspace.name)) return null;
	return (
		<button
			aria-label={t("newIn", row.name)}
			className={styles.plus}
			data-wow-sidebar-new={row.workspace}
			onClick={() =>
				// Pi Roam's own address of the start screen in a place. If that changes one day, the place itself opens.
				links.open(
					{ kind: "workspace", workspace: row.workspace },
					{ kind: "piece", piece: [START, row.workspace] },
				)
			}
			title={t("newIn", row.name)}
			type="button"
		>
			<AddIcon />
		</button>
	);
}

/** A folder between: its name, which opens its menu. */
function Step({ row, model }: { readonly row: PlaceRow; readonly model: RailModel }) {
	const { t } = useMessages(messages);
	const own = useRef<HTMLSpanElement>(null);
	const openMenu = (event: MouseEvent) => {
		if (!isPress(event)) return;
		const more = own.current?.querySelector<HTMLElement>("[data-coding-more]");
		if (!more) return;
		event.preventDefault();
		event.stopPropagation();
		more.click();
	};
	return (
		<span
			className={styles.step}
			data-wow-sidebar-step={row.workspace}
			onClickCapture={openMenu}
			ref={own}
			title={t("menuOf", row.name)}
		>
			<RailRowView model={model} row={row} />
			<span aria-hidden="true" className={styles.between}>
				›
			</span>
		</span>
	);
}
