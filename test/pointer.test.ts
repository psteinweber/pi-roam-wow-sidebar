// With the pointer really on things: one fill for each line, and no two of them touch. Skipped without
// PI_ROAM_BROWSER_TESTS=1 and CHROMIUM_BIN.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { BROWSER_SKIP } from "@earendil-works/pi-roam/v1/testing";
import { pinButton, planted, ROW, type World, world } from "./world.ts";

const SEEN = "[data-wow-sidebar-seen]";
type Fill = { readonly name: string; readonly color: string; readonly top: number; readonly bottom: number };

/** Every visible ground below the row of icons, but of shapes and tiles, and every underlined word. */
const LOOK = `(() => {
	const list = document.querySelector("${SEEN} [data-wow-sidebar-calm]");
	const from = list.closest("[data-wow-sidebar-space]") ?? list;
	const clear = (c) => c === "transparent" || /,\\s*0\\)$|\\/\\s*0\\)$/.test(c);
	const fills = [];
	const lined = [];
	for (const each of [from, ...from.querySelectorAll("*")]) {
		if (each.closest("svg, [data-wow-sidebar-thing]") !== null || !each.checkVisibility({ opacityProperty: true })) continue;
		for (const pseudo of [undefined, "::before", "::after"]) {
			const style = getComputedStyle(each, pseudo);
			if (pseudo !== undefined && style.content === "none") continue;
			if (style.textDecorationLine.includes("underline")) lined.push(each.textContent);
			if (clear(style.backgroundColor)) continue;
			const box = each.getBoundingClientRect();
			const inset = pseudo === undefined || style.position !== "absolute" ? [0, 0] : [parseFloat(style.top) || 0, parseFloat(style.bottom) || 0];
			if (box.width === 0 || box.height === 0) continue;
			fills.push({ name: (each.className.baseVal ?? each.className) + (pseudo ?? ""), color: style.backgroundColor, top: box.top + inset[0], bottom: box.bottom - inset[1] });
		}
	}
	return { fills, lined };
})()`;

