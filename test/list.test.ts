// Which lines the calm list has, and the sessions' figures.
import assert from "node:assert/strict";
import { it } from "node:test";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { categoryOf, figureOf, TONES } from "../figure.ts";
import {
	DESKTOP,
	filledIn,
	heightOf,
	type Known,
	type Level,
	type Line,
	lineAt,
	linesOf,
	type PlaceRow,
	startsOf,
} from "../list.ts";
import { SHAPES } from "../shapes.ts";

/** A name for a session, a tree for a folder. */
type Tree = { readonly [name: string]: Tree | null };

const id = (name: string) => name as WorkspaceId;
const rowOf = (name: string): PlaceRow =>
	({ kind: "workspace", workspace: name, name, presence: { kind: "present" } }) as unknown as PlaceRow;

function knownOf(tree: Tree, more: Partial<Known> = {}): Known {
	const levels = new Map<WorkspaceId, Level>();
	const add = (name: string, below: Tree) => {
		const [sessions, places] = [null, "folder"].map((kind) =>
			Object.keys(below).filter((each) => (below[each] === null ? null : "folder") === kind),
		) as [string[], string[]];
		levels.set(id(name), { content: [], sessions: sessions.map(rowOf), places: places.map(rowOf) });
		for (const each of places) add(each, below[each] as Tree);
	};
	add("root", tree);
	return {
		read: (workspace) => levels.get(workspace),
		isOpen: () => true,
		isHome: () => false,
		showsEmpties: () => false,
		hidden: new Set(),
		...more,
	};
}

const say = (lines: readonly Line[]) =>
	lines.map((line) => {
		switch (line.kind) {
			case "row":
				return line.row.name;
			case "main":
				return `# ${line.row.name}${line.bare ? " (bare)" : ""}${line.folds ? "" : " ."}`;
			case "top":
				return `(${line.row.name})`;
			case "sub":
				return `## ${[...line.steps, line.row].map(({ name }) => name).join(" › ")}${line.bare ? " (bare)" : ""}`;
			default:
				return `${line.kind} ${"count" in line ? line.count : ""}`;
		}
	});

const TREE: Tree = {
	loose: null,
	Marketing: { Campaigns: { photos: null }, Press: { radio: null } },
	Kitchen: { bread: null, Recipes: { Cakes: { tart: null } }, Tools: {}, Old: { Older: {} } },
	People: {},
	Attic: { Box: {} },
};

it("gives every main folder a line, and every folder with sessions one, named by its path", () => {
	assert.deepEqual(say(linesOf(id("root"), knownOf(TREE), false)), [
		"loose",
		"# Marketing",
		"## Campaigns",
		"photos",
		"## Press",
		"radio",
		"# Kitchen",
		"bread",
		"## Recipes › Cakes",
		"tart",
		"empties 3",
		"# People (bare) .",
		"# Attic (bare)",
		"## Box (bare)",
	]);
	assert.deepEqual(say(linesOf(id("root"), knownOf(TREE, { showsEmpties: () => true }), false)).slice(10, 14), [
		"empties 3",
		"## Tools (bare)",
		"## Old (bare)",
		"## Old › Older (bare)",
	]);
});

it("leaves out the heading of an only main folder, but not what is in it nor its menu", () => {
	const only = { Bakery: { news: null, Kitchen: { Cakes: { tart: null } }, Tools: {} } };
	const known = knownOf(only, { isOpen: (workspace) => workspace !== "Bakery" });
	assert.deepEqual(say(linesOf(id("root"), known, false)), [
		"news",
		"## Kitchen › Cakes",
		"tart",
		"empties 1",
		"(Bakery)",
	]);
	// What is above it would look like its own.
	for (const lines of [
		linesOf(id("root"), knownOf({ loose: null, ...only }), false),
		linesOf(id("root"), { ...known, hidden: new Set([id("news")]) }, false),
	])
		assert.ok(say(lines).includes("# Bakery"));
	assert.deepEqual(say(linesOf(id("root"), knownOf({ Bakery: {} }), false)), ["# Bakery (bare) ."]);
});

it("knows the folders in a folder that have something in them", () => {
	assert.deepEqual(filledIn(id("Kitchen"), knownOf(TREE).read), ["Cakes"]);
	assert.deepEqual(filledIn(id("Marketing"), knownOf(TREE).read), ["Campaigns", "Press"]);
});

