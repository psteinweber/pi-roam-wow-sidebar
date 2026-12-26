// The calm list: which lines it has, from the top. Pure.
//
// Every folder with sessions has one heading, named by its path below its main folder. A main folder (right below where
// the list starts) always has one. Is there only one main folder, everything is in it: then its name says nothing, and it
// stands at the end, for its menu. Folders with nothing in them wait behind one line at the end of their main folder. So
// whatever is there has a line, or a line that opens it.
//
// With all things shown, the settings of a folder follow its sessions. The lines above stay the same; only a folder that
// is a name before a › gets a heading of its own for them, right before what it holds.

import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { LevelThings, RailRow } from "@earendil-works/pi-roam/v1/web/coding";

export type PlaceRow = Extract<RailRow, { readonly kind: "workspace" }>;

export type ThingRow = Extract<RailRow, { readonly kind: "thing" }>;
export type Things = Exclude<LevelThings, { readonly kind: "loading" }>;
type Group = Extract<Things, { readonly kind: "ready" }>["here"][number];

/** What is right in one place, or in a session that was opened. */
export type Level = {
	/** Its things with a view of their own, such as a document. */
	readonly content: readonly RailRow[];
	/** The newest first. Anything else that can't hold something is among them. */
	readonly sessions: readonly PlaceRow[];
	/** By name. */
	readonly places: readonly PlaceRow[];
	/** Not all of it is known yet. */
	readonly loading?: boolean;
	readonly failed?: string;
	/** Its settings too, as Pi Roam groups them: only while all things show. */
	readonly things?: Things | undefined;
};

/** `undefined`: nothing is known of it. */
export type ReadLevel = (workspace: WorkspaceId) => Level | undefined;

export type Known = {
	readonly read: ReadLevel;
	readonly isOpen: (workspace: WorkspaceId) => boolean;
	/** Whether a session is right in there, for a place whose level isn't read (yet). */
	readonly isHome: (workspace: WorkspaceId) => boolean;
	/** Whether the empty folders of a main folder show. */
	readonly showsEmpties: (workspace: WorkspaceId) => boolean;
	/** Sessions that show elsewhere: in Pi Roam's own Pinned group above. */
	readonly hidden: ReadonlySet<WorkspaceId>;
	/** Whether the person changed how a line that folds settings is at first (`foldKey`). */
	readonly isFlipped: (key: string) => boolean;
};

export type FoldOf = "above" | "hidden" | "group" | "session";
export const foldKey = (of: FoldOf | "global", workspace: WorkspaceId, group = "") =>
	`${of} ${workspace}${group === "" ? "" : ` ${group}`}`;

export type Line =
	| {
			readonly kind: "row";
			readonly key: string;
			readonly row: RailRow;
			/** In a space: the name of what it is in, shown when it is pointed at. */
			readonly where?: string | undefined;
			/** In a space: whether another one has the same name. Then `where` always shows. */
			readonly twin?: boolean;
	  }
	| {
			readonly kind: "main";
			readonly key: string;
			readonly row: PlaceRow;
			/** No session anywhere in it. */
			readonly bare: boolean;
			readonly open: boolean;
			readonly folds: boolean;
	  }
	/** The only main folder, at the end. */
	| { readonly kind: "top"; readonly key: string; readonly row: PlaceRow }
	| {
			readonly kind: "sub";
			readonly key: string;
			readonly row: PlaceRow;
			/** The folders between the main one and this. */
			readonly steps: readonly PlaceRow[];
			readonly bare: boolean;
			readonly open: boolean;
			readonly folds: boolean;
	  }
	| {
			readonly kind: "empties";
			readonly key: string;
			readonly of: WorkspaceId;
			readonly count: number;
			/** So many settings are in them. */
			readonly settings: number;
			readonly open: boolean;
	  }
	| { readonly kind: "setting"; readonly key: string; readonly row: ThingRow }
	/** Folds settings: the inherited ones, the disabled ones, several of a kind, or what is in a session. */
	| {
			readonly kind: "settings";
			readonly key: string;
			readonly of: FoldOf;
			readonly title?: string;
			readonly icon?: Group["group"]["icon"];
			readonly count: number;
			readonly open: boolean;
	  }
	/** Above the settings of the top level. */
	| { readonly kind: "global"; readonly key: string; readonly open: boolean }
	/** So many of a folder's sessions are in the Pinned group, and nothing else is in it. */
	| { readonly kind: "elsewhere"; readonly key: string; readonly count: number }
	| { readonly kind: "failed"; readonly key: string; readonly text: string };

type Found = {
	readonly row: PlaceRow;
	readonly steps: readonly PlaceRow[];
	readonly level: Level | undefined;
};

const NOTHING: Level = { content: [], sessions: [], places: [], loading: true };

