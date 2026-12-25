// Pi Roam's own rail, started at a pin: its model with another root. Rows, menus, marks, "+ New", dragging, folds, the
// pinned sessions and the archive are all Pi Roam's. Only the first line is added: the pinned project's own row.

import { NO_TIME, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import {
	type CodingRailSection,
	type RailModel,
	type RailRow,
	RailRowView,
} from "@earendil-works/pi-roam/v1/web/coding";
import { Activity, createContext, useContext, useMemo, useSyncExternalStore } from "react";
import type { ShownPin } from "./pins.ts";
import { wowSidebarPlugin } from "./plugin.ts";
import { ROW } from "./row-place.tsx";
import styles from "./sidebar.module.css";
import { SightOfView } from "./sight.ts";
import { Bell, Tile } from "./tree-look.tsx";

export const PinOfView = createContext<ShownPin | undefined>(undefined);

/** The tree's own section, by Pi Roam's documented name, and the plugin's list of what is unread. */
const AWAKE: readonly string[] = ["pi.coding.places", wowSidebarPlugin.id("unread"), wowSidebarPlugin.id("space")];

type Section = CodingRailSection["component"];
const wrapped = new WeakMap<Section, Section>();

/**
 * `model` with every section but the lists at rest while its view is out of sight: there is one of each per view, and
 * some tell the page what they show. The lists say nothing, and staying awake is what makes a switch fast.
 */
export function whileSeen(model: RailModel): RailModel {
	return {
		...model,
		sections: model.sections.map((section) =>
			AWAKE.includes(section.part) ? section : { ...section, component: restingOf(section.component) },
		),
	};
}

/** One wrapper per section, so that a new model keeps what is drawn. */
function restingOf(Drawn: Section): Section {
	const known = wrapped.get(Drawn);
	if (known !== undefined) return known;
	const Resting: Section = (props) => {
		const { subscribe, read } = useContext(SightOfView);
		return (
			<Activity mode={useSyncExternalStore(subscribe, read) ? "visible" : "hidden"}>
				<Drawn {...props} />
			</Activity>
		);
	};
	wrapped.set(Drawn, Resting);
	return Resting;
}

const TITLE: CodingRailSection = {
	slot: "body",
	part: wowSidebarPlugin.id("title"),
	order: 0,
	component: Title,
};

/** `model` started at `workspace`, whose ids from the top are `path`. `title` draws its own line, if not as in the tree. */
export function modelAt(
	model: RailModel,
	workspace: WorkspaceId,
	path: readonly WorkspaceId[],
	title: Section = Title,
): RailModel {
	return { ...model, root: workspace, rootPath: path, sections: [{ ...TITLE, component: title }, ...model.sections] };
}

/** `model` with the row of icons below its actions. */
export function modelWithRow(model: RailModel): RailModel {
	return { ...model, sections: [ROW, ...model.sections] };
}

/** `model` with its actions alone, while it isn't known yet what to show below them. */
export function modelWithoutTree(model: RailModel): RailModel {
	return { ...model, sections: model.sections.filter(({ slot }) => slot === "header") };
}

function Title({ model }: { readonly model: RailModel }) {
	const pin = useContext(PinOfView);
	const row = useMemo(() => (pin === undefined ? undefined : rowOf(pin)), [pin]);
	// Everything in it is right below: nothing to fold.
	const open = useMemo<RailModel>(
		() => ({
			...model,
			look: (each) => ({
				...model.look(each),
				line: Bell,
				lead: "icon",
				icon: { kind: "row", component: TitleFace },
			}),
			state: { ...model.state, useOpening: () => "person" },
		}),
		[model],
	);
	if (row === undefined) return null;
	return (
		<div className={styles.title} data-wow-sidebar-title="">
			<RailRowView model={open} row={row} />
		</div>
	);
}

function TitleFace() {
	const pin = useContext(PinOfView);
	if (pin === undefined) return null;
	return <Tile letters={pin.letters} look={pin.look} />;
}

export function rowOf({ workspace, kind, name, path }: ShownPin): Extract<RailRow, { kind: "workspace" }> {
	return {
		kind: "workspace",
		workspace,
		workspaceKind: kind as Extract<RailRow, { kind: "workspace" }>["workspaceKind"],
		name,
		path,
		presence: { kind: "present", touchedAt: NO_TIME, attention: "none", summary: null, marks: {} },
		access: undefined,
	};
}
