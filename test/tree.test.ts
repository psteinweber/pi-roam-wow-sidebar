// The tree in a real browser: categories, levels, dots, and that all of Pi Roam's own handling still works on them.
// Skipped without PI_ROAM_BROWSER_TESTS=1 and CHROMIUM_BIN.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { BROWSER_SKIP, PHONE } from "@earendil-works/pi-roam/v1/testing";
import { APP, NAMES, pinButton, planted, ROW, TREE_ICONS, type World, world } from "./world.ts";

const SEEN = "[data-wow-sidebar-seen]";

describe("the tree", { skip: BROWSER_SKIP, timeout: 300_000 }, () => {
	let w: World;
	let p: Awaited<ReturnType<typeof planted>>;
	before(async () => {
		w = await world({ viewport: { width: 1000, height: 1400, phone: false } });
		p = await planted(w);
		await w.open(APP);
		await p.unfold();
	});
	after(() => w?.end());

	const row = (name: string) => `${SEEN} [data-coding-row="${p.at(name)}"]`;
	const fold = (name: string) =>
		`${SEEN} :is([data-coding-fold="${p.at(name)}"], [data-wow-sidebar-fold="${p.at(name)}"])`;
	const away = () => w.browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: 700, y: 5 });
	const shown = (name: string) => `${NAMES}.includes(${JSON.stringify(name)})`;
	/** The middle of what leads each row, and where its name starts. */
	const edges = () =>
		w.browser.evaluate<{ name: string; lead: number | null; text: number; size: number }[]>(
			`[...document.querySelectorAll('${SEEN} [data-coding-item]')].map((item) => {
				const line = item.firstElementChild;
				const lead = line.querySelector("[data-wow-sidebar-place], [data-wow-sidebar-level]")?.getBoundingClientRect();
				const name = line.querySelector("[data-coding-row-name]");
				return { name: name.textContent, lead: lead ? lead.x + lead.width / 2 : null, text: name.getBoundingClientRect().x, size: lead?.width ?? 0 };
			})`,
		);

	it("shows only levels before anyone has chosen an icon: no folder, no tile", async () => {
		await w.wait(`document.querySelectorAll('${SEEN} [data-wow-sidebar-level]').length > 10`);
		assert.equal(await w.browser.evaluate(`document.querySelectorAll("${SEEN} [data-wow-sidebar-place]").length`), 0);
		assert.equal(
			await w.browser.evaluate(
				`[...document.querySelectorAll("${SEEN} [data-wow-sidebar-level]")].every((l) => [...l.children].filter((s) => s.checkVisibility()).length === 1)`,
			),
			true,
		);
	});

	it("stands on one grid: tiles, chevrons and Pi Roam's own icons on one line, names on another", async () => {
		await p.icons(TREE_ICONS);
		await w.wait(`document.querySelectorAll("${SEEN} [data-wow-sidebar-place]").length === 6`);
		await away();
		const all = await edges();
		const of = (name: string) => all.find((each) => each.name === name) ?? assert.fail(name);
		const search = await w.browser.evaluate<{ icon: number; text: number }>(
			`(() => { const b = [...document.querySelectorAll("${SEEN} [data-coding-rail-actions] button")].find((e) => e.textContent.includes("Search")); const i = b.querySelector("svg").getBoundingClientRect(); const r = document.createRange(); const text = document.createTreeWalker(b, NodeFilter.SHOW_TEXT).nextNode(); r.selectNodeContents(text); return { icon: i.x + i.width / 2, text: r.getBoundingClientRect().x }; })()`,
		);
		for (const name of ["Events", "Kitchen", "Marketing", "Office Move", "People", "Shop"]) {
			assert.equal(of(name).lead, search.icon, name);
			assert.ok(Math.abs(of(name).text - search.text) < 1, `${name}: ${of(name).text}, ${search.text}`);
		}
		// What is in a place starts at its name, below a category and below a level.
		for (const [place, inside] of [
			["Events", "Plan the summer party"],
			["Spring Fair", "Collect ideas for the stalls"],
			["Newsletter", "December issue"],
			["Office Move", "Compare moving companies"],
		] as const)
			assert.equal(of(inside).text, of(place).text, inside);
		assert.equal(of("Newsletter").lead, of("Campaigns").lead);
		for (const { lead, size, name } of all)
			if (lead !== null) assert.ok(size === 24 || size === 20, `${name}: ${size}`);
		// A category's name is bold, and there is more air above it.
		const weight = (name: string) =>
			w.browser.evaluate(
				`getComputedStyle(document.querySelector('${row(name)} [data-coding-row-name]')).fontWeight`,
			);
		assert.equal(await weight("Kitchen"), "600");
		assert.notEqual(await weight("Recipes"), "600");
		// Neutral without a colour, tinted with one.
		const ground = (name: string) =>
			w.browser.evaluate<string>(
				`getComputedStyle(document.querySelector('${fold(name)} [data-wow-sidebar-place]')).backgroundColor`,
			);
		assert.notEqual(await ground("People"), await ground("Shop"));
		assert.ok(!["rgba(0, 0, 0, 0)", "transparent"].includes(await ground("Shop")));
	});

	it("shows a dot on a closed place with something unread at any depth, and none on an open one", async () => {
		const dots = `[...document.querySelectorAll("${SEEN} [data-wow-sidebar-unread-inside]")].map((d) => d.closest("[data-coding-item]").querySelector("[data-coding-row-name]").textContent).join()`;
		await w.wait(`${dots} === "Suppliers,People"`);
		await w.click(fold("Marketing"));
		await w.wait(`${dots} === "Suppliers,Marketing,People"`);
		await w.unread(p.at("December issue"), false);
		await w.wait(`${dots} === "Suppliers,People"`);
		await w.unread(p.at("Card design"), true);
		await w.wait(`${dots} === "Suppliers,Marketing,People"`);
		await w.click(fold("Marketing"));
		await w.wait(`${dots} === "Suppliers,Loyalty card,People"`);
		await w.unread(p.at("Card design"), false);
		// A read mark only rises: a new answer comes later.
		await w.unread(p.at("December issue"), true, w.me, Date.now() + 5_000);
		await w.wait(`${dots} === "Suppliers,People"`);
	});

	it("fades a place with no session anywhere in it, until there is one", async () => {
		const faded = `[...document.querySelectorAll("${SEEN} [data-wow-sidebar-empty]")].map((d) => d.querySelector("[data-coding-row-name]").textContent).join()`;
		await w.wait(`${faded} === "Winter Market,Floor plans"`);
		await w.session(p.at("Winter Market"), "Book a choir");
		await w.wait(`${faded} === "Floor plans"`);
	});

	it("folds by pointer and by keyboard, opens the menu, and drags into a message, on categories and levels", async () => {
		for (const [name, inside] of [
			["Kitchen", "Oven maintenance plan"],
			["Recipes", "Sourdough test bake"],
		] as const) {
			await w.click(fold(name));
			await w.wait(`!${shown(inside)}`);
			await w.browser.evaluate(`document.querySelector('${fold(name)}').focus()`);
			await w.browser.enter();
			await w.wait(shown(inside));
			await w.click(row(name), "right");
			await w.wait(`document.querySelector("[role=menuitem]") !== null`);
			await w.press("Escape", "Escape", 27);
			await w.wait(`document.querySelector("[role=menuitem]") === null`);
			// The drop itself: into the message on the start screen, where it lands as a mention.
			const drop = await w.browser.evaluate<string>(
				`(() => {
					const data = new DataTransfer();
					const send = (to, type) => { const { x, y, width, height } = to.getBoundingClientRect(); return to.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data, clientX: x + width / 2, clientY: y + height / 2 })); };
					const from = document.querySelector('${row(name)}');
					const to = document.querySelector("[data-coding-start] [contenteditable=true], [data-coding-start] textarea");
					send(from, "dragstart"); send(to, "dragenter"); send(to, "dragover"); send(to, "drop"); send(from, "dragend");
					return [...data.types].join();
				})()`,
			);
			assert.match(drop, /text\/uri-list/);
			await w.wait(`document.querySelector("[data-coding-start]").textContent.includes("${name}")`);
		}
		assert.deepEqual(w.browser.errors, []);
	});

	it("looks as in the tree in a pin's own view, and as Pi Roam's own if its rows are built differently one day", async () => {
		await w.pin([p.at("Kitchen")]);
		await w.wait(`document.querySelector('${pinButton(p.at("Kitchen"))}') !== null`);
		await w.click(pinButton(p.at("Kitchen")));
		await w.wait(`document.querySelector("${SEEN} [data-wow-sidebar-title] [data-wow-sidebar-place]") !== null`);
		await away();
		assert.equal(
			await w.browser.evaluate(
				`document.querySelectorAll("${SEEN} [data-wow-sidebar-title] :is([data-wow-sidebar-unread-inside], [data-folded])").length`,
			),
			0,
		);
		const title = await w.browser.evaluate<number>(
			`document.querySelector("${SEEN} [data-wow-sidebar-title] [data-coding-row-name]").getBoundingClientRect().x`,
		);
		const [session] = await edges();
		assert.equal(session?.text, title);
		await w.click(`${ROW} [aria-label='All projects']`);
		await w.wait(shown("Shop"));
		const rows = await w.browser.evaluate<string[]>(NAMES);
		await w.browser.evaluate(
			`document.querySelectorAll("[data-coding-item], [data-coding-level]").forEach((e) => { e.removeAttribute("data-coding-item-of"); e.removeAttribute("data-coding-item"); e.removeAttribute("data-coding-level"); })`,
		);
		assert.deepEqual(await w.browser.evaluate<string[]>(NAMES), rows);
		await w.browser.reload();
		await w.wait(shown("Shop"));
	});

	it("has the row right below Search, on its columns, and keeps it there while the list scrolls", async () => {
		await w.pin(["Kitchen", "Marketing", "Shop"].map(p.at));
		await w.wait(`document.querySelectorAll("[data-wow-sidebar-pin]").length === 3`);
		await away();
		const box = (selector: string) =>
			w.browser.evaluate<{ x: number; y: number; right: number; bottom: number; middle: number }>(
				`(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: r.x, y: r.y, right: r.right, bottom: r.bottom, middle: r.x + r.width / 2 }; })()`,
			);
		const actions = `${SEEN} [data-coding-rail-actions]`;
		const [head, bar, first] = [await box(actions), await box(ROW), await box(row("Events"))];
		assert.ok(bar.y >= head.bottom && bar.bottom <= first.y, JSON.stringify([head, bar, first]));
		assert.equal(
			(await box(`${ROW} [aria-label='All projects'] svg`)).middle,
			(await box(`${actions} button svg`)).middle,
		);
		// The plus is above the middle of the menus' ⋯.
		const end = await box(`${SEEN} [data-coding-item] [aria-haspopup]`);
		const plus = (await box(`${ROW} [data-wow-sidebar-plus] svg`)).middle;
		assert.ok(Math.abs(plus - end.middle) <= 1, `${plus}, ${end.middle}`);
		await w.browser.size({ width: 1000, height: 560, phone: false });
		const scroller = `document.querySelector("[data-wow-sidebar-rail]").parentElement.closest("[data-coding-rail-scroll]")`;
		await w.browser.evaluate(`void (${scroller}.scrollTop = 300)`);
		await w.wait(`${scroller}.scrollTop === 300`);
		assert.deepEqual([(await box(actions)).y, (await box(ROW)).y], [head.y, bar.y]);
		// On top of what scrolls below it.
		assert.ok(
			await w.browser.evaluate(
				`document.elementFromPoint(${bar.x + 150}, ${bar.y + 20}).closest("[data-coding-item]") === null`,
			),
		);
		// A low window has no room for it: everything scrolls.
		await w.browser.size({ width: 1000, height: 400, phone: false });
		await w.browser.evaluate(`void (${scroller}.scrollTop = 200)`);
		await w.wait(`document.querySelector("${actions}").getBoundingClientRect().y < 0`);
		await w.browser.size({ width: 1000, height: 1400, phone: false });
	});

	it("is one row for all views: it keeps its focus over a switch, and the chosen, hovered and focused look differ", async () => {
		const pin = pinButton(p.at("Marketing"));
		await w.browser.evaluate(`document.querySelector('${pin}').focus()`);
		await w.browser.enter();
		await w.wait(
			`document.querySelector("${SEEN} ${ROW}") !== null && document.querySelector('${pin}').ariaPressed === "true"`,
		);
		assert.equal(await w.browser.evaluate(`document.querySelectorAll("${ROW}").length`), 1);
		assert.equal(await w.browser.evaluate(`document.activeElement === document.querySelector('${pin}')`), true);
		const cell = (selector: string) =>
			w.browser.evaluate<string[]>(
				`(() => { const c = getComputedStyle(document.querySelector('${selector} > span')); return [c.backgroundColor, c.boxShadow, c.outlineStyle]; })()`,
			);
		const [ground, , ring] = await cell(pin);
		assert.equal(ring, "solid");
		const tile = await w.browser.evaluate(
			`getComputedStyle(document.querySelector("${SEEN} [data-wow-sidebar-title] [data-wow-sidebar-place]")).backgroundColor`,
		);
		assert.equal(ground, tile);
		const other = pinButton(p.at("Shop"));
		const rest = await cell(other);
		const { x, y, width, height } = await w.browser.box(other);
		await w.browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: x + width / 2, y: y + height / 2 });
		await w.wait(`document.querySelector('${other}').matches(":hover")`);
		const hovered = await cell(other);
		assert.notEqual(hovered[0], rest[0]);
		assert.notEqual(hovered[0], ground);
		assert.equal(hovered[1], rest[1]);
		await w.click(`${ROW} [aria-label='All projects']`);
		await w.wait(shown("Shop"));
	});

	it("keeps the icon on a phone and folds at the end of the row", async () => {
		await w.browser.size({ ...PHONE, height: 1500 });
		await w.browser.reload();
		await w.wait(`document.querySelector("[data-coding-rail-open]") !== null`);
		await w.click("[data-coding-rail-open]");
		await w.wait(`document.querySelector('${SEEN} [data-wow-sidebar-fold="${p.at("Kitchen")}"]')?.checkVisibility()`);
		await w.wait(shown("Oven maintenance plan"));
		// The drawer slides in.
		await w.wait(`document.querySelector("[data-coding-drawer]").getBoundingClientRect().x === 0`);
		await new Promise((done) => setTimeout(done, 400));
		assert.ok(
			await w.browser.evaluate(
				`document.querySelector('${row("Kitchen")}').closest("[data-coding-item]").querySelector("[data-wow-sidebar-place]").checkVisibility()`,
			),
		);
		for (const [name, inside] of [
			["Kitchen", "Oven maintenance plan"],
			["Recipes", "Sourdough test bake"],
		] as const) {
			await w.click(fold(name));
			await w.wait(`!${shown(inside)}`);
			await w.click(fold(name));
			await w.wait(shown(inside));
		}
		const { width, height } = await w.browser.box(fold("Kitchen"));
		assert.deepEqual([width, height], [40, 40]);
		assert.deepEqual(w.browser.errors, []);
	});
});