const hasThings = (level: Level | undefined): boolean =>
	level?.things !== undefined &&
	(level.things.kind === "failed" ||
		level.things.here.length + level.things.aboveCount + level.things.hidden.length > 0);

const settingsIn = ({ things }: Level): number =>
	things?.kind === "ready" ? things.here.reduce((sum, { rows }) => sum + rows.length, things.hidden.length) : 0;

/** Whether something shows right below its heading. */
export const hasOwn = (level: Level | undefined): boolean =>
	level !== undefined && (level.sessions.length + level.content.length > 0 || hasThings(level));

/** The lines below `root`. With `inside`, `root` is itself the main folder, whose own line stands above the list. */
export function linesOf(root: WorkspaceId, known: Known, inside: boolean): readonly Line[] {
	const { read, isOpen, isHome, showsEmpties, hidden, isFlipped } = known;
	const lines: Line[] = [];
	/** Whether something of its own is right in there. */
	const holds = (workspace: WorkspaceId, level: Level | undefined) =>
		level === undefined || (level.loading === true && level.sessions.length === 0)
			? isHome(workspace)
			: level.failed !== undefined || level.sessions.length + level.content.length > 0;
	const settingLine = (row: ThingRow) => lines.push({ kind: "setting", key: `${row.workspace} ${row.thing}`, row });
	const groupLines = (groups: readonly Group[], workspace: WorkspaceId, among: "here" | "above") => {
		for (const { group, rows } of groups) {
			if (rows.length > 1) {
				const key = foldKey("group", workspace, `${among} ${group.key}`);
				const open = isFlipped(key);
				const { title, icon } = group;
				lines.push({ kind: "settings", key, of: "group", title, icon, count: rows.length, open });
				if (!open) continue;
			}
			rows.forEach(settingLine);
		}
	};
	const settingsOf = (level: Level | undefined, workspace: WorkspaceId) => {
		const things = level?.things;
		if (things === undefined) return;
		if (things.kind === "failed") {
			lines.push({ kind: "failed", key: `failed things ${workspace}`, text: things.error });
			return;
		}
		groupLines(things.here, workspace, "here");
		const folded = (of: "above" | "hidden", count: number): boolean => {
			if (count === 0) return true;
			const key = foldKey(of, workspace);
			const open = isFlipped(key);
			lines.push({ kind: "settings", key, of, count, open });
			return !open;
		};
		if (!folded("above", things.aboveCount)) groupLines(things.above, workspace, "above");
		if (!folded("hidden", things.hidden.length)) things.hidden.forEach(settingLine);
	};
	/** Only a session whose things the person asked for has a level. */
	const inSession = (workspace: WorkspaceId) => {
		const level = read(workspace);
		if (level?.things === undefined) return;
		const count = level.content.length + settingsIn(level);
		lines.push({ kind: "settings", key: foldKey("session", workspace), of: "session", count, open: true });
		for (const row of level.content) if (row.kind === "thing") settingLine(row);
		settingsOf(level, workspace);
	};
	const rowsOf = ({ content, sessions, failed }: Level, workspace: WorkspaceId) => {
		if (failed !== undefined) lines.push({ kind: "failed", key: `failed ${workspace}`, text: failed });
		for (const row of content)
			lines.push({ kind: "row", key: row.kind === "thing" ? `${row.workspace} ${row.thing}` : row.workspace, row });
		const shown = sessions.filter((row) => !hidden.has(row.workspace));
		for (const row of shown) {
			lines.push({ kind: "row", key: row.workspace, row });
			inSession(row.workspace);
		}
		if (sessions.length > 0 && shown.length + content.length === 0)
			lines.push({ kind: "elsewhere", key: `elsewhere ${workspace}`, count: sessions.length });
	};
	const below = (level: Level): readonly Found[] => {
		const found: Found[] = [];
		const walk = (places: readonly PlaceRow[], steps: readonly PlaceRow[]) => {
			for (const row of places) {
				const own = read(row.workspace);
				found.push({ row, steps, level: own });
				walk(own?.places ?? [], [...steps, row]);
			}
		};
		walk(level.places, []);
		return found;
	};
	const bareLine = ({ row, steps, level }: Found) => {
		const folds = hasThings(level);
		const open = folds && isOpen(row.workspace);
		lines.push({ kind: "sub", key: row.workspace, row, steps, bare: true, open, folds });
		if (open) settingsOf(level, row.workspace);
	};
	const section = (level: Level, workspace: WorkspaceId, found: readonly Found[]) => {
		rowsOf(level, workspace);
		settingsOf(level, workspace);
		const filled = found.filter((each) => holds(each.row.workspace, each.level));
		// A folder between is in the name of what it holds.
		const named = new Set(filled.flatMap(({ steps }) => steps.map((step) => step.workspace)));
		const headed = new Set(filled.map(({ row }) => row.workspace));
		for (const { row, steps, level: own } of filled) {
			for (const [at, step] of steps.entries()) {
				const its = read(step.workspace);
				if (headed.has(step.workspace) || !hasThings(its)) continue;
				headed.add(step.workspace);
				const open = isOpen(step.workspace);
				const above = steps.slice(0, at);
				lines.push({ kind: "sub", key: step.workspace, row: step, steps: above, bare: false, open, folds: true });
				if (open) settingsOf(its, step.workspace);
			}
			const open = isOpen(row.workspace);
			lines.push({ kind: "sub", key: row.workspace, row, steps, bare: false, open, folds: true });
			if (own === undefined || !open) continue;
			rowsOf(own, row.workspace);
			settingsOf(own, row.workspace);
		}
		const empty = found.filter(
			({ row, level: own }) => !holds(row.workspace, own) && !named.has(row.workspace) && own?.loading !== true,
		);
		if (empty.length === 0) return;
		const open = showsEmpties(workspace);
		const key = `empties ${workspace}`;
		const settings = empty.reduce((sum, { level: own }) => sum + (own === undefined ? 0 : settingsIn(own)), 0);
		lines.push({ kind: "empties", key, of: workspace, count: empty.length, settings, open });
		if (open) for (const each of empty) bareLine(each);
	};
	const top = read(root) ?? NOTHING;
	if (inside) {
		section(top, root, below(top));
		return lines;
	}
	rowsOf(top, root);
	for (const row of top.places) {
		const level = read(row.workspace);
		const found = level === undefined ? [] : below(level);
		const bare =
			level !== undefined &&
			level.loading !== true &&
			!holds(row.workspace, level) &&
			!found.some((each) => holds(each.row.workspace, each.level) || each.level?.loading === true);
		// Not with sessions above it that are in no folder, or that are pinned: they would look like its own.
		const own = level === undefined ? 0 : level.sessions.length + level.content.length;
		if (top.places.length === 1 && !bare && lines.length === 0 && (own === 0 || hidden.size === 0)) {
			if (level !== undefined) section(level, row.workspace, found);
			if (row.presence.kind !== "inert") lines.push({ kind: "top", key: row.workspace, row });
			continue;
		}
		const open = isOpen(row.workspace);
		const folds = (!bare || found.length > 0 || hasThings(level)) && row.presence.kind !== "inert";
		lines.push({ kind: "main", key: row.workspace, row, bare, open, folds });
		if (!open || level === undefined) continue;
		if (bare) {
			settingsOf(level, row.workspace);
			for (const each of found) bareLine(each);
		} else section(level, row.workspace, found);
	}
	if (hasThings(top)) {
		const key = foldKey("global", root);
		const open = !isFlipped(key);
		lines.push({ kind: "global", key, open });
		if (open) settingsOf(top, root);
	}
	return lines;
}

