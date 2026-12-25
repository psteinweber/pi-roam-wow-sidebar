// How a place's row looks in Pi Roam's tree: the one place that decides it. A place with an icon of its own is a category:
// its icon on a soft tile, in its colour. Any other is a mere level: a quiet chevron.
//
// Pi Roam asks its rail's model for the look of each row (`RailModel.look`): what leads it, and what ends it. It draws
// the row, its link, its fold and its menu itself. Spacing and type are in `tree.module.css`, by what
// each row is marked as here (`useMark`).

import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { FolderIcon, KeyboardArrowDownIcon, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { RailModel, RailRow } from "@earendil-works/pi-roam/v1/web/coding";
import { markOf } from "@earendil-works/pi-roam/v1/web/sessions";
import {
	type ComponentType,
	createContext,
	type RefObject,
	useContext,
	useLayoutEffect,
	useRef,
	useSyncExternalStore,
} from "react";
import { useEmpty, useMutedItself, useQuiet, useUnreadIn } from "./inside.tsx";
import { colorOf, type Look, type Looks } from "./looks.ts";
import { BellOffIcon } from "./material-symbols.tsx";
import { messages } from "./messages.ts";
import { Face } from "./pin-face.tsx";
import styles from "./tree.module.css";

type RowLook = ReturnType<RailModel["look"]>;

/** For the icons alone: a changed colour draws them again, and no row. */
export const LooksOfPlaces = createContext<Looks>(new Map());

type Folds = Pick<RailModel, "state" | "toggle">;
/** Of the rail a row is in. */
export const FoldsOfTree = createContext<Folds | undefined>(undefined);

/** Whether the device has no hover: there Pi Roam always shows a fold's chevron, in place of its icon. */
export const useTouch = (): boolean => useSyncExternalStore(followTouch, isTouch);
const isTouch = () => matchMedia("(hover: none)").matches;
const followTouch = (changed: () => void) => {
	const query = matchMedia("(hover: none)");
	query.addEventListener("change", changed);
	return () => query.removeEventListener("change", changed);
};

/** `model` with the looks of the tree; `withIcon` are the places with an icon of their own. */
export function modelWithLooks(model: RailModel, withIcon: ReadonlySet<WorkspaceId>, touch: boolean): RailModel {
	return { ...model, look: (row) => lookOf(row, model.look(row), withIcon, touch) };
}

function lookOf(row: RailRow, builtIn: RowLook, withIcon: ReadonlySet<WorkspaceId>, touch: boolean): RowLook {
	if (row.kind === "workspace" && row.workspaceKind === SessionWorkspace.name) return sessionLook(builtIn);
	// Things, and places the person only passes through.
	if (row.kind !== "workspace" || builtIn.lead !== "fold") return builtIn;
	// Another plugin's words at the end of the row stay, and with them Pi Roam's own fold.
	const free = builtIn.line === undefined;
	if (!withIcon.has(row.workspace)) return { ...builtIn, icon: LEVEL, line: free ? LevelEnd : builtIn.line };
	return {
		...builtIn,
		icon: CATEGORY,
		// Without hover the icon stays, and the fold is at the end.
		lead: touch && free ? "icon" : "fold",
		line: free ? CategoryEnd : builtIn.line,
	};
}

const LEVEL: RowLook["icon"] = { kind: "row", component: LevelLead };
const CATEGORY: RowLook["icon"] = { kind: "row", component: CategoryLead };

type OfRow = { readonly row: RailRow };
type Part = ComponentType<OfRow>;

/** A session is as Pi Roam draws it, but for a muted one: it has no unread mark, and a small bell if it is muted itself. */
export function sessionLook(builtIn: RowLook): RowLook {
	const { mark, line } = builtIn;
	return {
		...builtIn,
		mark: mark && partOf(quietMarks, mark, quietMark),
		line: line && partOf(belledLines, line, belledLine),
	};
}

/** One wrapper for each of Pi Roam's parts, so that the rows stay as they are drawn. */
const quietMarks = new WeakMap<Part, Part>();
const belledLines = new WeakMap<Part, Part>();
function partOf(known: WeakMap<Part, Part>, part: Part, wrap: (part: Part) => Part): Part {
	const made = known.get(part) ?? wrap(part);
	known.set(part, made);
	return made;
}

const quietMark = (Mark: Part): Part =>
	function QuietMark({ row }) {
		const quiet = useQuiet(row.workspace, row.path);
		const unread = row.kind === "workspace" && row.presence.kind === "present" && markOf(row.presence) === "unread";
		return quiet && unread ? null : <Mark row={row} />;
	};

const belledLine = (Line: Part): Part =>
	function BelledLine({ row }) {
		return (
			<>
				<Bell row={row} />
				<Line row={row} />
			</>
		);
	};

/** On what the person muted itself. What is in it would only repeat it. */
export function Bell({ row }: OfRow) {
	const { t } = useMessages(messages);
	if (!useMutedItself(row.workspace)) return null;
	return (
		<span aria-label={t("muted")} className={styles.bell} data-wow-sidebar-muted="" role="img">
			<BellOffIcon />
		</span>
	);
}

function useFolded({ workspace }: RailRow): boolean {
	const folds = useContext(FoldsOfTree);
	// Always there in a tree; elsewhere nothing is folded.
	const useOpening = folds?.state.useOpening ?? useNoFold;
	return useOpening(workspace) === "folded";
}
const useNoFold = () => "person" as const;

/**
 * Tells the style sheet what a row is, on the row's item. A style sheet could ask what is inside a row (`:has()`), but
 * that made a switch in a long tree up to six times slower. Where Pi Roam has no such item, nothing is marked.
 */
function useMark(lead: RefObject<HTMLElement | null>, row: RailRow, is: "category" | "level"): void {
	const folded = useFolded(row);
	const empty = useEmpty(row.workspace);
	useLayoutEffect(() => {
		const item = lead.current?.closest<HTMLElement>("[data-coding-item]");
		if (!item || item.dataset.codingItem !== row.workspace) return;
		const marks = { "data-wow-sidebar-is": is, "data-wow-sidebar-open": !folded, "data-wow-sidebar-empty": empty };
		for (const [name, value] of Object.entries(marks))
			if (value !== false) item.setAttribute(name, value === true ? "" : value);
		return () => {
			for (const name of Object.keys(marks)) item.removeAttribute(name);
		};
	}, [lead, row.workspace, is, folded, empty]);
}

function LevelLead({ row }: OfRow) {
	const lead = useRef<HTMLSpanElement>(null);
	useMark(lead, row, "level");
	return (
		<span className={styles.level} data-folded={useFolded(row) ? "" : undefined} data-wow-sidebar-level="" ref={lead}>
			<KeyboardArrowDownIcon />
			{/* For the head of the row's menu on a phone. */}
			<FolderIcon />
		</span>
	);
}

function CategoryLead({ row }: OfRow) {
	const look = useContext(LooksOfPlaces).get(row.workspace);
	const lead = useRef<HTMLSpanElement>(null);
	useMark(lead, row, "category");
	return <Tile look={look} ref={lead} />;
}

/** An icon or letters on a soft tile, in its colour. */
export function Tile(props: {
	readonly look: Look | undefined;
	readonly letters?: string;
	readonly ref?: RefObject<HTMLSpanElement | null>;
}) {
	const { look, letters = "", ref } = props;
	return (
		<span className={styles.tile} data-wow-sidebar-color={colorOf(look)} data-wow-sidebar-place="" ref={ref}>
			<Face letters={letters} look={look} />
		</span>
	);
}

function UnreadInside({ row }: OfRow) {
	const { t } = useMessages(messages);
	const unread = useUnreadIn(row.workspace);
	const folded = useFolded(row);
	if (!unread || !folded) return null;
	return <span aria-label={t("unreadInside")} className={styles.dot} data-wow-sidebar-unread-inside="" role="img" />;
}

function LevelEnd({ row }: OfRow) {
	return (
		<span className={styles.end}>
			<Bell row={row} />
			<UnreadInside row={row} />
		</span>
	);
}

function CategoryEnd({ row }: OfRow) {
	const { t } = useMessages(messages);
	const folds = useContext(FoldsOfTree);
	const folded = useFolded(row);
	const chevron = <KeyboardArrowDownIcon />;
	return (
		<span className={styles.end}>
			<Bell row={row} />
			<UnreadInside row={row} />
			{useTouch() && folds !== undefined ? (
				<button
					aria-expanded={!folded}
					aria-label={t(folded ? "unfold" : "fold", row.name)}
					className={styles.fold}
					data-folded={folded ? "" : undefined}
					data-wow-sidebar-fold={row.workspace}
					onClick={() => folds.toggle(row.workspace, folded)}
					type="button"
				>
					{chevron}
				</button>
			) : folded ? (
				<span aria-hidden="true" className={styles.fold} data-folded="">
					{chevron}
				</span>
			) : null}
		</span>
	);
}
