// The plugin in a real browser on a real server. Skipped without PI_ROAM_BROWSER_TESTS=1 and CHROMIUM_BIN.
import assert from "node:assert/strict";
import { cp } from "node:fs/promises";
import { join } from "node:path";
import { after, before, beforeEach, describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { ControlPlugins } from "@earendil-works/pi-roam/v1/control";
import { BROWSER_SKIP, DESKTOP, owner, type PagePerson, PHONE, person } from "@earendil-works/pi-roam/v1/testing";
import { storedIcon } from "../icons.ts";
import { APP, gardenAndBakery, NAMES, pinButton, ROW, TITLE, type World, world } from "./world.ts";

const CTRL = 2;
const SHIFT = 8;
const TREE = ["Bakery Website", "Garden Club"];
const CLUB = ["Newsletter", "Events", "Members"];
const BAKERY = ["Opening hours", "Checkout", "Launch"];
const PRESSED = `document.querySelector("${ROW} [aria-pressed=true]")?.getAttribute("aria-label")`;
const ORDER = `[...document.querySelectorAll("[data-wow-sidebar-pin]")].map((b) => b.dataset.wowSidebarPin).join()`;
const SCROLLER = `document.querySelector("[data-wow-sidebar-rail]").parentElement.closest("[data-coding-rail-scroll]")`;

describe("in a browser", { skip: BROWSER_SKIP, timeout: 300_000 }, () => {
	let w: World;
	let g: Awaited<ReturnType<typeof gardenAndBakery>>;
	before(async () => {
		w = await world();
		g = await gardenAndBakery(w);
	});
	after(() => w?.end());
	beforeEach(async () => {
		await w.pin([]);
		await w.look([]);
		await w.mute([]);
		await w.open(APP);
		await w.wait(`document.querySelector("${ROW}") !== null`);
	});

	const pinned = async () => {
		await w.pin([g.bakery, g.club, g.fair]);
		await w.wait(`${ORDER} === ${JSON.stringify([g.bakery, g.club, g.fair].join())}`);
	};
	const key = {
		next: async () => {
			await w.press(";", "Semicolon", 186, CTRL);
			await w.press(".", "Period", 190);
		},
		previous: async () => {
			await w.press(";", "Semicolon", 186, CTRL);
			await w.press(",", "Comma", 188);
		},
	};

	it("invites to pin, pins from the list and goes there", async () => {
		await w.shows(TREE);
		await w.click(`${ROW} [data-wow-sidebar-plus]`);
		await w.wait(`document.querySelector("[role=menuitem]") !== null`);
		await w.click("[role=menuitem]");
		await w.wait(`document.activeElement.placeholder === "Search projects"`);
		// The popover grows a little while it opens.
		await new Promise((done) => setTimeout(done, 500));
		const field = await w.browser.box("input[placeholder='Search projects']");
		await w.browser.call("Input.insertText", { text: "spring" });
		await w.wait(`document.querySelectorAll("[role=dialog] button").length === 1`);
		assert.deepEqual(await w.browser.box("input[placeholder='Search projects']"), field);
		await w.browser.enter();
		await w.shows(["Fair permit", "Posters"], "Spring Fair");
		assert.deepEqual(await w.pinsOf(), [{ workspace: g.fair }]);
		await w.click(`${ROW} [aria-label='All projects']`);
		await w.shows([...TREE]);
	});

	it("pins, chooses an icon and unpins from a project's own menu", async () => {
		await w.click(`[data-coding-row="${g.club}"]`, "right");
		const item = (words: string) =>
			`[...document.querySelectorAll("[role=menuitem]")].find((i) => i.textContent === "${words}")`;
		await w.wait(item("Pin to sidebar"));
		await w.browser.evaluate(`${item("Pin to sidebar")}.click()`);
		await w.wait(`${ORDER} === "${g.club}"`);
		await w.click(`[data-coding-row="${g.club}"]`, "right");
		await w.wait(item("Choose icon"));
		await w.browser.evaluate(`${item("Choose icon")}.click()`);
		await w.wait(`document.querySelector("[data-wow-sidebar-icons]") !== null`);
		await w.browser.type("[data-wow-sidebar-icons] input", "🦔");
		await w.wait(`document.querySelector('${pinButton(g.club)}').textContent === "🦔"`);
		await w.wait(`document.querySelector("[data-wow-sidebar-icons]") === null`);
		assert.deepEqual(await w.pinsOf(), [{ workspace: g.club, icon: "🦔" }]);
		await w.click(`[data-coding-row="${g.club}"]`, "right");
		await w.wait(item("Unpin from sidebar"));
		await w.browser.evaluate(`${item("Unpin from sidebar")}.click()`);
		await w.wait(`${ORDER} === ""`);
		assert.deepEqual(await w.pinsOf(), []);
	});

	const pick = async (workspace: string) => {
		await w.click(pinButton(workspace), "right");
		await w.wait(`document.querySelector("[role=menuitem]") !== null`);
		await w.click("[role=menuitem]");
		await w.wait(`document.activeElement.closest("[data-wow-sidebar-icons]") !== null`);
		await w.wait(`document.querySelectorAll("[data-wow-sidebar-icons] section").length > 5`);
	};
	const focused = `document.activeElement.getAttribute("aria-label")`;
	const closed = `document.querySelector("[data-wow-sidebar-icons]") === null`;
	const menu = async (workspace: string, words: string) => {
		const item = `[...document.querySelectorAll("[role=menuitem]")].find((i) => i.textContent === "${words}")`;
		// Not an item of the menu before it, which still fades out.
		await w.wait(`document.querySelector("[role=menuitem]") === null`);
		await w.click(`[data-wow-sidebar-seen] [data-coding-row="${workspace}"]`, "right");
		await w.wait(item);
		await w.browser.evaluate(`${item}.click()`);
	};
	const placeIcon = (workspace: string) =>
		`document.querySelector('[data-wow-sidebar-seen] [data-coding-fold="${workspace}"] [data-wow-sidebar-place]')`;

	it("offers icons by group, walks them by keyboard, and draws them like Pi Roam's own", async () => {
		await w.pin([g.bakery, { workspace: g.club, icon: "🌻" }]);
		await w.wait(`document.querySelector('${pinButton(g.club)}')?.textContent === "🌻"`);
		const pressed = `[...document.querySelectorAll("[data-wow-sidebar-icons] [aria-pressed=true]")].map((b) => b.ariaLabel).join()`;
		await pick(g.bakery);
		assert.equal(await w.browser.evaluate(focused), "Icon, emoji or website address");
		assert.equal(await w.browser.evaluate(pressed), "No colour,First letter");
		assert.ok(
			await w.browser.evaluate(`document.querySelectorAll("[data-wow-sidebar-icons] section svg").length > 550`),
		);
		await w.press("ArrowDown", "ArrowDown", 40);
		assert.equal(await w.browser.evaluate(focused), "First letter");
		await w.press("ArrowDown", "ArrowDown", 40);
		assert.equal(await w.browser.evaluate(focused), "Product");
		for (let i = 0; i < 2; i++) await w.press("ArrowLeft", "ArrowLeft", 37);
		assert.equal(await w.browser.evaluate(focused), "Legal");
		await w.browser.enter();
		await w.wait(closed);
		await w.wait(`document.querySelector('${pinButton(g.bakery)} svg') !== null`);
		// The emoji beside it is as it was, and one of the first icons is stored as ever.
		assert.deepEqual(await w.pinsOf(), [
			{ workspace: g.bakery, icon: storedIcon("legal") },
			{ workspace: g.club, icon: "🌻" },
		]);
		const look = (selector: string) =>
			w.browser.evaluate<unknown>(
				`(() => { const svg = document.querySelector(${JSON.stringify(selector)}); const { width, height } = svg.getBoundingClientRect(); return [width, height, getComputedStyle(svg).color, getComputedStyle(svg).fill]; })()`,
			);
		const all = `${ROW} [aria-label='All projects'] svg`;
		// Away from both, and with the other one pressed: both states look the same as the built-in icon's.
		await w.browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: 600, y: 5 });
		const on = await look(all);
		const off = await look(`${pinButton(g.bakery)} svg`);
		assert.notDeepEqual(on, off);
		await w.browser.evaluate(`document.querySelector('${pinButton(g.bakery)}').click()`);
		await w.shows(BAKERY, "Bakery Website");
		assert.deepEqual(await look(`${pinButton(g.bakery)} svg`), on);
		assert.deepEqual(await look(all), off);
		await w.wait(`document.querySelector("[data-wow-sidebar-title] svg path") !== null`);
		await pick(g.bakery);
		assert.equal(await w.browser.evaluate(pressed), "No colour,Legal,Legal");
		await w.press("Escape", "Escape", 27);
		await w.wait(closed);
	});

	it("draws every icon centred and about equally big, in even cells", async () => {
		await pinned();
		await pick(g.bakery);
		// What each really covers, counted in pixels at eight times its size.
		const inks = await w.browser.evaluate<
			{ name: string; width: number; height: number; x: number; y: number }[]
		>(`(async () => {
			const size = 192;
			const canvas = document.createElement("canvas");
			canvas.width = canvas.height = size;
			const pen = canvas.getContext("2d", { willReadFrequently: true });
			const seen = new Map();
			for (const button of document.querySelectorAll("[data-wow-sidebar-icons] section button")) {
				const svg = button.querySelector("[aria-hidden] > svg[viewBox]");
				if (svg === null || seen.has(button.title)) continue;
				const [x, y, wide] = svg.getAttribute("viewBox").split(" ").map(Number);
				pen.setTransform(1, 0, 0, 1, 0, 0);
				pen.clearRect(0, 0, size, size);
				pen.setTransform(size / wide, 0, 0, size / wide, (-x * size) / wide, (-y * size) / wide);
				const path = new Path2D(svg.querySelector("path").getAttribute("d"));
				pen.fill(path);
				pen.lineJoin = "round";
				pen.lineWidth = Number(svg.getAttribute("stroke-width"));
				if (pen.lineWidth > 0 && svg.getAttribute("stroke-width") !== "0") pen.stroke(path);
				const { data } = pen.getImageData(0, 0, size, size);
				let [left, top, right, bottom] = [size, size, -1, -1];
				for (let i = 3; i < data.length; i += 4) {
					if (data[i] < 128) continue;
					const [px, py] = [((i - 3) / 4) % size, Math.floor((i - 3) / 4 / size)];
					[left, right, top, bottom] = [Math.min(left, px), Math.max(right, px), Math.min(top, py), Math.max(bottom, py)];
				}
				seen.set(button.title, { name: button.title, width: (right - left + 1) / 8, height: (bottom - top + 1) / 8, x: (left + right + 1) / 16, y: (top + bottom + 1) / 16 });
			}
			return [...seen.values()];
		})()`);
		assert.ok(inks.length >= 600, `${inks.length} icons`);
		for (const { name, width, height, x, y } of inks) {
			const seen = `${name}: ${width} x ${height} at ${x}, ${y}`;
			assert.ok(Math.abs(x - 12) <= 0.3 && Math.abs(y - 12) <= 0.3, `not centred: ${seen}`);
			const longer = Math.max(width, height);
			// A small one stays a little smaller: its lines would get much thicker than the others'.
			assert.ok(
				longer >= (Math.min(width, height) < 10 ? 11 : 12.6) && longer <= 14.4,
				`not the same size: ${seen}`,
			);
		}
		await w.press("Escape", "Escape", 27);
		await w.wait(closed);
		const boxes = await w.browser.evaluate<number[][]>(
			`[...document.querySelectorAll("${ROW} button")].map((b) => { const r = b.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })`,
		);
		for (const [x = 0, y, width, height] of boxes) {
			assert.ok(Number.isInteger(x * 2) && Number.isInteger(y), `${x}, ${y}`);
			assert.deepEqual([y, width, height], [boxes[0]?.[1], 26, 40]);
		}
		// The plus stands at the end.
		const steps = boxes.slice(1, -1).map(([x = 0], i) => x - (boxes[i]?.[0] ?? 0));
		assert.equal(new Set(steps).size, 1, steps.join());
	});

	it("finds icons by everyday words and colours them, and older versions keep a pin they can read", async () => {
		await pinned();
		await pick(g.bakery);
		await w.browser.call("Input.insertText", { text: "Geld" });
		await w.wait(`document.querySelector("[data-wow-sidebar-icons] h3") === null`);
		const first = `document.querySelector("[data-wow-sidebar-icons] [title]").title`;
		assert.equal(await w.browser.evaluate(first), "Finance");
		await w.browser.evaluate(`document.querySelector("[data-wow-sidebar-icons] [aria-label=Green]").click()`);
		await w.wait(`document.querySelector('${pinButton(g.bakery)} [data-wow-sidebar-color=green]') !== null`);
		await w.browser.evaluate(`document.querySelector("[data-wow-sidebar-icons] input").focus()`);
		await w.browser.enter();
		await w.wait(closed);
		await w.wait(`document.querySelector('${pinButton(g.bakery)} [data-wow-sidebar-color=green] svg') !== null`);
		const drawn = await w.browser.evaluate<string[]>(
			`[...document.querySelectorAll('${pinButton(g.bakery)} [data-wow-sidebar-color] svg, [data-wow-sidebar-seen] [data-coding-fold="${g.bakery}"] [data-wow-sidebar-place] svg')].map((svg) => getComputedStyle(svg).fill)`,
		);
		assert.deepEqual(drawn, ["oklch(0.58 0.17 147)", "oklch(0.58 0.17 147)"]);
		// What 0.1.0 and the version after it read: strictly this shape.
		assert.deepEqual((await w.pinsOf())[0], { workspace: g.bakery });
		const [look] = await w.looksOf();
		assert.deepEqual(
			{ ...look, outline: undefined },
			{
				workspace: g.bakery,
				icon: ":account-balance",
				outline: undefined,
				color: "green",
			},
		);
		// Such a version sets an emoji: it wins, the colour stays.
		await w.pin([{ workspace: g.bakery, icon: "🥐" }, g.club, g.fair]);
		await w.wait(`document.querySelector('${pinButton(g.bakery)}').textContent === "🥐"`);
		await w.click(pinButton(g.bakery));
		await w.shows(BAKERY, "Bakery Website");
		assert.deepEqual(w.browser.errors, []);
	});

	it("shows a chosen icon in the tree without a pin, keeps the fold, and keeps the icon after unpinning", async () => {
		await w.shows(TREE);
		await menu(g.club, "Choose icon");
		await w.wait(`document.querySelector("[data-wow-sidebar-icons]") !== null`);
		await w.wait(`document.querySelectorAll("[data-wow-sidebar-icons] section").length > 5`);
		await w.browser.type("[data-wow-sidebar-icons] input", "Einstellung");
		await w.wait(`document.querySelector("[data-wow-sidebar-icons] [title=Hiring]") !== null`);
		await w.browser.evaluate(`document.querySelector("[data-wow-sidebar-icons] [title=Hiring]").click()`);
		await w.wait(`${placeIcon(g.club)}?.querySelector("svg") != null`);
		assert.equal(await w.browser.evaluate(`${placeIcon(g.bakery)}`), null);
		assert.deepEqual(await w.pinsOf(), []);
		// The fold is Pi Roam's: under the pointer its chevron takes the icon's place, and it unfolds.
		await w.wait(closed);
		await w.click(`[data-wow-sidebar-seen] [data-coding-fold="${g.club}"]`);
		await w.shows([...TREE, ...CLUB]);
		assert.equal(await w.browser.evaluate(`${placeIcon(g.club)}.checkVisibility()`), false);
		await w.browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: 600, y: 5 });
		await w.wait(`${placeIcon(g.club)}.checkVisibility()`);
		await w.click(`[data-wow-sidebar-seen] [data-coding-fold="${g.club}"]`);
		await w.shows(TREE);
		await menu(g.club, "Pin to sidebar");
		await w.wait(`document.querySelector('${pinButton(g.club)} svg') !== null`);
		await menu(g.club, "Unpin from sidebar");
		await w.wait(`${ORDER} === ""`);
		assert.equal(await w.browser.evaluate(`${placeIcon(g.club)} !== null`), true);
		// An icon that only the pin holds, from an older version, stays in the tree too.
		await w.pin([{ workspace: g.bakery, icon: "🥐" }]);
		await w.wait(`${placeIcon(g.bakery)}?.textContent === "🥐"`);
		await menu(g.bakery, "Unpin from sidebar");
		await w.wait(`${ORDER} === ""`);
		assert.equal(await w.browser.evaluate(`${placeIcon(g.bakery)}?.textContent`), "🥐");
		// And back to the folder.
		await menu(g.bakery, "Choose icon");
		await w.wait(`document.querySelector("[data-wow-sidebar-icons] [aria-label='No icon']") !== null`);
		await w.browser.evaluate(`document.querySelector("[data-wow-sidebar-icons] [aria-label='No icon']").click()`);
		await w.wait(`${placeIcon(g.bakery)} === null`);
		assert.deepEqual(
			(await w.looksOf()).map(({ workspace }) => workspace),
			[g.club],
		);
		// Pi Roam remembers a fold made by hand: not for the next test.
		await w.browser.evaluate(
			`Object.keys(localStorage).filter((key) => key.includes("pi.coding")).forEach((key) => localStorage.removeItem(key))`,
		);
		assert.deepEqual(w.browser.errors, []);
	});

	it("offers the first icons when the library can't be loaded", async () => {
		await pinned();
		await w.browser.reload();
		await w.wait(`document.querySelector('${pinButton(g.bakery)}') !== null`);
		await w.browser.evaluate(
			`void (window.fetch = ((real) => (url, ...rest) => String(url).includes("icons") ? Promise.reject(new Error("offline")) : real(url, ...rest))(window.fetch))`,
		);
		await w.click(pinButton(g.bakery), "right");
		await w.wait(`document.querySelector("[role=menuitem]") !== null`);
		await w.click("[role=menuitem]");
		await w.wait(`document.querySelector("[data-wow-sidebar-icons] output") !== null`);
		await w.browser.evaluate(`document.querySelector("[data-wow-sidebar-icons] [title=Growth]").click()`);
		await w.wait(closed);
		assert.deepEqual((await w.pinsOf())[0], { workspace: g.bakery, icon: storedIcon("growth") });
		w.browser.errors.length = 0;
	});

	it("shows the letter for an icon it doesn't know, and keeps what is stored", async () => {
		const pins = [
			{ workspace: g.bakery, icon: "icon-of-later" },
			{ workspace: g.club, icon: "🐝\ufe0e" },
			{ workspace: g.fair, icon: "👩‍🌾" },
		];
		await w.pin(pins);
		await w.wait(
			`[...document.querySelectorAll("[data-wow-sidebar-pin]")].map((b) => b.textContent).join() === "B,G,👩‍🌾"`,
		);
		await w.browser.evaluate(`document.querySelector('${pinButton(g.fair)}').focus()`);
		await w.press("ArrowLeft", "ArrowLeft", 37, SHIFT);
		await w.wait(`${ORDER} === "${[g.bakery, g.fair, g.club].join()}"`);
		assert.deepEqual(await w.pinsOf(), [pins[0], pins[2], pins[1]]);
		assert.deepEqual(w.browser.errors, []);
	});

	it("shows only what is in the pin, remembers it over a reload and never flashes the whole tree", async () => {
		await pinned();
		await w.click(pinButton(g.club));
		await w.shows(CLUB, "Garden Club");
		const { identifier } = (await w.browser.call("Page.addScriptToEvaluateOnNewDocument", {
			source: `window.seen = new Set(); const look = () => { const names = ${NAMES}; if (names.length) seen.add(${TITLE} + ":" + names.length); requestAnimationFrame(look); }; requestAnimationFrame(look);`,
		})) as { identifier: string };
		await w.browser.reload();
		await w.shows(CLUB, "Garden Club");
		const seen = await w.browser.evaluate<string[]>("[...seen]");
		await w.browser.call("Page.removeScriptToEvaluateOnNewDocument", { identifier });
		assert.ok(
			seen.every((each) => each.startsWith("Garden Club:")),
			seen.join(),
		);
		await w.click(pinButton(g.fair));
		await w.shows(["Fair permit", "Posters"], "Spring Fair");
	});

	it("starts a new session in the pin's project", async () => {
		await pinned();
		await w.click(pinButton(g.fair));
		await w.shows(["Fair permit", "Posters"], "Spring Fair");
		await w.click("[data-coding-new]");
		await w.wait(`location.pathname.includes("~new/${g.fair}") || location.href.includes("${g.fair}")`);
		await w.wait(`document.querySelector("[data-coding-start]").innerText.includes("Spring Fair")`);
		assert.equal(await w.title(), "Spring Fair");
	});

	it("goes along when something outside the pin is opened, and comes back", async () => {
		await pinned();
		await w.click(pinButton(g.bakery));
		await w.shows(BAKERY, "Bakery Website");
		const go = async (to: string) => {
			await w.browser.evaluate(
				`(() => { const a = document.createElement("a"); a.href = ${JSON.stringify(to)}; document.body.append(a); a.click(); a.remove(); })()`,
			);
		};
		// Inside another pin: that one, unfolded to the session.
		await go(w.at(g.session.fees));
		await w.shows([...CLUB, "Yearly fees"], "Garden Club");
		await w.wait(`${PRESSED} === "Garden Club"`);
		// Inside two pins: the nearest, unless what shows has it already.
		await go(w.at(g.session.permit));
		await w.wait(`${TITLE} === "Garden Club" && ${NAMES}.includes("Fair permit")`);
		// Back in the chosen one.
		await go(w.at(g.session.launch));
		await w.shows(BAKERY, "Bakery Website");
		await go(w.at(g.session.permit));
		await w.shows(["Fair permit", "Posters"], "Spring Fair");
		// A pin pressed while such a session is open stays.
		await w.click(pinButton(g.bakery));
		await w.shows(BAKERY, "Bakery Website");
		await new Promise((done) => setTimeout(done, 300));
		assert.equal(await w.title(), "Bakery Website");
		// In no pin at all: the whole tree.
		await w.pin([g.bakery]);
		await w.wait(`${ORDER} === "${g.bakery}"`);
		await go(w.at(g.session.fees));
		await w.wait(`${TITLE} === "" && ${NAMES}.includes("Yearly fees")`);
		await w.wait(`${PRESSED} === "All projects"`);
	});

	it("keeps folds and each view's scroll position", async () => {
		await pinned();
		await w.browser.size({ width: 1100, height: 330, phone: false });
		try {
			await w.click(pinButton(g.club));
			await w.shows(CLUB, "Garden Club");
			for (const place of [g.events, g.members, g.fair]) {
				await w.wait(`document.querySelector('[data-coding-fold="${place}"]') !== null`);
				await w.browser.evaluate(
					`[...document.querySelectorAll('[data-coding-fold="${place}"]')].find((f) => f.checkVisibility()).click()`,
				);
			}
			const open = [...CLUB, "Summer party", "Spring Fair", "Fair permit", "Posters", "Yearly fees"];
			await w.shows(open, "Garden Club");
			await w.browser.evaluate(`void (${SCROLLER}.scrollTop = 90)`);
			await w.wait(`${SCROLLER}.scrollTop === 90`);
			await new Promise((done) => setTimeout(done, 100));
			await w.click(pinButton(g.fair));
			await w.shows(["Fair permit", "Posters"], "Spring Fair");
			await w.click(pinButton(g.club));
			await w.shows(open, "Garden Club");
			await w.wait(`${SCROLLER}.scrollTop === 90`);
		} finally {
			await w.browser.size({ width: 1100, height: 760, phone: false });
			for (const place of [g.fair, g.members, g.events])
				await w.browser.evaluate(
					`[...document.querySelectorAll('[data-coding-fold="${place}"]')].find((f) => f.checkVisibility()).click()`,
				);
		}
	});

	it("puts a dot on a pin with something unread, not on the one that shows", async () => {
		await pinned();
		await w.unread(g.session.checkout, true);
		const dot = `document.querySelector('${pinButton(g.bakery)} [data-wow-sidebar-unread]') !== null`;
		await w.wait(dot);
		await w.wait(
			`document.querySelector('${pinButton(g.bakery)}').getAttribute("aria-label") === "Bakery Website, unread"`,
		);
		assert.equal(await w.browser.evaluate(`document.querySelectorAll("[data-wow-sidebar-unread]").length`), 1);
		await w.click(pinButton(g.bakery));
		await w.wait(`!(${dot})`);
		await w.click(pinButton(g.club));
		await w.wait(dot);
		await w.unread(g.session.checkout, false);
		await w.wait(`!(${dot})`);
	});

	it("changes the order by dragging and by keyboard, and a drag is no press", async () => {
		await pinned();
		await w.shows(TREE);
		const last = await w.browser.box(pinButton(g.fair));
		await w.browser.drag(pinButton(g.bakery), last.x + last.width / 2, last.y + last.height / 2);
		await w.wait(`${ORDER} === "${[g.club, g.fair, g.bakery].join()}"`);
		assert.equal(await w.title(), "");
		await w.browser.evaluate(`document.querySelector('${pinButton(g.bakery)}').focus()`);
		await w.press("ArrowLeft", "ArrowLeft", 37, SHIFT);
		await w.wait(`${ORDER} === "${[g.club, g.bakery, g.fair].join()}"`);
		assert.equal(await w.browser.evaluate("document.activeElement.dataset.wowSidebarPin"), g.bakery);
		await w.wait(
			`document.querySelector("[aria-live=polite]") && document.body.textContent.includes("Bakery Website: 2 of 3")`,
		);
		await w.press("ArrowRight", "ArrowRight", 39);
		assert.equal(await w.browser.evaluate("document.activeElement.dataset.wowSidebarPin"), g.fair);
		assert.deepEqual(
			await w.pinsOf(),
			[g.club, g.bakery, g.fair].map((workspace) => ({ workspace })),
		);
	});

	it("switches with the keyboard and in the command menu", async () => {
		await pinned();
		await key.next();
		await w.wait(`document.querySelector("[data-wow-sidebar-seen] [data-wow-sidebar-unread-list]") !== null`);
		await key.next();
		await w.shows(BAKERY, "Bakery Website");
		await key.next();
		await w.shows(CLUB, "Garden Club");
		for (let i = 0; i < 3; i++) await key.previous();
		await w.shows(TREE);
		await key.previous();
		await w.shows(["Fair permit", "Posters"], "Spring Fair");
		await w.press(";", "Semicolon", 186, CTRL);
		await w.press("s", "KeyS", 83);
		await w.wait(`document.activeElement instanceof HTMLInputElement`);
		await w.browser.call("Input.insertText", { text: "garden" });
		await w.wait(`document.querySelectorAll("[role=option]").length === 1`);
		await w.browser.enter();
		await w.shows(CLUB, "Garden Club");
	});

	it("is each person's own, and a pin they can't see any more is gone without an error", async () => {
		await pinned();
		await w.click(pinButton(g.club));
		await w.shows(CLUB, "Garden Club");
		const mia: PagePerson = await person(w.server, { name: "Mia", in: [g.club] }, context);
		assert.deepEqual(await w.pinsOf(mia), []);
		await w.pin([g.members, g.bakery], mia);
		assert.equal((await w.pinsOf()).length, 3);
		await w.store.setArchived({ parent: w.pi, workspace: g.club, archived: true } as never, context);
		await w.wait(`${ORDER} === "${g.bakery}"`);
		await w.shows(["Bakery Website"]);
		assert.equal(await w.browser.evaluate(`document.querySelector("[role=alert]")`), null);
		await w.store.setArchived({ parent: w.pi, workspace: g.club, archived: false } as never, context);
		await w.wait(`${ORDER} === "${[g.bakery, g.club, g.fair].join()}"`);
		assert.equal((await w.pinsOf()).length, 3);
	});

	it("keeps Pi Roam's own pinned sessions at the top of the pin they are in, and only there", async () => {
		await pinned();
		const mark = (value: boolean) =>
			w.store.setMark(
				{
					person: w.me.person,
					workspace: g.session.newsletter,
					row: g.session.newsletter,
					mark: "pi.coding.pinned",
					value,
				} as never,
				context,
			);
		await mark(true);
		try {
			const group = `[...document.querySelectorAll("[data-coding-pinned] [data-coding-row-name]")].filter((n) => n.checkVisibility()).map((n) => n.textContent).join()`;
			await w.wait(`${group} === "Newsletter"`);
			for (let i = 0; i < 2; i++) {
				await w.click(pinButton(g.club));
				await w.shows(CLUB, "Garden Club");
				await w.wait(`${group} === "Newsletter"`);
				await w.click(pinButton(g.bakery));
				await w.shows(BAKERY, "Bakery Website");
				assert.equal(await w.browser.evaluate(group), "");
			}
		} finally {
			await mark(false);
		}
	});

	it("works on a phone: a finger scrolls the row and doesn't close the drawer, a long press opens the menu", async () => {
		const more = [g.bakery, g.club, g.fair, g.events, g.members];
		for (const name of ["Choir", "Pottery", "Theatre"]) more.push(await w.project(name));
		await w.pin(more);
		await w.browser.size(PHONE);
		try {
			await w.browser.reload();
			await w.wait(`document.querySelector("[data-coding-rail-open]") !== null`);
			await w.click("[data-coding-rail-open]");
			await w.wait(`document.querySelectorAll("[data-wow-sidebar-pin]").length === 8`);
			await w.browser.settled(pinButton(g.bakery));
			const row = await w.browser.box(ROW);
			const y = row.y + row.height / 2;
			await w.browser.swipe(row.x + 230, y, row.x + 90, y);
			const scrolled = `document.querySelector("[data-wow-sidebar-pin]").parentElement.parentElement.scrollLeft`;
			await w.wait(`${scrolled} > 10`);
			assert.ok(await w.browser.evaluate(`document.querySelector("[data-coding-drawer]") !== null`));
			await w.browser.evaluate(`document.querySelector('${pinButton(g.club)}').click()`);
			await w.shows(CLUB, "Garden Club");
			await w.wait(
				`(() => { const p = document.querySelector('${pinButton(g.club)}').getBoundingClientRect(); return p.left >= 0 && p.right < 320; })()`,
			);
			await w.browser.settled(pinButton(g.club));
			const pin = await w.browser.box(pinButton(g.club));
			const at = { x: pin.x + pin.width / 2, y: pin.y + pin.height / 2 };
			await w.browser.call("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at] });
			await w.wait(`document.querySelectorAll("[role=menuitem]").length === 4`);
			await w.browser.call("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
			assert.ok(await w.browser.evaluate(`document.querySelectorAll("[role=menuitem]").length === 4`));
			await w.press("Escape", "Escape", 27);
		} finally {
			await w.browser.size(DESKTOP);
		}
	});

	it("keeps the pin that shows in sight in a long row", async () => {
		const children = (await w.store.children(w.pi, context)).map(({ workspace }) => workspace);
		await w.pin([...new Set([...children, g.events, g.fair, g.members])]);
		await w.browser.size({ width: 1000, height: 700, phone: false });
		await w.wait(`document.querySelectorAll("[data-wow-sidebar-pin]").length === 8`);
		await w.browser.evaluate(
			`document.querySelector("[data-coding-sidebar]").style.setProperty("--rail-width", "240px")`,
		);
		await key.previous();
		await w.wait(`${PRESSED} === "Members"`);
		await w.wait(
			`(() => { const p = document.querySelector("${ROW} [aria-pressed=true]"); const r = p.parentElement.parentElement; const a = p.getBoundingClientRect(), b = r.getBoundingClientRect(); return r.scrollWidth > r.clientWidth && a.left >= b.left - 1 && a.right <= b.right + 1; })()`,
		);
	});

	it("goes back to the whole tree when the pin that shows is unpinned, also after pinning it again", async () => {
		await pinned();
		await w.click(pinButton(g.fair));
		await w.shows(["Fair permit", "Posters"], "Spring Fair");
		await w.click(pinButton(g.fair), "right");
		const unpin = `[...document.querySelectorAll("[role=menuitem]")].find((i) => i.textContent === "Unpin from sidebar")`;
		await w.wait(unpin);
		await w.browser.evaluate(`${unpin}.click()`);
		await w.wait(`${ORDER} === "${[g.bakery, g.club].join()}" && ${TITLE} === ""`);
		await w.wait(`${PRESSED} === "All projects"`);
		await pinned();
		assert.equal(await w.title(), "");
	});

	it("drops a pin whose project the person loses access to, without an error", async () => {
		const own = await world({ as: (server) => person(server, { name: "Mia" }, context) });
		try {
			const at = await gardenAndBakery(own);
			const party = { kind: "person", person: own.me.person } as const;
			const { person: by } = await owner(own.server, context);
			for (const workspace of [at.bakery, at.club])
				await own.store.setRole(
					{
						workspace,
						party,
						role: "editor",
						by: { kind: "person", person: by },
						source: { kind: "person", person: by },
					} as never,
					context,
				);
			await own.pin([at.bakery, at.club]);
			await own.open(APP);
			await own.wait(`${ORDER} === "${[at.bakery, at.club].join()}"`);
			await own.click(pinButton(at.club));
			await own.shows(CLUB, "Garden Club");
			await own.store.unsetRole({ workspace: at.club, party } as never, context);
			await own.wait(`${ORDER} === "${at.bakery}"`);
			await own.shows(["Bakery Website"]);
			assert.equal(await own.browser.evaluate(`document.querySelector("[role=alert]")`), null);
			assert.deepEqual(own.browser.errors, []);
			assert.equal((await own.pinsOf()).length, 2);
		} finally {
			await own.end();
		}
	});

	it("comes and goes with the plugin on an open page, and leaves the normal sidebar", async () => {
		const own = await world({ plugin: false });
		try {
			const at = await gardenAndBakery(own);
			await own.open(APP);
			await own.shows(TREE);
			await cp(own.copy.dir, join(own.server.userRoot, "wow-sidebar"), { recursive: true });
			await own.server.apply(context);
			await own.wait(`document.querySelector("${ROW}") !== null`);
			await own.list("tree");
			await own.pin([at.club]);
			await own.wait(`${ORDER} === "${at.club}"`);
			await own.click(pinButton(at.club));
			await own.shows(CLUB, "Garden Club");
			const turn = (on: boolean) =>
				own.as(own.me, async (ctx) => {
					const plugins = await ctx.get(ControlPlugins, {});
					const answer = await plugins.switch({ plugins: ["wow.sidebar"], on } as never, ctx);
					assert.equal(answer.kind, "delivered", JSON.stringify(answer));
				});
			await turn(false);
			await own.wait(
				`document.querySelector("${ROW}") === null && document.querySelector("[data-wow-sidebar-rail]") === null`,
			);
			await own.shows(TREE);
			await turn(true);
			await own.shows(CLUB, "Garden Club");
			assert.deepEqual(own.browser.errors, []);
		} finally {
			await own.end();
		}
	});
});