describe("the pointer", { skip: BROWSER_SKIP, timeout: 200_000 }, () => {
	let w: World;
	let p: Awaited<ReturnType<typeof planted>>;
	before(async () => {
		w = await world({ viewport: { width: 1000, height: 900, phone: false }, listing: "calm" });
		p = await planted(w, {
			"+Kitchen": {
				"Bake bread": 5,
				Recipes: { Cakes: { "Lemon tart": 40 } },
				Suppliers: { "Order flour": 300 },
			},
			"+Shop": { "Opening hours": 20 },
		});
		await w.space([
			{
				id: "space-week",
				name: "My week",
				items: ["Bake bread", "Lemon tart", "Order flour"].map((name) => ({ workspace: p.at(name), own: true })),
			},
		]);
		await w.pin([p.at("Shop")]);
		await w.open(w.at(p.at("Lemon tart")));
		await w.wait(`document.querySelector('[data-wow-sidebar-pin="space-week"]') !== null`);
		await p.unfold();
		await w.wait(`document.querySelector('${SEEN} [data-coding-row="${p.at("Order flour")}"]') !== null`);
	});
	after(() => w?.end());

	const line = (name: string) => `${SEEN} [data-wow-sidebar-line][data-coding-item="${p.at(name)}"]`;
	/** Moves the pointer there; `from`: this many pixels from the start of it instead of its middle. */
	const point = async (selector: string, from?: number) => {
		const at = await w.browser.evaluate<{ x: number; y: number }>(
			`(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: r.x + ${from ?? "r.width / 2"}, y: r.y + r.height / 2 }; })()`,
		);
		await w.browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", ...at });
		await new Promise((done) => setTimeout(done, 200));
		return w.browser.evaluate<{ fills: readonly Fill[]; lined: readonly string[] }>(LOOK);
	};
	const apart = (fills: readonly Fill[], where: string) => {
		const sorted = fills.toSorted((a, b) => a.top - b.top);
		for (const [at, fill] of sorted.entries()) {
			const next = sorted[at + 1];
			assert.ok(next === undefined || next.top >= fill.bottom, `${where}: ${JSON.stringify(sorted)}`);
		}
	};
	const away = () => w.browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: 700, y: 5 });

	it("fills a heading once wherever it is on it, and underlines only a folder before the name", async () => {
		await away();
		await new Promise((done) => setTimeout(done, 200));
		const rest = await w.browser.evaluate<{ fills: readonly Fill[]; lined: readonly string[] }>(LOOK);
		// The open session's own.
		assert.equal(rest.fills.length, 1, JSON.stringify(rest.fills));
		const selected = rest.fills[0]?.color;
		for (const [name, step] of [
			["Suppliers", undefined],
			["Cakes", "Recipes"],
			["Kitchen", undefined],
		] as const) {
			const parts: (readonly [string, string, number?])[] = [
				["its empty part", line(name), 190],
				["its name", `${line(name)} [data-coding-row="${p.at(name)}"] [data-coding-row-name]`],
				["the fold", `${line(name)} [data-wow-sidebar-fold]`],
				["the plus", `${line(name)} [data-wow-sidebar-new]`],
				["the menu", `${line(name)} > :last-child [data-coding-more]`],
			];
			if (step !== undefined) parts.push([step, `${line(name)} [data-wow-sidebar-step] [data-coding-row-name]`]);
			for (const [part, selector, from] of parts) {
				const { fills, lined } = await point(selector, from);
				const where = `${name}, ${part}`;
				assert.equal(fills.length, 2, `${where}: ${JSON.stringify(fills)}`);
				assert.equal(fills.filter(({ color }) => color === selected).length, 1, where);
				apart(fills, where);
				assert.deepEqual([...new Set(lined)], part === step ? [step] : [], where);
			}
		}
	});

	it("keeps the open session's fill while it is pointed at, and clear of the lines around it", async () => {
		const { fills: rest } = await point(line("Kitchen"), 190);
		const selected = rest.toSorted((a, b) => a.top - b.top).at(-1)?.color;
		for (const name of ["Lemon tart", "Cakes", "Suppliers"]) {
			const { fills } = await point(line(name), 190);
			apart(fills, name);
			assert.equal(fills.length, name === "Lemon tart" ? 1 : 2, `${name}: ${JSON.stringify(fills)}`);
			assert.ok(
				fills.some(({ color }) => color === selected),
				name,
			);
		}
	});

	it("does the same in a space: its title, its rows, and the open one", async () => {
		await w.click(pinButton("space-week"));
		await w.wait(`document.querySelector("${SEEN} [data-wow-sidebar-space-title]") !== null`);
		await w.wait(`document.querySelectorAll("${SEEN} [data-wow-sidebar-line]").length === 3`);
		await away();
		await new Promise((done) => setTimeout(done, 300));
		const { fills: rest } = await w.browser.evaluate<{ fills: readonly Fill[] }>(LOOK);
		assert.equal(rest.length, 1, JSON.stringify(rest));
		const selected = rest[0]?.color;
		const title = `${SEEN} [data-wow-sidebar-space-title]`;
		for (const [part, selector, from] of [
			["title", title, 190],
			["title's name", `${title} h2`, 10],
			["title's menu", `${title} button`, undefined],
			["above", line("Bake bread"), 190],
			["above, its name", `${line("Bake bread")} [data-coding-row-name]`, 10],
			["the open one", line("Lemon tart"), 190],
			["the open one's menu", `${line("Lemon tart")} [data-coding-more]`, undefined],
			["below", line("Order flour"), 190],
		] as const) {
			const { fills, lined } = await point(selector, from);
			assert.equal(fills.length, part.startsWith("the open") ? 1 : 2, `${part}: ${JSON.stringify(fills)}`);
			assert.ok(
				fills.some(({ color }) => color === selected),
				part,
			);
			apart(fills, part);
			assert.deepEqual(lined, [], part);
		}
		// The same line as a pinned folder's: as high, at the same place, in the same letters.
		const looks = (own: string, name: string) =>
			w.browser.evaluate<unknown[]>(
				`(() => { const l = document.querySelector(${JSON.stringify(own)}).getBoundingClientRect(); const n = document.querySelector(${JSON.stringify(name)}); const r = document.createRange(); r.selectNodeContents(n); const at = r.getBoundingClientRect(); const s = getComputedStyle(n); const next = document.querySelector("${SEEN} [data-wow-sidebar-line]").getBoundingClientRect(); return [l.y, l.height, at.x, Math.round(at.y), next.y, s.color, s.fontSize, s.fontWeight]; })()`,
			);
		const space = await looks(title, `${title} h2`);
		await w.click(pinButton(p.at("Shop")));
		const pin = `${SEEN} [data-wow-sidebar-title]`;
		await w.wait(`document.querySelector("${pin}") !== null`);
		await new Promise((done) => setTimeout(done, 400));
		assert.deepEqual(space, await looks(pin, `${pin} [data-coding-row-name]`));
		await w.click(`${ROW} [aria-label='All projects']`);
	});

	it("fills a line of settings alone, beside the open session, and keeps its own fill on the open one", async () => {
		const things = "[data-coding-things-switch]";
		await w.click(things);
		await w.wait(`document.querySelector("${things}").dataset.codingThingsSwitch === "all"`);
		const folder = p.at("Cakes");
		const fold = `${SEEN} [data-wow-sidebar-key="above ${folder}"] button`;
		const own = `${line("Lemon tart")} + [data-wow-sidebar-line=setting]`;
		await w.wait(`document.querySelector('${fold}') !== null && document.querySelector('${own}') !== null`);
		await w.click(fold);
		await w.wait(`document.querySelector('${fold}').ariaExpanded === "true"`);
		const inherited = `${SEEN} [data-wow-sidebar-key="above ${folder}"] + li`;
		const global = `${SEEN} [data-wow-sidebar-line=global]`;
		const selectedAt = async (selector: string, count: number, part: string, from?: number) => {
			const { fills, lined } = await point(selector, from);
			assert.equal(fills.length, count, `${part}: ${JSON.stringify(fills)}`);
			apart(fills, part);
			assert.deepEqual(lined, [], part);
		};
		await selectedAt(line("Lemon tart"), 1, "the open session", 190);
		await selectedAt(own, 2, "a setting", 190);
		await selectedAt(`${own} [data-coding-more]`, 2, "its menu");
		await selectedAt(fold, 2, "Inherited");
		await selectedAt(inherited, 2, "an inherited one", 190);
		await w.browser.evaluate(`document.querySelector('${global}').scrollIntoView({ block: "center" })`);
		await selectedAt(global, 2, "Global");
		await selectedAt(`${global} + li`, 2, "below Global", 190);
		await w.browser.evaluate(`document.querySelector('${own} a').click()`);
		await w.wait(`document.querySelector('${own} a[aria-current=page]') !== null`);
		await w.browser.evaluate(`document.querySelector('${own}').scrollIntoView({ block: "center" })`);
		await selectedAt(own, 1, "the open setting", 190);
		await selectedAt(line("Lemon tart"), 2, "the session above it", 190);
		await selectedAt(fold, 2, "the line below it");
	});
});