it("folds a main folder with all in it, a folder alone, and starts inside a pin without its line", () => {
	const but = (closed: string) => ({ isOpen: (workspace: WorkspaceId) => workspace !== closed });
	assert.deepEqual(say(linesOf(id("root"), knownOf(TREE, but("Marketing")), false)).slice(1, 3), [
		"# Marketing",
		"# Kitchen",
	]);
	assert.deepEqual(say(linesOf(id("Marketing"), knownOf(TREE, but("Campaigns")), true)), [
		"## Campaigns",
		"## Press",
		"radio",
	]);
});

it("never leaves out a session or a folder: each has a line, or a line that opens it", () => {
	let seed = 7;
	const next = (max: number) => {
		seed = (seed * 48271) % 2147483647;
		return seed % max;
	};
	for (let round = 0; round < 200; round++) {
		let count = 0;
		const all: string[] = [];
		const grow = (depth: number): Tree =>
			Object.fromEntries(
				Array.from({ length: next(4) }, () => {
					const name = `n${count++}`;
					all.push(name);
					return [name, depth === 0 || next(2) === 0 ? null : grow(depth - 1)];
				}),
			);
		const tree = grow(5);
		const keys = new Set<string>();
		for (const line of linesOf(id("root"), knownOf(tree, { showsEmpties: () => true }), false)) {
			assert.ok(!keys.has(line.key), `${line.key} twice`);
			keys.add(line.key);
			if (line.kind === "sub") for (const step of line.steps) keys.add(step.workspace);
		}
		for (const name of all) assert.ok(keys.has(name), `${name} in ${JSON.stringify(tree)}`);
	}
});

it("says so when a folder's sessions are in the Pinned group, or when it can't be read", () => {
	const known = knownOf({ Shop: { hours: null } }, { hidden: new Set([id("hours")]) });
	assert.deepEqual(say(linesOf(id("root"), known, false)), ["# Shop", "elsewhere 1"]);
	const read = (workspace: WorkspaceId) =>
		workspace === "Shop" ? { content: [], sessions: [], places: [], failed: "no" } : known.read(workspace);
	assert.deepEqual(say(linesOf(id("root"), { ...known, read }, false)), ["failed ", "(Shop)"]);
});

it("finds the lines in sight", () => {
	const lines = linesOf(id("root"), knownOf(TREE), false);
	const starts = startsOf(lines, DESKTOP);
	assert.equal(starts.length, lines.length + 1);
	for (const [at, line] of lines.entries()) {
		assert.equal(lineAt(starts, (starts[at] as number) + heightOf(line, DESKTOP) / 2), at);
	}
	assert.equal(lineAt(starts, -5), 0);
	assert.equal(lineAt([0], 3), 0);
});

it("gives a session the same figure for good, and uses them all about equally", () => {
	assert.deepEqual(figureOf("01900000-0000-7000-8000-00000000000a"), { shape: 11, tone: 0, tilt: 3, gaze: 3 });
	const shapes = new Map<number, number>();
	const tones = new Set<number>();
	for (let i = 0; i < 16_000; i++) {
		const { shape, tone } = figureOf(`01900000-0000-7000-8000-${i.toString(16).padStart(12, "0")}`);
		shapes.set(shape, (shapes.get(shape) ?? 0) + 1);
		tones.add(tone);
	}
	assert.equal(shapes.size, SHAPES.length);
	assert.equal(tones.size, TONES);
	for (const count of shapes.values()) assert.ok(count > 850 && count < 1150, String(count));
	assert.ok(SHAPES.every(({ outline }) => /^M[-\d. ]+(C[-\d. ]+)+Z$/.test(outline)));
});

it("takes the colour from the nearest category above", () => {
	const looks = new Map([
		[id("a"), { icon: "x", color: "red" }],
		[id("b"), { icon: "y" }],
	]);
	assert.equal(categoryOf([id("root"), id("a"), id("s")], looks), "a");
	assert.equal(categoryOf([id("a"), id("b"), id("s")], looks), "b");
	assert.equal(categoryOf([id("root"), id("s")], looks), undefined);
});
