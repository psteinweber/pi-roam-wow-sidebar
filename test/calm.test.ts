// The calm list in a real browser: how it looks, folds, menus, what comes and goes, and that nothing of Pi Roam's own
// handling is lost. Skipped without PI_ROAM_BROWSER_TESTS=1 and CHROMIUM_BIN.
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { DocumentKind } from "@earendil-works/pi-roam/v1/markdown-documents";
import { makeThing, Things } from "@earendil-works/pi-roam/v1/server";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { BROWSER_SKIP, owner, PHONE, person } from "@earendil-works/pi-roam/v1/testing";
import { DESKTOP, PHONE as PHONE_HEIGHTS } from "../list.ts";
import { APP, pinButton, planted, ROW, type World, world } from "./world.ts";

const SEEN = "[data-wow-sidebar-seen]";
/** The lines from the top, headings with a mark. */
const LINES = `[...document.querySelectorAll("${SEEN} [data-wow-sidebar-line]")].map((l) => ({ main: "# ", sub: "## " }[l.dataset.wowSidebarLine] ?? "") + ([...l.querySelectorAll("[data-coding-row-name], [data-coding-inert] > :last-child")].map((n) => n.textContent).join(" › ") || l.textContent))`;
const TREE = {
	"+Garden": { "+Beds": { "Plant tulips": 10, "Buy soil": 90 }, "+Shed": { "Fix the roof": 200 } },
	"+Kitchen": {
		"Bake bread": 5,
		"+Recipes": { "+Cakes": { "Lemon tart": 40 } },
		"+Suppliers": { "Order flour": 300 },
		"+Tools": {},
	},
	"+Move": { "+Plans": { "Compare vans": 60 } },
	"+People": {},
} as const;
const ALL = [
	"# Garden",
	"## Beds",
	"Plant tulips",
	"Buy soil",
	"## Shed",
	"Fix the roof",
	"# Kitchen",
	"Bake bread",
	"## Recipes › Cakes",
	"Lemon tart",
	"## Suppliers",
	"Order flour",
	"1 empty folder",
	"# Move",
	"## Plans",
	"Compare vans",
	"# People",
];

