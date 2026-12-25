// What a space holds and in which order. Pure.
import assert from "node:assert/strict";
import { it } from "node:test";
import type { ThingId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { ITEMS_MAX, SPACES_MAX } from "../own.ts";
import { detourTo } from "../pin-list.ts";
import {
	entriesOf,
	isIn,
	keyOf,
	movedItem,
	movedSpace,
	type Space,
	type SpacesEdit,
	staysIn,
	withFolder,
	withItem,
	withoutFolder,
	withoutItem,
	withoutSpace,
	withSpace,
} from "../spaces.ts";

const id = (name: string) => name as WorkspaceId;
/** Where everything is: `shop` with `s1`, `s2` and the folder `desk` with `d1`; `studio` with `t1`. */
const PATHS: Readonly<Record<string, readonly string[]>> = {
	s1: ["pi", "shop", "s1"],
	s2: ["pi", "shop", "s2"],
	d1: ["pi", "shop", "desk", "d1"],
	t1: ["pi", "studio", "t1"],
	shop: ["pi", "shop"],
	desk: ["pi", "shop", "desk"],
};
const pathOf = (name: string) => PATHS[name]?.map(id);
const sessions = (names: readonly string[]) =>
	names.map((name) => ({ workspace: id(name), path: pathOf(name) as readonly WorkspaceId[] }));
const doc = { workspace: id("shop"), thing: "doc" as ThingId };
const made = (...edits: SpacesEdit[]): Space =>
	edits.reduce((spaces, edit) => edit(spaces), withSpace("space-1", "My week")([]))[0] as Space;
const shows = (space: Space, seen: readonly string[] = ["s1", "s2", "d1", "t1"]) =>
	entriesOf(space, sessions(seen), [{ ...doc, path: [id("pi"), id("shop")] }], (workspace) =>
		seen.includes(workspace) || ["shop", "desk"].includes(workspace) ? pathOf(workspace) : undefined,
	).map(keyOf);

it("brings a folder's sessions, at any depth and new ones last, without what was taken out", () => {
	const space = made(withFolder("space-1", id("shop"), [id("s2"), id("s1")]));
	assert.deepEqual(shows(space), ["s2", "s1", "d1", "shop doc"]);
	const less = withoutItem("space-1", { workspace: id("s1") }, sessions(["s1"])[0]?.path ?? [])([space])[0] as Space;
	assert.deepEqual(shows(less), ["s2", "d1", "shop doc"]);
	assert.ok(!isIn(less, { workspace: id("s1") }, pathOf("s1") ?? []));
	// By hand it is back, at the end, and stays without the folder.
	const back = withItem("space-1", { workspace: id("s1") })([less])[0] as Space;
	assert.deepEqual(shows(back), ["s2", "s1", "d1", "shop doc"]);
	assert.deepEqual(shows(withoutFolder("space-1", id("shop"))([back])[0] as Space), ["s1"]);
});

it("doesn't show what the person can't see, and has it back at its place", () => {
	const space = made(withItem("space-1", { workspace: id("t1") }), withItem("space-1", { workspace: id("s1") }));
	assert.deepEqual(shows(space, ["s1"]), ["s1"]);
	assert.deepEqual(shows(space), ["t1", "s1"]);
	// Moved meanwhile, the hidden one keeps its place among the others.
	const three = withItem("space-1", { workspace: id("s2") })([space]);
	const shown = [{ workspace: id("s1") }, { workspace: id("s2") }];
	assert.deepEqual(shows(movedItem("space-1", "s2", 0, shown)(three)[0] as Space), ["t1", "s2", "s1"]);
});

it("moves within the order, also what a folder brings and nobody placed yet", () => {
	const space = made(withFolder("space-1", id("shop"), [id("s1")]));
	const entries = entriesOf(space, sessions(["s1", "s2", "d1"]), [], pathOf as never);
	assert.deepEqual(entries.map(keyOf), ["s1", "d1", "s2"]);
	const moved = movedItem("space-1", "s2", 0, entries)([space])[0] as Space;
	assert.deepEqual(entriesOf(moved, sessions(["s1", "s2", "d1"]), [], pathOf as never).map(keyOf), ["s2", "s1", "d1"]);
	assert.deepEqual(movedItem("space-1", "s2", 9, entries)([space])[0], space);
});

it("stays bounded, keeps what was put there by hand, and leaves the other spaces alone", () => {
	const many = Array.from({ length: ITEMS_MAX + 40 }, (_, i) => id(`x${i}`));
	const space = made(withItem("space-1", { workspace: id("t1") }), withFolder("space-1", id("shop"), many));
	assert.equal(space.items.length, ITEMS_MAX);
	assert.deepEqual(space.items[0], { workspace: "t1", own: true });
	let all: readonly Space[] = [];
	for (let i = 0; i < SPACES_MAX + 3; i++) all = withSpace(`space-${i}`, "A")(all);
	assert.equal(all.length, SPACES_MAX);
	assert.deepEqual(
		movedSpace(
			0,
			2,
		)(all)
			.slice(0, 3)
			.map((each) => each.id),
		["space-1", "space-2", "space-0"],
	);
	assert.equal(withoutSpace("space-3")(all).length, SPACES_MAX - 1);
});

it("keeps the sidebar in a space when what is opened is in there, else goes as with pins", () => {
	const space = made(withItem("space-1", doc), withItem("space-1", { workspace: id("t1") }));
	const has = (view: WorkspaceId, path: readonly WorkspaceId[]) =>
		view === space.id ? staysIn(space, path) : path.includes(view);
	const go = (name: string) => {
		const path = pathOf(name) ?? [];
		return detourTo(path, id(space.id), undefined, [id("shop")], (view) => has(view, path));
	};
	assert.equal(go("t1"), undefined);
	assert.equal(go("shop"), undefined);
	assert.deepEqual(go("s1"), { view: "shop" });
});