/** The folders below `workspace` with something right in them that shows. */
export function filledIn(workspace: WorkspaceId, read: ReadLevel): readonly WorkspaceId[] {
	return (read(workspace)?.places ?? []).flatMap((row) => {
		const level = read(row.workspace);
		return [...(hasOwn(level) ? [row.workspace] : []), ...filledIn(row.workspace, read)];
	});
}

/** How high a line is, in rem, with the air above it. The style sheet says the same: `test/calm.test.ts` compares. */
export type Heights = {
	readonly row: number;
	readonly heading: number;
	/** A setting's line and its letters: only said here, the style sheet takes them from the list. */
	readonly setting: number;
	readonly settingName: number;
};
export const DESKTOP: Heights = { row: 2.75, heading: 1.75, setting: 1.875, settingName: 0.8125 };
export const PHONE: Heights = { row: 3.25, heading: 2.25, setting: 2.5, settingName: 0.8125 };

export const heightOf = ({ kind }: Line, { row, heading, setting }: Heights): number =>
	kind === "row" || kind === "failed" ? row : kind === "setting" || kind === "settings" ? setting : heading;

/** Where each line starts, and the end of the last one. */
export function startsOf(lines: readonly Line[], heights: Heights): readonly number[] {
	const starts = [0];
	for (const line of lines) starts.push((starts.at(-1) ?? 0) + heightOf(line, heights));
	return starts;
}

/** The first of the lines that ends after `at`. */
export function lineAt(starts: readonly number[], at: number): number {
	let [low, high] = [0, Math.max(0, starts.length - 1)];
	while (low < high) {
		const middle = (low + high) >> 1;
		if ((starts[middle + 1] ?? Number.POSITIVE_INFINITY) > at) high = middle;
		else low = middle + 1;
	}
	return low;
}
