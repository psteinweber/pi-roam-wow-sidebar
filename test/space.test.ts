// The spaces in a real browser. Skipped without PI_ROAM_BROWSER_TESTS=1 and CHROMIUM_BIN.
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { WidgetKind } from "@earendil-works/pi-roam/v1/html-widgets";
import { DocumentKind } from "@earendil-works/pi-roam/v1/markdown-documents";
import { makeThing, Things } from "@earendil-works/pi-roam/v1/server";
import { BROWSER_SKIP, owner, PHONE, person } from "@earendil-works/pi-roam/v1/testing";
import { storedIcon } from "../icons.ts";
import type { StoredSpace } from "../own.ts";
import { APP, pinButton, planted, ROW, type World, world } from "./world.ts";

const SEEN = "[data-wow-sidebar-seen]";
const LINES = `[...document.querySelectorAll("${SEEN} [data-wow-sidebar-space] [data-wow-sidebar-line] [data-coding-row-name]")].map((n) => n.textContent)`;
const TITLE = `document.querySelector("${SEEN} [data-wow-sidebar-space-title] h2")?.textContent`;
const WEEK = "space-week";

describe("spaces", { skip: BROWSER_SKIP, timeout: 300_000 }, () => {
	let w: World;
	let p: Awaited<ReturnType<typeof planted>>;
	const at = (name: string) => p.at(name);
	const shows = async (names: readonly string[]) => {
		try {
			await w.wait(`JSON.stringify(${LINES}) === ${JSON.stringify(JSON.stringify(names))}`);
		} catch (error) {
			assert.deepEqual(await w.browser.evaluate(LINES), names);
			throw error;
		}
	};
	const item = (words: string) =>
		`[...document.querySelectorAll("[role=menuitem], [data-coding-menu-sheet] button")].find((i) => i.textContent === "${words}")`;
	const menu = async (selector: string, words: string) => {
		await w.wait(`document.querySelector("[role=menuitem]") === null`);
		await w.click(selector, "right");
		await w.wait(item(words));
		await w.browser.evaluate(`${item(words)}.click()`);
	};
	const choice = (name: string) =>
		`[...document.querySelectorAll("[data-wow-sidebar-choices] button")].find((b) => b.textContent.startsWith("${name}"))`;
	const pick = async (name: string) => {
		await w.wait(choice(name));
		await w.browser.evaluate(`${choice(name)}.click()`);
	};
	const closed = () => w.wait(`document.querySelector("[data-wow-sidebar-choices]") === null`);
	const row = (name: string) => `${SEEN} [data-coding-row="${at(name)}"]`;
	const stored = async (id = WEEK) => (await w.spacesOf()).find((each) => each.id === id) as StoredSpace;
	const own = (...names: string[]) => names.map((name) => ({ workspace: at(name), own: true }));
	const week = async (space: Partial<StoredSpace>) => {
		await w.space([{ id: WEEK, name: "My week", icon: storedIcon("calendar"), ...space }]);
		await w.wait(`document.querySelector('${pinButton(WEEK)}') !== null`);
		await w.click(pinButton(WEEK));
		await w.wait(`${TITLE} === "My week"`);
	};
	const thing = (Kind: typeof DocumentKind | typeof WidgetKind, workspace: WorkspaceId, name: string) =>
		w.server.host.root(
			async (ctx) =>
				(
					await makeThing(
						await ctx.get(Things, {}),
						Kind as typeof DocumentKind,
						{
							workspace,
							name,
							input: (Kind === WidgetKind ? { html: "<p>12</p>" } : {}) as never,
							by: { kind: "person", person: w.me.person },
						},
						ctx,
					)
				).thing,
			context,
		);

	before(async () => {
		w = await world({ viewport: { width: 1000, height: 900, phone: false }, listing: "calm" });
		p = await planted(w, {
			"+Shop": { "Price watcher": 60, "Order desk": 1500, "+Returns": { "Return helper": 90 } },
			"+Studio": { "Bug sorter": 500, "Merge helper": 20 },
			"+Travel": { "Merge helper abroad": 3000, "Trip planner": 2900 },
		});
		await p.icons([
			["Shop", "shop", "green"],
			["Studio", "code", "blue"],
		]);
	});
	after(() => w?.end());
	beforeEach(async () => {
		await w.space([]);
		await w.mute([]);
		await w.pin([at("Studio")]);
		await w.open(APP);
		await w.wait(`document.querySelector('${pinButton(at("Studio"))}') !== null`);
		await w.click(`${ROW} [aria-label='All projects']`);
		await p.unfold();
		await w.wait(`document.querySelector('${row("Bug sorter")}') !== null`);
	});

	it("makes one from the plus, with a name to type, and adds from its own list", async () => {
		await w.click(`${ROW} [data-wow-sidebar-plus]`);
		await w.wait(item("New space"));
		await w.browser.evaluate(`${item("New space")}.click()`);
		const field = `document.querySelector("${SEEN} [data-wow-sidebar-space-title] input")`;
		await w.wait(`document.activeElement === ${field} && ${field}.value === "New space"`);
		await new Promise((done) => setTimeout(done, 300));
		await w.browser.evaluate(`${field}.select()`);
		await w.browser.call("Input.insertText", { text: "My week" });
		await w.browser.enter();
		await w.wait(`${TITLE} === "My week"`);
		const [space] = await w.spacesOf();
		assert.equal(space?.name, "My week");
		// Grey, before the folders.
		const order = await w.browser.evaluate<string[]>(
			`[...document.querySelectorAll("${ROW} [data-wow-sidebar-pin]")].map((e) => e.dataset.wowSidebarPin)`,
		);
		assert.deepEqual(order, [space?.id, at("Studio")]);
		assert.equal(
			await w.browser.evaluate(`document.querySelector('${pinButton(space?.id ?? "")}').dataset.wowSidebarColor`),
			undefined,
		);
		await w.wait(`document.querySelector("${SEEN} [data-wow-sidebar-space] > button") !== null`);
		await w.click(`${SEEN} [data-wow-sidebar-space] > button`);
		await pick("Bug sorter");
		await shows(["Bug sorter"]);
		await pick("Price watcher");
		await shows(["Bug sorter", "Price watcher"]);
		// Once more takes it out.
		await pick("Bug sorter");
		await shows(["Price watcher"]);
		await w.press("Escape", "Escape", 27);
		await closed();
		assert.deepEqual(w.browser.errors, []);
	});

	it("adds a session and a folder from their menus, follows the folder, and takes out without deleting", async () => {
		await week({});
		await w.click(`${ROW} [aria-label='All projects']`);
		await w.wait(`document.querySelector('${row("Merge helper")}')?.checkVisibility() === true`);
		await menu(row("Merge helper"), "Add to space");
		await pick("My week");
		await closed();
		await menu(row("Shop"), "Add to space");
		await pick("My week");
		await closed();
		await w.click(pinButton(WEEK));
		await shows(["Merge helper", "Price watcher", "Order desk", "Return helper"]);
		// No heading for the folder.
		assert.equal(
			await w.browser.evaluate(
				`document.querySelectorAll("${SEEN} [data-wow-sidebar-space] [data-wow-sidebar-line]:not([data-wow-sidebar-line=row])").length`,
			),
			0,
		);
		await w.session(at("Returns"), "Refund clerk");
		await shows(["Merge helper", "Price watcher", "Order desk", "Return helper", "Refund clerk"]);
		await menu(row("Order desk"), "Remove from space");
		await shows(["Merge helper", "Price watcher", "Return helper", "Refund clerk"]);
		await w.browser.reload();
		await shows(["Merge helper", "Price watcher", "Return helper", "Refund clerk"]);
		await w.click(`${ROW} [aria-label='All projects']`);
		await w.wait(`document.querySelector('${row("Order desk")}')?.checkVisibility() === true`);
		assert.deepEqual(w.browser.errors, []);
	});

	it("moves by dragging and by keyboard, and a drag into a message is still a mention", async () => {
		await week({ items: own("Bug sorter", "Price watcher", "Trip planner") });
		await shows(["Bug sorter", "Price watcher", "Trip planner"]);
		const drag = (from: string, to: string, part: number) =>
			w.browser.evaluate(
				`(() => {
					const data = new DataTransfer();
					const a = document.querySelector('${row(from)}');
					const b = document.querySelector(${JSON.stringify(to)});
					const send = (e, type) => { const r = e.getBoundingClientRect(); return e.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data, clientX: r.x + 20, clientY: r.y + r.height * ${part} })); };
					send(a, "dragstart"); send(b, "dragover");
					window.marked = document.querySelector("[data-wow-sidebar-drop]")?.dataset.wowSidebarDrop;
					send(b, "drop"); send(a, "dragend");
				})()`,
			);
		await drag("Trip planner", row("Bug sorter"), 0.2);
		await shows(["Trip planner", "Bug sorter", "Price watcher"]);
		assert.equal(await w.browser.evaluate("window.marked"), "before");
		assert.equal(await w.browser.evaluate(`document.querySelector("[data-wow-sidebar-drop]")`), null);
		await w.browser.evaluate(`document.querySelector('${row("Trip planner")}').focus()`);
		await w.press("ArrowDown", "ArrowDown", 40, 8);
		await shows(["Bug sorter", "Trip planner", "Price watcher"]);
		assert.equal(await w.browser.evaluate(`document.activeElement.dataset.codingRow`), at("Trip planner"));
		assert.deepEqual(
			(await stored()).items.map(({ workspace }) => workspace),
			["Bug sorter", "Trip planner", "Price watcher"].map(at),
		);
		await drag("Bug sorter", "[data-coding-start] [contenteditable=true], [data-coding-start] textarea", 0.5);
		await w.wait(`document.querySelector("[data-coding-start]").textContent.includes("Bug sorter")`);
		await shows(["Bug sorter", "Trip planner", "Price watcher"]);
	});

	it("says which folder an agent is in when pointed at, always for two of the same name, in its folder's colour", async () => {
		const twin = await w.session(at("Shop"), "Merge helper");
		await week({ items: [...own("Merge helper", "Bug sorter"), { workspace: twin, own: true }] });
		await shows(["Merge helper", "Bug sorter", "Merge helper"]);
		const where = (id: string) =>
			`getComputedStyle(document.querySelector('${SEEN} [data-coding-item="${id}"] [data-coding-row-name]'), "::after").content`;
		await w.browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: 700, y: 5 });
		await w.wait(`${where(twin)} === '"Shop"' && ${where(at("Merge helper"))} === '"Studio"'`);
		assert.equal(await w.browser.evaluate(where(at("Bug sorter"))), "none");
		const box = await w.browser.box(row("Bug sorter"));
		await w.browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: box.x + 30, y: box.y + 8 });
		await w.wait(`${where(at("Bug sorter"))} === '"Studio"'`);
		assert.deepEqual(
			await w.browser.evaluate(
				`[...document.querySelectorAll("${SEEN} [data-wow-sidebar-space] [data-wow-sidebar-shape]")].map((s) => s.dataset.wowSidebarColor)`,
			),
			["blue", "blue", "green"],
		);
	});

	it("renames, takes another icon without a colour, asks before it deletes, and leaves the agents", async () => {
		await week({ items: own("Bug sorter") });
		const more = async (words: string) => {
			await w.wait(`document.querySelector("[role=menuitem]") === null`);
			await w.click(`${SEEN} [data-wow-sidebar-space-title] button`);
			await w.wait(item(words));
			await w.browser.evaluate(`${item(words)}.click()`);
		};
		await more("Change icon");
		await w.wait(`document.querySelectorAll("[data-wow-sidebar-icons] section").length > 5`);
		assert.equal(await w.browser.evaluate(`document.querySelector("[data-wow-sidebar-icons] [role=group]")`), null);
		await w.browser.type("[data-wow-sidebar-icons] input", "🦔");
		await w.wait(`document.querySelector('${pinButton(WEEK)}').textContent === "🦔"`);
		await w.wait(`document.querySelector("[data-wow-sidebar-icons]") === null`);
		await more("Rename");
		await w.wait(`document.activeElement.tagName === "INPUT" && document.activeElement.value === "My week"`);
		await new Promise((done) => setTimeout(done, 300));
		await w.browser.evaluate(`document.activeElement.select()`);
		await w.browser.call("Input.insertText", { text: "Today" });
		await w.browser.enter();
		await w.wait(`${TITLE} === "Today"`);
		await more("Delete space");
		const sheet = `document.querySelector("[data-wow-sidebar-delete-space]")`;
		await w.wait(`${sheet} !== null`);
		assert.match(await w.browser.evaluate<string>("document.body.innerText"), /Your agents and folders stay/);
		assert.equal((await w.spacesOf()).length, 1);
		await w.browser.evaluate(
			`[...document.querySelectorAll("button")].find((b) => b.textContent === "Delete space").click()`,
		);
		await w.wait(`document.querySelector('${pinButton(WEEK)}') === null`);
		assert.deepEqual(await w.spacesOf(), []);
		await w.wait(`document.querySelector('${row("Bug sorter")}')?.checkVisibility() === true`);
		assert.deepEqual(w.browser.errors, []);
	});

	it("finds a widget in a session by its name, and lets Pi's switch hide only what a folder brings", async () => {
		await thing(DocumentKind, at("Shop"), "Press contacts");
		await thing(WidgetKind as never, at("Price watcher"), "Orders today");
		await week({ folders: [at("Shop")], items: own("Bug sorter") });
		await w.wait(`${LINES}.includes("Press contacts")`);
		assert.ok(!(await w.browser.evaluate<string[]>(LINES)).includes("Orders today"));
		await w.click(`${SEEN} [data-wow-sidebar-space-title] button`);
		await w.wait(item("Add agents or folders"));
		await w.browser.evaluate(`${item("Add agents or folders")}.click()`);
		await w.wait(`document.activeElement.closest("[data-wow-sidebar-choices]") !== null`);
		await w.browser.call("Input.insertText", { text: "orders" });
		await w.wait(choice("Orders today"));
		assert.match(await w.browser.evaluate<string>(`${choice("Orders today")}.textContent`), /Price watcher/);
		await pick("Orders today");
		await w.wait(`${LINES}.includes("Orders today")`);
		await w.press("Escape", "Escape", 27);
		await closed();
		const tile = `document.querySelector("${SEEN} [data-wow-sidebar-space] [data-wow-sidebar-thing]")`;
		assert.equal(await w.browser.evaluate(`${tile}.dataset.wowSidebarColor`), "green");
		const things = "[data-coding-things-switch]";
		for (const now of ["all", "none"]) {
			await w.click(things);
			await w.wait(`document.querySelector("${things}").dataset.codingThingsSwitch === "${now}"`);
			await w.wait(`${LINES}.includes("Orders today")`);
		}
		await w.wait(`!${LINES}.includes("Press contacts")`);
		await w.click(things);
		await w.wait(`${LINES}.includes("Press contacts")`);
		assert.deepEqual(w.browser.errors, []);
	});

	it("stays when one of its agents is opened, else goes along as with folders", async () => {
		await week({ items: own("Bug sorter", "Trip planner") });
		const open = (name: string) =>
			w.browser.evaluate(
				`(() => { const a = document.createElement("a"); a.href = ${JSON.stringify(w.at(at(name)))}; document.body.append(a); a.click(); a.remove(); })()`,
			);
		const pressed = `document.querySelector("${ROW} [aria-pressed=true]").getAttribute("aria-label")`;
		await open("Trip planner");
		await w.wait(`location.pathname.includes("${at("Trip planner")}")`);
		await w.wait(`document.querySelector('${row("Trip planner")}').ariaCurrent === "page"`);
		assert.equal(await w.browser.evaluate(pressed), "My week");
		await open("Merge helper");
		await w.wait(`${pressed} === "Studio"`);
		await open("Trip planner");
		await w.wait(`${pressed} === "My week"`);
		await open("Price watcher");
		await w.wait(`${pressed} === "All projects"`);
	});

	it("asks in which folder a new session goes, its own first, and has it in the space", async () => {
		await week({ folders: [at("Travel")] });
		await w.wait(`${LINES}.includes("Trip planner")`);
		await w.click(`${SEEN} [data-coding-new]`);
		await w.wait(choice("Studio"));
		assert.match(
			await w.browser.evaluate<string>(`document.querySelector("[data-wow-sidebar-choices] button").textContent`),
			/^Travel/,
		);
		await pick("Studio");
		await w.wait(`location.href.includes("~new/${at("Studio")}")`);
		assert.equal(await w.browser.evaluate(TITLE), "My week");
		// Pi Roam makes the session with the first message; here it is there and opened.
		const made = await w.session(at("Studio"), "Sketch the poster");
		await w.browser.evaluate(
			`(() => { const a = document.createElement("a"); a.href = ${JSON.stringify(w.at(made))}; document.body.append(a); a.click(); a.remove(); })()`,
		);
		await w.wait(`${LINES}.includes("Sketch the poster")`);
		assert.equal(await w.browser.evaluate(TITLE), "My week");
		assert.ok((await stored()).items.some(({ workspace, own: byHand }) => workspace === made && byHand === true));
	});

	it("has the unread dot and mutes as everywhere, and drops what the person can't see until they can", async () => {
		const mine = await world({
			as: (server) => person(server, { name: "Mia" }, context),
			viewport: { width: 1000, height: 900, phone: false },
			listing: "calm",
		});
		try {
			const party = { kind: "person", person: mine.me.person } as const;
			const by = { kind: "person", person: (await owner(mine.server, context)).person } as const;
			const shop = await mine.project("Shop");
			const studio = await mine.project("Studio");
			const [hours, poster] = [await mine.session(shop, "Hours"), await mine.session(studio, "Poster")];
			const role = (workspace: WorkspaceId, is: "editor" | null) =>
				is === null
					? mine.store.unsetRole({ workspace, party } as never, context)
					: mine.store.setRole({ workspace, party, role: is, by, source: by } as never, context);
			await role(shop, "editor");
			await role(studio, "editor");
			const items = [poster, hours].map((workspace) => ({ workspace, own: true }));
			await mine.space([{ id: WEEK, name: "My week", items }]);
			await mine.open(APP);
			await mine.wait(`document.querySelector('${pinButton(WEEK)}') !== null`);
			await mine.click(pinButton(WEEK));
			await mine.wait(`${LINES}.join() === "Poster,Hours"`);
			await mine.click(`${ROW} [aria-label='All projects']`);
			await mine.unread(poster, true, mine.me, Date.now() + 1_000);
			const dot = `document.querySelector('${pinButton(WEEK)} [data-wow-sidebar-unread]') !== null`;
			await mine.wait(dot);
			await mine.mute([{ workspace: studio, muted: true }]);
			await mine.wait(`!(${dot})`);
			await mine.click(pinButton(WEEK));
			await mine.wait(
				`document.querySelector('${SEEN} [data-coding-item="${poster}"] [data-wow-sidebar-shape=asleep]') !== null`,
			);
			assert.equal((await mine.spacesOf())[0]?.items.length, 2);
			assert.deepEqual(mine.browser.errors, []);
			await role(studio, null);
			await mine.wait(`${LINES}.join() === "Hours"`);
			await role(studio, "editor");
			await mine.wait(`${LINES}.join() === "Poster,Hours"`);
			assert.deepEqual(mine.browser.errors, []);
		} finally {
			await mine.end();
		}
	});

	it("works on a phone and in the dark: menus as sheets, and All and Unread never scroll away", async () => {
		await w.space([
			...["Pi", "Coffee", "Ideas"].map((name, i) => ({ id: `space-${i}`, name })),
			{ id: WEEK, name: "My week", items: own("Bug sorter") },
		]);
		await w.pin(["Studio", "Shop", "Travel", "Returns"].map(at));
		await w.browser.colorScheme("dark");
		await w.browser.size(PHONE);
		try {
			await w.browser.reload();
			await w.wait(`document.querySelector("[data-coding-rail-open]") !== null`);
			await w.click("[data-coding-rail-open]");
			await w.wait(`document.querySelector("[data-coding-drawer]")?.getBoundingClientRect().x === 0`);
			await new Promise((done) => setTimeout(done, 400));
			const x = () =>
				w.browser.evaluate<number>(
					`document.querySelector("${ROW} [data-wow-sidebar-unread-switch]").getBoundingClientRect().x`,
				);
			const before = await x();
			await w.browser.evaluate(
				`void (document.querySelector("[data-wow-sidebar-pin]").parentElement.parentElement.scrollLeft = 500)`,
			);
			assert.equal(await x(), before);
			await w.browser.evaluate(`document.querySelector('${pinButton(WEEK)}').click()`);
			await shows(["Bug sorter"]);
			await w.click(`${SEEN} [data-wow-sidebar-space-title] button`);
			await w.wait(item("Add agents or folders"));
			await w.browser.evaluate(`${item("Add agents or folders")}.click()`);
			await pick("Trip planner");
			await shows(["Bug sorter", "Trip planner"]);
			await w.press("Escape", "Escape", 27);
			await closed();
			await w.click(`${SEEN} [data-coding-item="${at("Trip planner")}"] [data-coding-more]`);
			await w.wait(item("Remove from space"));
			await w.browser.evaluate(`${item("Remove from space")}.click()`);
			await shows(["Bug sorter"]);
			assert.deepEqual(w.browser.errors, []);
		} finally {
			await w.browser.colorScheme("light");
			await w.browser.size({ width: 1000, height: 900, phone: false });
		}
	});
});