describe("the calm list", { skip: BROWSER_SKIP, timeout: 300_000 }, () => {
	let w: World;
	let p: Awaited<ReturnType<typeof planted>>;
	const line = (name: string) => `${SEEN} [data-wow-sidebar-line][data-coding-item="${p.at(name)}"]`;
	const row = (name: string) => `${line(name)} [data-coding-row="${p.at(name)}"]`;
	const fold = (name: string) => `${SEEN} [data-wow-sidebar-fold="${p.at(name)}"]`;
	const lines = () => w.browser.evaluate<string[]>(LINES);
	const showsLines = async (want: readonly string[]) => {
		try {
			await w.wait(`JSON.stringify(${LINES}) === ${JSON.stringify(JSON.stringify(want))}`);
		} catch (error) {
			assert.deepEqual(await lines(), want);
			throw error;
		}
	};
	const without = (...names: string[]) => ALL.filter((name) => !names.includes(name));
	const box = (selector: string) =>
		w.browser.evaluate<{ x: number; y: number; width: number; height: number }>(
			`(() => { const { x, y, width, height } = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x, y, width, height }; })()`,
		);
	const away = () => w.browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: 700, y: 5 });
	const menuItem = (words: string) =>
		`[...document.querySelectorAll("[role=menuitem]")].find((i) => i.textContent === "${words}")`;
	const noMenu = () => w.wait(`document.querySelector("[role=menuitem]") === null`);
	const openAll = async () => {
		for (const name of ["Garden", "Kitchen", "Move"]) {
			await w.wait(`document.querySelector('${fold(name)}') !== null`);
			await w.browser.evaluate(
				`document.querySelector('${fold(name)}').ariaExpanded === "false" && document.querySelector('${fold(name)}').click()`,
			);
		}
	};

	before(async () => {
		w = await world({ viewport: { width: 1000, height: 1200, phone: false }, listing: "calm" });
		p = await planted(w, TREE);
	});
	after(() => w?.end());
	beforeEach(async () => {
		await w.look([]);
		await p.icons([
			["Kitchen", "food", "orange"],
			["Garden", "nature", "green"],
			["Suppliers", "shop", "blue"],
		]);
		await w.mute([]);
		await w.pin([p.at("Kitchen"), p.at("Garden")]);
		await w.open(APP);
		await w.wait(`document.querySelector('${pinButton(p.at("Garden"))}') !== null`);
		await w.click(`${ROW} [aria-label='All projects']`);
		await openAll();
		// Some cases add main folders of their own: these stay the first.
		await w.wait(
			`JSON.stringify(${LINES}.slice(0, ${ALL.length - 1})) === ${JSON.stringify(JSON.stringify(ALL.slice(0, -1)))}`,
		);
	});

	it("has one kind of heading, low and small, from where the shapes start, and even lines", async () => {
		await away();
		const found = await w.browser.evaluate<
			{
				kind: string;
				x: number;
				size: string;
				weight: string;
				color: string;
				height: number;
				above: number;
				below: number;
			}[]
		>(
			`[...document.querySelectorAll("${SEEN} [data-wow-sidebar-line]")].map((l, i, all) => {
				const names = [...l.querySelectorAll("[data-coding-row-name]")];
				const range = document.createRange();
				range.selectNodeContents(names[0] ?? l.querySelector("button"));
				const name = range.getBoundingClientRect();
				const style = getComputedStyle(names.at(-1) ?? l.querySelector("button"));
				const { kind = l.dataset.wowSidebarLine } = {};
				const top = all[i - 1]?.getBoundingClientRect();
				const next = all[i + 1]?.getBoundingClientRect();
				const start = (e, r) => (e.dataset.wowSidebarLine === "row" ? r.top : r.top - 5);
				return { kind, x: name.x, size: style.fontSize, weight: style.fontWeight, color: style.color, height: next ? start(all[i + 1], next) - start(l, l.getBoundingClientRect()) : 0, above: top ? name.top - top.bottom : 0, below: next ? next.top - name.bottom : 0 };
			})`,
		);
		const headings = found.filter(({ kind }) => kind !== "row");
		const shapes = await w.browser.evaluate<number[]>(
			`[...document.querySelectorAll("${SEEN} [data-wow-sidebar-line] [data-wow-sidebar-shape]")].map((e) => e.getBoundingClientRect().x)`,
		);
		assert.equal(new Set(shapes).size, 1);
		assert.deepEqual([...new Set(headings.map(({ x }) => Math.round(x)))], [Math.round((shapes[0] as number) + 2)]);
		assert.deepEqual([...new Set(headings.map(({ size, weight }) => `${size} ${weight}`))], ["12px 400"]);
		assert.equal(new Set(headings.filter(({ kind }) => kind !== "empties").map(({ color }) => color)).size, 2);
		assert.equal(
			await w.browser.evaluate(
				`document.querySelectorAll("${SEEN} [data-wow-sidebar-line] :is([data-wow-sidebar-place], [data-wow-sidebar-line] > svg)").length`,
			),
			0,
		);
		for (const { kind, height } of found.slice(0, -1))
			assert.equal(height, (kind === "row" ? DESKTOP.row : DESKTOP.heading) * 16, kind);
		// It sticks to its sessions.
		for (const [at, { kind, above, below }] of found.entries())
			if (kind === "sub" && found[at - 1]?.kind === "row" && found[at + 1]?.kind === "row")
				assert.ok(above - below >= 4, `${above} above, ${below} below`);
	});

	it("folds by a press on the name, opens a folder from its menu, and folds all in one from its menu", async () => {
		const where = await w.browser.evaluate(`location.href`);
		await w.click(`${row("Beds")} [data-coding-row-name]`);
		const folded = without("Plant tulips", "Buy soil");
		await showsLines(folded);
		assert.equal(await w.browser.evaluate(`location.href`), where);
		await away();
		const width = (name: string) => box(fold(name)).then((found) => found.width);
		await w.wait(`document.querySelector('${fold("Beds")}').getBoundingClientRect().width > 10`);
		assert.equal(await width("Shed"), 0);
		await w.browser.evaluate(`document.querySelector('${row("Beds")}').focus()`);
		await w.browser.enter();
		await showsLines(ALL);
		// Of the folder between: its name's menu has all below it.
		const pick = async (words: string) => {
			await w.wait(menuItem(words));
			await w.browser.evaluate(`${menuItem(words)}.click()`);
			await noMenu();
		};
		// The menu stays in reach while the pointer is on the fold or the plus.
		const at = await box(line("Shed"));
		await w.browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: at.x + 90, y: at.y + 12 });
		for (const part of ["fold", "new"]) {
			const { x, y, width, height } = await box(`${line("Shed")} [data-wow-sidebar-${part}]`);
			await w.browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: x + width / 2, y: y + height / 2 });
			await w.wait(
				`getComputedStyle(document.querySelector('${line("Shed")} [data-coding-more]').parentElement).opacity === "1"`,
			);
		}
		await w.click(row("Kitchen"), "right");
		await pick("Fold all inside");
		await showsLines(without("Lemon tart", "Order flour"));
		await w.click(row("Kitchen"), "right");
		await pick("Unfold all inside");
		await showsLines(ALL);
		await w.click(`${SEEN} [data-wow-sidebar-step="${p.at("Recipes")}"] [data-coding-row-name]`);
		await pick("Fold all inside");
		await showsLines(without("Lemon tart"));
		await w.click(row("Cakes"));
		await showsLines(ALL);
		await w.click(row("Shed"), "right");
		await pick("Open");
		await w.wait(`location.href.includes("${p.at("Shed")}")`);
	});

	it("starts with the sessions of an only main folder, and keeps its menu", async () => {
		const own = await world({ viewport: { width: 1000, height: 900, phone: false }, listing: "calm" });
		try {
			const bakery = await own.project("Bakery");
			await own.session(bakery, "Weekly plan");
			const kitchen = await own.project("Kitchen", bakery);
			await own.session(kitchen, "Bake bread");
			await own.open(APP);
			const want = ["Weekly plan", "## Kitchen", "Bake bread", "Bakery"];
			await own.wait(`JSON.stringify(${LINES}) === ${JSON.stringify(JSON.stringify(want))}`);
			await own.click(`${SEEN} [data-coding-row="${bakery}"]`, "right");
			await own.wait(menuItem("Choose icon"));
			await own.press("Escape", "Escape", 27);
			await own.wait(`document.querySelector("[role=menuitem]") === null`);
			// With a second one, both have their heading.
			await own.project("Shop");
			await own.wait(`${LINES}.includes("# Bakery") && ${LINES}.includes("# Shop")`);
			assert.deepEqual(own.browser.errors, []);
		} finally {
			await own.end();
		}
	});

	it("draws a shape in the colour of the nearest category, grey without one, and changes it at once", async () => {
		const color = (name: string) =>
			`(document.querySelector('${line(name)} [data-wow-sidebar-shape]')?.dataset.wowSidebarColor ?? "none")`;
		for (const [name, want] of [
			["Bake bread", "orange"],
			["Lemon tart", "orange"],
			["Order flour", "blue"],
			["Compare vans", "none"],
		] as const)
			await w.wait(`${color(name)} === "${want}"`);
		const outline = `document.querySelector('${line("Bake bread")} [data-wow-sidebar-shape] path').getAttribute("d")`;
		const before = await w.browser.evaluate(outline);
		await p.icons([["Move", "home", "pink"]]);
		await w.wait(`${color("Compare vans")} === "pink" && ${color("Bake bread")} === "none"`);
		await w.browser.reload();
		await w.wait(`document.querySelector('${line("Bake bread")} [data-wow-sidebar-shape]') !== null`);
		assert.equal(await w.browser.evaluate(outline), before);
	});

	it("shuts the eyes of what is muted, with a bell on what the person muted", async () => {
		const eyes = (name: string) =>
			`document.querySelector('${line(name)} [data-wow-sidebar-shape]').dataset.wowSidebarShape`;
		await w.mute([{ workspace: p.at("Garden"), muted: true }]);
		await w.wait(`${eyes("Plant tulips")} === "asleep" && ${eyes("Bake bread")} === "awake"`);
		assert.equal(
			await w.browser.evaluate(
				`[...document.querySelectorAll("${SEEN} [data-wow-sidebar-muted]")].map((b) => b.closest("[data-coding-item]").dataset.codingItem).join()`,
			),
			p.at("Garden"),
		);
		await w.unread(p.at("Plant tulips"), true, w.me, Date.now() + 1_000);
		await new Promise((done) => setTimeout(done, 400));
		assert.equal(
			await w.browser.evaluate(`document.querySelector('${line("Plant tulips")} [data-session-mark]')`),
			null,
		);
		await w.unread(p.at("Plant tulips"), false, w.me, Date.now() + 1_000);
	});

	it("draws shapes unless the person chooses pixel bots, and changes them at once", async () => {
		const icon = (name: string) => `document.querySelector('${line(name)} [data-wow-sidebar-shape]')`;
		const count = (which: string) => `document.querySelectorAll("${SEEN} ${which}").length`;
		const before = await w.browser.evaluate(`${icon("Bake bread")}.outerHTML`);
		assert.equal(await w.browser.evaluate(count("[data-wow-sidebar-pixels]")), 0);
		await w.mute([{ workspace: p.at("Garden"), muted: true }]);
		await w.figures("pixels");
		await w.wait(`${count("[data-wow-sidebar-pixels]")} === 7 && ${count("[data-tone]")} === 0`);
		const look = await w.browser.evaluate<string[]>(
			`(() => { const i = ${icon("Bake bread")}; return [i.dataset.wowSidebarColor, i.dataset.wowSidebarShape, ${icon("Plant tulips")}.dataset.wowSidebarShape, i.children.length, i.getBoundingClientRect().width].map(String); })()`,
		);
		assert.deepEqual(look, ["orange", "awake", "asleep", "2", "28"]);
		await w.browser.evaluate(
			`void (location.href += (location.search === "" ? "?" : "&") + "modal=pi.chrome.me/preferences")`,
		);
		const choice = `document.querySelector("[data-preference-choice='wow.sidebar.figures']")`;
		await w.wait(`${choice}?.textContent.includes("Pixel bots")`);
		await w.figures("shapes");
		await w.wait(`${count("[data-wow-sidebar-pixels]")} === 0`);
		assert.equal(await w.browser.evaluate(`${icon("Bake bread")}.outerHTML`), before);
		assert.deepEqual(w.browser.errors, []);
	});

	it("folds a main folder with all in it, brings its folders back as they were, and shows a dot on a folded one", async () => {
		await w.click(row("Beds"));
		const folded = without("Plant tulips", "Buy soil");
		await showsLines(folded);
		await w.click(row("Garden"));
		await showsLines(ALL.filter((_, at) => at === 0 || at > 5));
		const dot = `[...document.querySelectorAll("${SEEN} [data-wow-sidebar-unread-inside]")].map((d) => d.closest("[data-coding-item]").dataset.codingItem).join()`;
		await w.unread(p.at("Plant tulips"), true, w.me, Date.now() + 2_000);
		await w.wait(`${dot} === "${p.at("Garden")}"`);
		await w.click(row("Garden"));
		await showsLines(folded);
		await w.wait(`${dot} === "${p.at("Beds")}"`);
		await w.browser.reload();
		await showsLines(folded);
		await w.browser.evaluate(`document.querySelector('${fold("Beds")}').focus()`);
		await w.browser.enter();
		await showsLines(ALL);
		await w.wait(`${dot} === ""`);
		await w.unread(p.at("Plant tulips"), false, w.me, Date.now() + 2_000);
	});

	it("opens the menu of a folder, of a folder between, and shows the empty ones", async () => {
		await w.click(row("Beds"), "right");
		await w.wait(menuItem("Choose icon"));
		assert.deepEqual(
			await w.browser.evaluate(
				`${JSON.stringify(["Pin to sidebar", "Choose icon", "Mute", "Rename"])}.filter((w) => ![...document.querySelectorAll("[role=menuitem]")].some((i) => i.textContent.startsWith(w)))`,
			),
			[],
		);
		await w.press("Escape", "Escape", 27);
		await noMenu();
		const step = `${SEEN} [data-wow-sidebar-step="${p.at("Recipes")}"]`;
		const where = await w.browser.evaluate(`location.href`);
		await w.click(`${step} [data-coding-row-name]`);
		await w.wait(menuItem("Pin to sidebar"));
		assert.equal(await w.browser.evaluate(`location.href`), where);
		await w.browser.evaluate(`${menuItem("Mute")}.click()`);
		await w.wait(`document.querySelector('${line("Lemon tart")} [data-wow-sidebar-shape=asleep]') !== null`);
		assert.deepEqual(await w.mutesOf(), [{ workspace: p.at("Recipes"), muted: true }]);
		await noMenu();
		await w.click(`${SEEN} [data-wow-sidebar-empties]`);
		const open = ALL.toSpliced(13, 0, "## Tools");
		await showsLines(open);
		await w.click(row("Tools"), "right");
		await w.wait(menuItem("Choose icon"));
		await w.press("Escape", "Escape", 27);
		await noMenu();
		await w.click(`${SEEN} [data-wow-sidebar-empties]`);
		await showsLines(ALL);
	});

	it("starts a new session in the folder whose plus is pressed", async () => {
		for (const name of ["Garden", "Beds"]) {
			const { x, y, height } = await box(line(name));
			await w.browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: x + 80, y: y + height / 2 });
			const plus = `${SEEN} [data-wow-sidebar-new="${p.at(name)}"]`;
			await w.wait(`getComputedStyle(document.querySelector('${plus}')).opacity === "1"`);
			await w.click(plus);
			await w.wait(`location.href.includes("~new/${p.at(name)}")`);
			await w.wait(`document.querySelector("[data-coding-start]")?.textContent.includes("${name}")`);
		}
	});

	it("shows what is made, renamed, moved, archived and answered at once", async () => {
		const made = await w.session(p.at("Tools"), "Sharpen knives");
		await showsLines(ALL.toSpliced(12, 1, "## Tools", "Sharpen knives"));
		await w.unread(p.at("Buy soil"), true, w.me, Date.now() + 5_000);
		await w.wait(`${LINES}.indexOf("Buy soil") < ${LINES}.indexOf("Plant tulips")`);
		await w.wait(`document.querySelector('${line("Buy soil")} [data-session-mark=unread]') !== null`);
		await w.unread(p.at("Buy soil"), false, w.me, Date.now() + 5_000);
		await w.unread(p.at("Plant tulips"), false, w.me, Date.now() + 6_000);
		await w.wait(`${LINES}.indexOf("Plant tulips") < ${LINES}.indexOf("Buy soil")`);
		for (const attention of ["working", "failed"]) {
			await w.store.setFacts({ row: made, kind: SessionWorkspace.name, attention } as never, context);
			await w.wait(
				`document.querySelector('${SEEN} [data-coding-item="${made}"] [data-session-mark=${attention}]') !== null`,
			);
		}
		// Rename in place, by a double click, as in the tree.
		const name = `${SEEN} [data-coding-item="${made}"] [data-coding-row-name]`;
		const at = await box(name);
		for (const clickCount of [1, 2])
			for (const type of ["mousePressed", "mouseReleased"])
				await w.browser.call("Input.dispatchMouseEvent", {
					type,
					x: at.x + 20,
					y: at.y + 10,
					button: "left",
					clickCount,
				});
		await w.wait(`document.activeElement.tagName === "INPUT" && document.activeElement.value === "Sharpen knives"`);
		await w.browser.evaluate(`document.activeElement.select()`);
		await w.browser.call("Input.insertText", { text: "Sharpen all knives" });
		await w.browser.enter();
		await showsLines(ALL.toSpliced(12, 1, "## Tools", "Sharpen all knives"));
		assert.equal(
			await w.browser.evaluate(`document.querySelector('${SEEN} [data-coding-row="${made}"]').ariaCurrent`),
			"page",
		);
		await w.wait(`document.querySelector("${SEEN} input") === null`);
		// Archive: gone here, and in Pi Roam's own Archive below the list.
		await w.browser.evaluate(
			`document.querySelector('${SEEN} [data-coding-row="${made}"]').dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, clientX: 60, clientY: 500 }))`,
		);
		await w.wait(menuItem("Archive"));
		await w.browser.evaluate(`${menuItem("Archive")}.click()`);
		await showsLines(ALL);
		await w.click(`${SEEN} [data-coding-archive-fold]`);
		await w.wait(
			`document.querySelector("${SEEN} [data-coding-archived]")?.textContent.includes("Sharpen all knives")`,
		);
		await w.click(`${SEEN} [data-coding-archive-fold]`);
		assert.deepEqual(w.browser.errors, []);
	});

	it("renames a folder in place, and drags a session and a folder into a message", async () => {
		for (const [from, to] of [
			["Shed", "Old shed"],
			["Old shed", "Shed"],
		] as const) {
			await noMenu();
			await w.click(row("Shed"), "right");
			await w.wait(menuItem("Rename"));
			await w.browser.evaluate(`${menuItem("Rename")}.click()`);
			await w.wait(`document.activeElement.value === "${from}"`);
			assert.equal(await w.browser.evaluate(`document.querySelector('${fold("Shed")}').checkVisibility()`), false);
			await w.browser.evaluate(`document.activeElement.select()`);
			await w.browser.call("Input.insertText", { text: to });
			await w.browser.enter();
			await showsLines(ALL.with(4, `## ${to}`));
			await w.wait(`document.querySelector("${SEEN} input") === null`);
		}
		for (const name of ["Lemon tart", "Garden"]) {
			await w.browser.evaluate(
				`(() => {
					const data = new DataTransfer();
					const send = (to, type) => { const { x, y, width, height } = to.getBoundingClientRect(); return to.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data, clientX: x + width / 2, clientY: y + height / 2 })); };
					const from = document.querySelector('${row(name)}');
					const to = document.querySelector("[data-coding-start] [contenteditable=true], [data-coding-start] textarea");
					send(from, "dragstart"); send(to, "dragenter"); send(to, "dragover"); send(to, "drop"); send(from, "dragend");
				})()`,
			);
			await w.wait(`document.querySelector("[data-coding-start]").textContent.includes("${name}")`);
		}
	});

	it("opens the form of a new project in a folder from its menu", async () => {
		const at = await box(line("Shed"));
		await w.browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: at.x + 90, y: at.y + 12 });
		await w.click(`${line("Shed")} [data-coding-more]`);
		await w.wait(menuItem("New project inside"));
		await w.browser.evaluate(`${menuItem("New project inside")}.click()`);
		await w.wait(
			`document.querySelector('[data-things-add-thing="${p.at("Shed")}"]')?.textContent.includes("Folder")`,
		);
		await w.press("Escape", "Escape", 27);
		await w.wait(`document.querySelector("[data-things-add-thing]") === null`);
	});

	it("is the same list in a pin, without the pin's own line, and the same rows in Unread", async () => {
		await w.click(pinButton(p.at("Kitchen")));
		await showsLines(ALL.slice(7, 13));
		assert.equal(await w.title(), "Kitchen");
		// Its own line is a heading as the others: no icon, not bold, as high, and with a plus and a menu.
		const title = `${SEEN} [data-wow-sidebar-title]`;
		const looks = (of: string) =>
			w.browser.evaluate<unknown[]>(
				`(() => { const l = document.querySelector('${of}'); const n = l.querySelector("[data-coding-row-name]"); const s = getComputedStyle(n); return [l.offsetHeight, n.getBoundingClientRect().x, s.fontSize, s.fontWeight, s.color, l.querySelectorAll("[data-wow-sidebar-place]").length]; })()`,
			);
		// The view slides in.
		await w.wait(
			`document.getAnimations().every((a) => !(a.timeline instanceof DocumentTimeline) || a.playState !== "running")`,
		);
		assert.deepEqual(
			await looks(title),
			await looks(`${SEEN} [data-wow-sidebar-line="sub"]:not([data-bare], :has([data-wow-sidebar-step]))`),
		);
		const first = await box(`${SEEN} [data-wow-sidebar-line]`);
		const own = await box(title);
		assert.ok(Math.abs(first.y - own.y - own.height + 1) <= 1, JSON.stringify([own, first]));
		if (process.env.PI_ROAM_SHOTS) await w.shot("pin-title", 304);
		await w.browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: own.x + 60, y: own.y + 12 });
		await w.wait(
			`["[data-wow-sidebar-new]", "[data-coding-more]"].every((e) => document.querySelector('${title}').querySelector(e)?.checkVisibility({ opacityProperty: true }))`,
		);
		if (process.env.PI_ROAM_SHOTS) await w.shot("pin-title-hover", 304);
		await away();
		await w.unread(p.at("Lemon tart"), true, w.me, Date.now() + 7_000);
		await w.click("[data-wow-sidebar-unread-switch]");
		await w.wait(
			`document.querySelector("${SEEN} [data-wow-sidebar-unread-item] [data-wow-sidebar-shape]") !== null`,
		);
		assert.equal(
			await w.browser.evaluate(
				`document.querySelector("${SEEN} [data-wow-sidebar-unread-item] [data-wow-sidebar-shape]").dataset.wowSidebarColor`,
			),
			"orange",
		);
		await w.unread(p.at("Lemon tart"), false, w.me, Date.now() + 7_000);
		await w.click(`${ROW} [aria-label='All projects']`);
		await showsLines(ALL);
		// Each view starts with one small title, all in the same place.
		await w.space([{ id: "space-week", name: "My week", items: [{ workspace: p.at("Lemon tart"), own: true }] }]);
		await w.wait(`document.querySelector('${pinButton("space-week")}') !== null`);
		const places: unknown[] = [];
		for (const [name, button, title] of [
			["all", `${ROW} [aria-label='All projects']`, "[data-wow-sidebar-view-title]"],
			["unread", "[data-wow-sidebar-unread-switch]", "[data-wow-sidebar-view-title]"],
			["pin", pinButton(p.at("Kitchen")), "[data-wow-sidebar-title] [data-coding-row-name]"],
			["space", pinButton("space-week"), "[data-wow-sidebar-space-title] h2"],
		] as const) {
			await w.click(button);
			await w.wait(`document.querySelector("${SEEN} ${title}") !== null`);
			await away();
			await w.wait(
				`document.getAnimations().every((a) => !(a.timeline instanceof DocumentTimeline) || a.playState !== "running")`,
			);
			if (process.env.PI_ROAM_SHOTS) await w.shot(`title-${name}`, 304);
			places.push(
				await w.browser.evaluate(
					`(() => { const e = document.querySelector("${SEEN} ${title}"); const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); const s = getComputedStyle(e); return [Math.round(b.x), Math.round(b.y + b.height / 2), s.fontSize, s.fontWeight, s.color]; })()`,
				),
			);
		}
		assert.deepEqual(places[0], places[2]);
		assert.deepEqual(places[1], places[2]);
		assert.deepEqual(places[3], places[2]);
		await w.space([]);
		await w.click(`${ROW} [aria-label='All projects']`);
		await showsLines(ALL);
	});

	it("keeps Pi Roam's own pinned sessions above the list, and says where they are", async () => {
		await w.click(row("Fix the roof"), "right");
		await w.wait(menuItem("Pin"));
		await w.browser.evaluate(`${menuItem("Pin")}.click()`);
		await w.wait(
			`document.querySelector("${SEEN} [data-coding-pinned] [data-wow-sidebar-shape]")?.checkVisibility() === true`,
		);
		await showsLines(ALL.with(5, "1 is in Pinned"));
		await noMenu();
		await w.click(`${SEEN} [data-coding-pinned] [data-coding-row]`, "right");
		await w.wait(menuItem("Unpin"));
		await w.browser.evaluate(`${menuItem("Unpin")}.click()`);
		await showsLines(ALL);
	});

	it("shows documents and who else has access, keeps the list with all things, and follows a move", async () => {
		const by = { kind: "person", person: w.me.person } as const;
		await w.server.host.root(async (ctx) => {
			const things = await ctx.get(Things, {});
			await makeThing(
				things,
				DocumentKind,
				{ workspace: p.at("Beds"), name: "Seed list", input: {} as never, by },
				ctx,
			);
		}, context);
		const with_ = ALL.toSpliced(2, 0, "Seed list");
		await showsLines(with_);
		// On a tile in the folder's colour, as big as the shapes and in their column.
		const tile = `${SEEN} [data-wow-sidebar-line] [data-wow-sidebar-thing]`;
		assert.equal(await w.browser.evaluate(`document.querySelector("${tile}").dataset.wowSidebarColor`), "green");
		const [thing, shape] = [await box(tile), await box(`${line("Plant tulips")} [data-wow-sidebar-shape]`)];
		assert.ok(
			Math.abs(thing.x + thing.width / 2 - (shape.x + shape.width / 2)) < 0.6,
			JSON.stringify([thing, shape]),
		);
		assert.ok(thing.width >= 24 && thing.width <= 25);
		const mia = await person(w.server, { name: "Mia" }, context);
		const party = { kind: "person", person: mia.person } as const;
		for (const name of ["Kitchen", "Suppliers", "Order flour"])
			await w.store.setRole({ workspace: p.at(name), party, role: "viewer", by, source: by } as never, context);
		for (const name of ["Kitchen", "Suppliers", "Order flour"])
			await w.wait(`document.querySelector('${line(name)} [data-coding-access]')?.checkVisibility() === true`);
		// The foot's switch: content, then all, then none.
		const things = "[data-coding-things-switch]";
		await w.click(things);
		await w.wait(`document.querySelector("${things}").dataset.codingThingsSwitch === "all"`);
		await w.wait(`document.querySelector("${SEEN} [data-wow-sidebar-line=setting]") !== null`);
		await w.click(things);
		await showsLines(ALL);
		await w.click(things);
		await showsLines(with_);
		const move = (parent: string, to: string) =>
			w.store.moveWorkspace(
				{ parent: p.at(parent), workspace: p.at("Suppliers"), to: p.at(to), caller: by } as never,
				context,
			);
		// Suppliers with its session goes from one main folder to another.
		await move("Kitchen", "Move");
		await showsLines([
			...with_.slice(0, 11),
			"1 empty folder",
			"# Move",
			"## Plans",
			"Compare vans",
			"## Suppliers",
			"Order flour",
			"# People",
		]);
		await move("Move", "Kitchen");
		await showsLines(with_);
		ALL.splice(2, 0, "Seed list");
		assert.deepEqual(w.browser.errors, []);
	});

	it("goes back to the tree and to the calm list from the person's settings, with the same folds", async () => {
		await w.click(row("Move"));
		await showsLines(ALL.slice(0, 15).concat("# People"));
		await w.list("tree");
		await w.wait(`document.querySelector("${SEEN} [data-wow-sidebar-line]") === null`);
		await w.wait(
			`document.querySelector('${SEEN} [data-coding-fold="${p.at("Kitchen")}"]')?.ariaExpanded === "true"`,
		);
		assert.equal(
			await w.browser.evaluate(
				`document.querySelector('${SEEN} [data-coding-fold="${p.at("Move")}"]').ariaExpanded`,
			),
			"false",
		);
		await w.list("calm");
		await showsLines(ALL.slice(0, 15).concat("# People"));
		await w.browser.evaluate(
			`void (location.href += (location.search === "" ? "?" : "&") + "modal=pi.chrome.me/preferences")`,
		);
		await w.wait(`document.querySelector("[data-preference-choice='wow.sidebar.listing']") !== null`);
		assert.match(
			await w.browser.evaluate<string>(
				`document.querySelector("[data-preference-choice='wow.sidebar.listing']").textContent`,
			),
			/Calm list/,
		);
		assert.deepEqual(w.browser.errors, []);
	});

	it("shows someone with access to some places all of these, and no more", async () => {
		const own = await world({
			as: (server) => person(server, { name: "Mia" }, context),
			viewport: { width: 1000, height: 1000, phone: false },
			listing: "calm",
		});
		try {
			const party = { kind: "person", person: own.me.person } as const;
			const by = { kind: "person", person: (await owner(own.server, context)).person } as const;
			const kitchen = await own.project("Kitchen");
			await own.session(kitchen, "Secret recipe");
			const cakes = await own.project("Cakes", await own.project("Recipes", kitchen));
			await own.session(cakes, "Lemon tart");
			const shop = await own.project("Shop");
			await own.session(shop, "Hours");
			for (const place of [cakes, shop])
				await own.store.setRole({ workspace: place, party, role: "editor", by, source: by } as never, context);
			await own.open(APP);
			await own.wait(`document.querySelector('${SEEN} [data-wow-sidebar-fold="${shop}"]') !== null`);
			// What comes later moves the lines below it.
			await own.wait(`${LINES}.includes("Lemon tart")`);
			await own.click(`${SEEN} [data-coding-row="${shop}"]`);
			await own.wait(`${LINES}.includes("Hours") && ${LINES}.includes("Lemon tart")`);
			assert.deepEqual(await own.browser.evaluate(LINES), [
				"# Kitchen",
				"## Recipes › Cakes",
				"Lemon tart",
				"# Shop",
				"Hours",
			]);
			assert.ok(!(await own.browser.evaluate<string>("document.body.innerText")).includes("Secret"));
			assert.deepEqual(own.browser.errors, []);
		} finally {
			await own.end();
		}
	});

	it("has larger rows and each menu in reach on a phone, light and dark", async () => {
		await w.browser.size({ ...PHONE, height: 1400 });
		await w.browser.reload();
		await w.wait(`document.querySelector("[data-coding-rail-open]") !== null`);
		await w.click("[data-coding-rail-open]");
		await w.browser.settled(row("Garden"));
		await w.wait(`${LINES}.includes("Bake bread")`);
		// The drawer slides in.
		await w.wait(`document.querySelector("[data-coding-drawer]").getBoundingClientRect().x === 0`);
		await new Promise((done) => setTimeout(done, 400));
		assert.equal((await box(line("Bake bread"))).height, PHONE_HEIGHTS.row * 16);
		assert.equal((await box(line("Garden"))).height, 34);
		assert.equal((await box(line("Beds"))).height, 34);
		for (const name of ["Garden", "Beds", "Bake bread"]) {
			const more = await box(`${line(name)} [data-coding-more]`);
			assert.ok(more.width >= 40 && more.height >= 34, name);
		}
		const tops = await w.browser.evaluate<number[]>(
			`["Beds", "Plant tulips"].map((name) => [...document.querySelectorAll("${SEEN} [data-wow-sidebar-line]")].find((l) => l.textContent.includes(name)).getBoundingClientRect().top)`,
		);
		assert.ok((tops[1] as number) - (tops[0] as number) >= PHONE_HEIGHTS.heading * 16 - 6);
		// A press beside the name fills the whole line, not the name alone.
		for (const [name, filled] of [
			["Bake bread", "l.firstElementChild"],
			["Shed", 'l, "::before"'],
		] as const) {
			const at = await box(line(name));
			const finger = { x: at.x + at.width - 90, y: at.y + at.height / 2 };
			await w.browser.call("Input.dispatchMouseEvent", {
				type: "mousePressed",
				button: "left",
				buttons: 1,
				clickCount: 1,
				...finger,
			});
			await w.wait(`document.querySelector('${line(name)} a:active') !== null`);
			const [link, highlight, fill, wide] = await w.browser.evaluate<(string | number)[]>(
				`(() => { const l = document.querySelector('${line(name)}'); const a = l.querySelector("a:active"); const s = getComputedStyle(a); return [s.backgroundColor, s.webkitTapHighlightColor, getComputedStyle(${filled}).backgroundColor, l.firstElementChild.getBoundingClientRect().width]; })()`,
			);
			// Let go elsewhere: nothing opens.
			await w.browser.call("Input.dispatchMouseEvent", { type: "mouseReleased", button: "left", x: 385, y: 1390 });
			assert.deepEqual([link, highlight], ["rgba(0, 0, 0, 0)", "rgba(0, 0, 0, 0)"], name);
			assert.notEqual(fill, "rgba(0, 0, 0, 0)", name);
			assert.ok((wide as number) > 200, `${name}: ${wide}`);
			await w.wait(`document.querySelector('${line(name)} a:active') === null`);
		}
		// A tap folds, and doesn't close the drawer.
		await w.click(`${row("Shed")} [data-coding-row-name]`);
		await w.wait(`!${LINES}.includes("Fix the roof")`);
		await w.click(`${row("Shed")} [data-coding-row-name]`);
		await w.wait(`${LINES}.includes("Fix the roof")`);
		await w.click(`${SEEN} [data-wow-sidebar-step="${p.at("Recipes")}"] [data-coding-row-name]`);
		await w.wait(`document.querySelector("[data-coding-menu-sheet]")?.textContent.includes("Recipes")`);
		await w.browser.size({ width: 1000, height: 1200, phone: false });
	});

	it("draws only what is near in a long list, keeps what has the focus, and finds a session opened from elsewhere", async () => {
		const long = await w.project("Zebra list");
		const many = [];
		for (let i = 0; i < 120; i++) many.push(await w.session(long, `Row ${i + 1}`));
		const last = many[0] as string;
		for (const [i, session] of many.entries()) await w.unread(session, false, w.me, Date.now() - (120 - i) * 60_000);
		await w.wait(`document.querySelector('${SEEN} [data-wow-sidebar-fold="${long}"]') !== null`);
		await w.click(`${SEEN} [data-coding-row="${long}"]`);
		await w.wait(`document.querySelector("${SEEN} [data-wow-sidebar-calm]").offsetHeight > 120 * 44`);
		assert.ok((await lines()).length < 70, String((await lines()).length));
		const scroller = `document.querySelector("[data-wow-sidebar-rail]").closest("[data-coding-rail-scroll]")`;
		await w.browser.evaluate(`document.querySelector('${row("Bake bread")}').focus()`);
		const height = await w.browser.evaluate<number>(`${scroller}.scrollHeight`);
		await w.browser.evaluate(`void (${scroller}.scrollTop = 3000)`);
		await w.wait(`${LINES}.includes("Row 70")`);
		assert.equal(await w.browser.evaluate(`document.activeElement.dataset.codingRow`), p.at("Bake bread"));
		assert.equal(await w.browser.evaluate(`${scroller}.scrollHeight`), height);
		await w.browser.evaluate(`void (${scroller}.scrollTop = 0)`);
		// From a pin, something outside of it.
		await w.click(pinButton(p.at("Garden")));
		await w.wait(`${LINES}[0] === "## Beds"`);
		await w.browser.evaluate(
			`(() => { const a = document.createElement("a"); a.href = ${JSON.stringify(w.at(last as never))}; document.body.append(a); a.click(); a.remove(); })()`,
		);
		await w.wait(
			`(() => { const e = document.querySelector('${SEEN} [data-wow-sidebar-calm] [aria-current=page]'); if (e === null) return false; const r = e.getBoundingClientRect(); return e.textContent === "Row 1" && r.top > 100 && r.bottom < innerHeight; })()`,
		);
		assert.deepEqual(w.browser.errors, []);
	});

	it("shortens the folders before a name first, and keeps the fold, the plus and the menu apart", async () => {
		const long = await w.project("Move of the whole bakery to the new building by the river");
		const parent = await w.project("Suppliers and partners in the neighbouring countries", long);
		const deep = await w.project("Contracts that run on", parent);
		await w.session(deep, "Read the small print");
		await w.mute([{ workspace: deep, muted: true }]);
		const check = async () => {
			const found = await w.browser.evaluate<{
				cut: boolean;
				parent: number;
				gap: number;
				end: number;
				next: number;
			}>(
				`(() => {
					const line = document.querySelector('${SEEN} [data-wow-sidebar-line][data-coding-item="${deep}"]');
					const name = line.querySelector('[data-coding-row="${deep}"] [data-coding-row-name]');
					const fold = line.querySelector("[data-wow-sidebar-fold]").getBoundingClientRect();
					const bell = line.querySelector("[data-wow-sidebar-muted]").getBoundingClientRect();
					const next = [...line.querySelectorAll("[data-wow-sidebar-new], :scope > :last-child [data-coding-more]")].map((e) => e.getBoundingClientRect().x);
					return { cut: name.scrollWidth > name.clientWidth + 1, parent: line.querySelector("[data-wow-sidebar-step]").getBoundingClientRect().width, gap: bell.x - name.getBoundingClientRect().right, end: fold.right, next: Math.min(...next) };
				})()`,
			);
			assert.ok(!found.cut && found.parent > 30, JSON.stringify(found));
			assert.ok(found.gap >= -1 && found.gap < 8 && found.end <= found.next + 1, JSON.stringify(found));
		};
		await w.click(`${SEEN} [data-coding-row="${long}"]`);
		const at = `${SEEN} [data-wow-sidebar-line][data-coding-item="${deep}"]`;
		await w.wait(`document.querySelector('${at} [data-wow-sidebar-new]') !== null`);
		const { x, y, height } = await box(at);
		await w.browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: x + 60, y: y + height / 2 });
		await w.wait(`document.querySelector('${at} [data-wow-sidebar-fold]').getBoundingClientRect().width > 10`);
		await check();
		await w.browser.size({ ...PHONE, height: 1400 });
		await w.browser.reload();
		await w.wait(`document.querySelector("[data-coding-rail-open]") !== null`);
		await w.click("[data-coding-rail-open]");
		await w.wait(`document.querySelector('${at}')?.checkVisibility() === true`);
		// Not the row itself: its fades follow the scrolling and never end.
		await w.browser.settled(`${ROW} button`);
		const fades = await w.browser.evaluate<string[]>(
			`(() => { const s = getComputedStyle(document.querySelector("${ROW} [data-wow-sidebar-pin]").parentElement.parentElement); return ["--fade-start", "--fade-end"].map((each) => s.getPropertyValue(each)); })()`,
		);
		assert.deepEqual(fades, ["0px", "0px"]);
		await check();
		await w.browser.size({ width: 1000, height: 1200, phone: false });
	});
});
