// All things in the calm list, in a real browser: nothing else in it moves or changes, and settings share the columns of
// the sessions. Skipped without PI_ROAM_BROWSER_TESTS=1 and CHROMIUM_BIN.
import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { InstructionsKind } from "@earendil-works/pi-roam/v1/prompt";
import { makeThing, Things } from "@earendil-works/pi-roam/v1/server";
import { BROWSER_SKIP } from "@earendil-works/pi-roam/v1/testing";
import { DESKTOP } from "../list.ts";
import { APP, planted, world } from "./world.ts";

const SEEN = "[data-wow-sidebar-seen]";
const SWITCH = "[data-coding-things-switch]";
const SETTING = `${SEEN} [data-wow-sidebar-line=setting]`;
/** Sessions and headings: what each says, how high it is, and where its words start. */
const STAYS = `JSON.stringify([...document.querySelectorAll("${SEEN} :is([data-wow-sidebar-line=row], [data-wow-sidebar-line=main], [data-wow-sidebar-line=sub])")].map((l) => { const n = [...l.querySelectorAll("[data-coding-row-name]")].at(-1); return [l.dataset.wowSidebarKey, l.textContent, l.offsetHeight, n.getBoundingClientRect().x, getComputedStyle(n).font]; }))`;

it("adds settings to the calm list", { skip: BROWSER_SKIP, timeout: 120_000 }, async () => {
	const w = await world({ viewport: { width: 1000, height: 1600, phone: false }, listing: "calm" });
	try {
		const p = await planted(w, {
			"+Garden Club": { Newsletter: 5, "+Events": { "Summer party": 40 } },
			"+Kitchen": { "Lemon tart": 90 },
		});
		const by = { kind: "person", person: w.me.person } as const;
		await w.server.host.root(async (ctx) => {
			const things = await ctx.get(Things, {});
			const input = { text: "Water the tulips." };
			await makeThing(
				things,
				InstructionsKind,
				{ workspace: p.at("Garden Club"), name: "Club rules", input, by },
				ctx,
			);
		}, context);
		await w.open(APP);
		await p.unfold();
		await w.wait(`document.querySelectorAll("${SEEN} [data-wow-sidebar-line=row]").length === 3`);
		const mode = async (name: string) => {
			await w.click(SWITCH);
			await w.wait(`document.querySelector("${SWITCH}").dataset.codingThingsSwitch === "${name}"`);
			await w.wait(`(document.querySelector("${SETTING}") !== null) === ${name === "all"}`);
		};
		const before = await w.browser.evaluate<string>(STAYS);
		await mode("all");
		await w.wait(`document.querySelectorAll("${SETTING}").length > 5`);
		assert.equal(await w.browser.evaluate(STAYS), before);
		await mode("none");
		assert.equal(await w.browser.evaluate(STAYS), before);
		await mode("content");
		assert.equal(await w.browser.evaluate(STAYS), before);
		await mode("all");

		const events = `${SEEN} [data-wow-sidebar-key="above ${p.at("Events")}"] button`;
		await w.wait(`document.querySelector('${events}') !== null`);
		const count = await w.browser.evaluate<number>(`document.querySelectorAll("${SETTING}").length`);
		await w.click(events);
		await w.wait(`document.querySelectorAll("${SETTING}").length > ${count}`);
		assert.equal(await w.browser.evaluate(`document.querySelector('${events}').ariaExpanded`), "true");
		// The middle of the icon and the start of the words, of the sessions and of all lines of settings.
		const columns = await w.browser.evaluate<string[]>(
			`[...new Set([...document.querySelectorAll("${SEEN} :is([data-wow-sidebar-line=row], [data-wow-sidebar-line=setting], [data-wow-sidebar-line=settings])")].map((l) => { const i = l.querySelector("svg").getBoundingClientRect(); const n = l.querySelector("[data-coding-row-name], button > span:nth-child(2)"); return [Math.round(i.x + i.width / 2), Math.round(n.getBoundingClientRect().x)].join(); }))]`,
		);
		assert.equal(columns.length, 1, columns.join(" | "));
		assert.deepEqual(
			await w.browser.evaluate(
				`[...new Set([...document.querySelectorAll("${SEEN} :is([data-wow-sidebar-line=setting], [data-wow-sidebar-line=settings])")].map((l) => l.getBoundingClientRect().height))]`,
			),
			[DESKTOP.setting * 16],
		);
		assert.equal(await w.browser.evaluate(`document.querySelector("${SETTING} [data-wow-sidebar-thing]")`), null);

		// A press opens it, and it alone has the look of the open one.
		const rules = `[...document.querySelectorAll("${SETTING}")].find((l) => l.textContent === "Club rules")`;
		await w.browser.evaluate(`${rules}.querySelector("a").click()`);
		await w.wait(`${rules}.querySelector("a[aria-current=page]") !== null`);
		await w.wait(`location.href.includes(${rules}.dataset.codingItem)`);
		const fill = (line: string) => `getComputedStyle(${line}.firstElementChild).backgroundColor`;
		assert.notEqual(await w.browser.evaluate(fill(rules)), "rgba(0, 0, 0, 0)");

		// What is in a session, from its menu.
		const item = (words: string) =>
			`[...document.querySelectorAll("[role=menuitem]")].find((i) => i.textContent === "${words}")`;
		const session = `${SEEN} [data-wow-sidebar-key="session ${p.at("Newsletter")}"]`;
		await w.click(`${SEEN} [data-coding-row="${p.at("Newsletter")}"]`, "right");
		await w.wait(item("Show what is in it"));
		await w.browser.evaluate(`${item("Show what is in it")}.click()`);
		await w.wait(`document.querySelector('${session}') !== null`);
		await w.click(`${session} button`);
		await w.wait(`document.querySelector('${session}') === null`);
		// Folded with its folder.
		await w.click(`${SEEN} [data-coding-row="${p.at("Garden Club")}"]`);
		await w.wait(`${rules} === undefined`);
		assert.deepEqual(w.browser.errors, []);
	} finally {
		await w.end();
	}
});
