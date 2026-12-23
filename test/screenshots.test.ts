// The pictures: the plugin in a real browser on a throwaway server, with invented projects. Skipped without
// PI_ROAM_BROWSER_TESTS=1 and CHROMIUM_BIN. They land in PI_ROAM_SHOTS, else /tmp/pi-roam-shots/. The numbered
// `frame-` ones are the steps of a switch, the `docs-` ones are the README's.
import { it } from "node:test";
import { MyPreferences } from "@earendil-works/pi-roam/v1/preferences";
import { BROWSER_SKIP, PHONE } from "@earendil-works/pi-roam/v1/testing";
import { storedIcon } from "../icons.ts";
import { APP, gardenAndBakery, pinButton, ROW, world } from "./world.ts";

const WIDTH = 460;

it("takes the pictures", { skip: BROWSER_SKIP, timeout: 200_000 }, async () => {
	const w = await world({ viewport: { width: 1100, height: 640, phone: false } });
	try {
		const { bakery, club, events, fair, members, session } = await gardenAndBakery(w);
		const library = await w.project("Neighbourhood library reading evenings 2027");
		await w.session(library, "Find speakers for the opening evening in the big room");
		await w.session(library, "Book the room");
		await w.unread(session.permit, true);
		await w.open(APP);
		await w.wait(`document.querySelector("${ROW}") !== null`);
		await w.shot("1-first-use", WIDTH);
		await w.pin([
			{ workspace: bakery, icon: storedIcon("food") },
			{ workspace: club, icon: storedIcon("nature") },
			{ workspace: fair, icon: storedIcon("goals") },
			library,
		]);
		await w.wait(`document.querySelectorAll("[data-wow-sidebar-pin]").length === 4`);
		await w.shot("2-all-projects", WIDTH);
		await w.browser.evaluate(`document.querySelector('[data-coding-fold="${club}"]')?.click()`);
		await w.click(pinButton(bakery));
		await w.shot("3-bakery", WIDTH);
		await w.click(pinButton(club));
		for (const place of [events, fair, members]) {
			const fold = `[...document.querySelectorAll('[data-coding-fold="${place}"]')].find((f) => f.checkVisibility())`;
			await w.wait(`${fold} !== undefined`);
			await w.browser.evaluate(`${fold}.click()`);
		}
		await w.shot("4-garden-club-nested", WIDTH);
		await w.browser.colorScheme("dark");
		await w.shot("5-dark", WIDTH);
		await w.browser.colorScheme("light");
		await w.click(pinButton(library));
		await w.shot("6-long-names", WIDTH);
		await w.click(pinButton(library), "right");
		await w.wait(`document.querySelector("[role=menuitem]") !== null`);
		await w.shot("7-menu", WIDTH);
		await w.click("[role=menuitem]");
		await w.wait(`document.querySelector("[data-wow-sidebar-icons]") !== null`);
		await w.shot("8-choose-an-icon", WIDTH);
		await w.browser.colorScheme("dark");
		await w.shot("8-choose-an-icon-dark", WIDTH);
		await w.browser.colorScheme("light");
		await w.press("Escape", "Escape", 27);
		await w.wait(`document.querySelector("[data-wow-sidebar-icons]") === null`);

		// A switch step by step: a picture takes longer than a frame, so the slide is held at each.
		await w.browser.evaluate(
			`(() => { const c = document.createElement("div"); c.id = "pointer"; c.style.cssText = "position:fixed;z-index:9999;width:18px;height:18px;margin:-9px;border-radius:50%;background:#0006;pointer-events:none"; document.body.append(c); })()`,
		);
		let frame = 0;
		const still = async () => {
			await w.frame(`frame-${String(frame++).padStart(3, "0")}`, WIDTH);
		};
		await w.click(`${ROW} [aria-label='All projects']`);
		await w.browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: 450, y: 5 });
		await new Promise((done) => setTimeout(done, 500));
		for (const to of [
			pinButton(bakery),
			pinButton(club),
			pinButton(fair),
			pinButton(library),
			"[aria-label='All projects']",
		]) {
			await w.browser.evaluate(
				`(() => { const r = document.querySelector(${JSON.stringify(to)}).getBoundingClientRect(); const p = document.getElementById("pointer"); p.style.left = r.x + r.width / 2 + "px"; p.style.top = r.bottom + "px"; })()`,
			);
			await still();
			await w.browser.evaluate(
				`new Promise((done) => { document.querySelector(${JSON.stringify(to)}).click(); setTimeout(() => { for (const a of document.querySelector("[data-wow-sidebar-seen]").getAnimations({ subtree: true })) a.pause(); done(); }, 60); })`,
			);
			for (const at of [0, 30, 60, 90, 120, 150, 179]) {
				await w.browser.evaluate(
					`document.querySelector("[data-wow-sidebar-seen]").getAnimations({ subtree: true }).forEach((a) => { a.currentTime = ${at}; })`,
				);
				await still();
			}
			await w.browser.evaluate(
				`document.querySelector("[data-wow-sidebar-seen]").getAnimations({ subtree: true }).forEach((a) => a.finish())`,
			);
			await still();
		}
		await w.browser.evaluate(`document.getElementById("pointer").remove()`);

		const many = [];
		for (const name of ["Choir", "Chess evening", "Bike repair", "Museum tour", "Pottery", "Theatre", "Youth camp"])
			many.push(await w.project(name));
		await w.pin([
			{ workspace: bakery, icon: storedIcon("food") },
			{ workspace: club, icon: storedIcon("nature") },
			{ workspace: fair, icon: storedIcon("goals") },
			library,
			...many,
		]);
		await w.wait(`document.querySelectorAll("[data-wow-sidebar-pin]").length === 11`);
		await w.browser.evaluate(`document.querySelector('${pinButton(many[2] as string)}').click()`);
		await w.shot("9-many-pins", WIDTH);
		const toggle = (words: string) =>
			w.browser.evaluate(
				`[...document.querySelectorAll("button")].find((b) => b.getAttribute("aria-label")?.toLowerCase() === "${words}").click()`,
			);
		await toggle("collapse sidebar");
		await w.shot("10-collapsed", WIDTH);
		await toggle("expand sidebar");
		await w.browser.size(PHONE);
		await w.browser.reload();
		await w.wait(`document.querySelector("[data-coding-rail-open]") !== null`);
		await w.browser.evaluate(`document.querySelector('${pinButton(club)}')?.click()`);
		await w.click("[data-coding-rail-open]");
		await w.browser.settled(pinButton(club));
		await w.browser.evaluate(`document.querySelector('${pinButton(club)}').click()`);
		await w.shot("11-phone");
		await w.browser.evaluate(
			`document.querySelector('${pinButton(club)}').dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, clientX: 90, clientY: 700 }))`,
		);
		await w.wait(`document.querySelector("[role=menuitem]") !== null`);
		await w.browser.settled("[role=menuitem]");
		await w.browser.evaluate(`document.querySelector("[role=menuitem]").click()`);
		await w.wait(`document.querySelector("[data-wow-sidebar-icons]") !== null`);
		await w.shot("11-phone-icons");
		await w.browser.size({ width: 1100, height: 640, phone: false });
		await w.as(w.me, async (ctx) =>
			(await ctx.get(MyPreferences, { key: "pi.chrome.language" })).set({ version: 1, value: "de" }, ctx),
		);
		await w.pin([]);
		await w.open(APP);
		await w.wait(`document.querySelector("${ROW}")?.textContent.includes("Projekt hier anheften")`);
		await w.shot("12-german", WIDTH);
	} finally {
		await w.end();
	}
});

it("takes the README's pictures", { skip: BROWSER_SKIP, timeout: 120_000 }, async () => {
	const SIDEBAR = 303;
	const DRAWER = 320;
	const w = await world({ viewport: { width: 1100, height: 470, phone: false } });
	try {
		const { bakery, club, events, fair, session } = await gardenAndBakery(w);
		const library = await w.project("Reading Room");
		await w.session(library, "Book the speakers");
		await w.unread(session.checkout, true);
		await w.pin([
			{ workspace: bakery, icon: storedIcon("shop") },
			{ workspace: club, icon: storedIcon("nature") },
			{ workspace: fair, icon: storedIcon("calendar") },
			{ workspace: library, icon: storedIcon("books") },
		]);
		await w.open(APP);
		await w.wait(`document.querySelectorAll("[data-wow-sidebar-pin]").length === 4`);
		await w.click(pinButton(club));
		const fold = `[...document.querySelectorAll('[data-coding-fold="${events}"]')].find((f) => f.checkVisibility())`;
		await w.wait(`${fold} !== undefined`);
		await w.browser.evaluate(`${fold}.click()`);
		await w.wait(`document.querySelector("[data-wow-sidebar-unread]") !== null`);
		await w.shot("docs-sidebar", SIDEBAR);
		await w.browser.colorScheme("dark");
		await w.shot("docs-dark", SIDEBAR);
		await w.browser.colorScheme("light");
		await w.click(pinButton(club), "right");
		await w.wait(`document.querySelector("[role=menuitem]") !== null`);
		await w.click("[role=menuitem]");
		await w.wait(`document.querySelector("[data-wow-sidebar-icons]") !== null`);
		await w.shot("docs-icons", SIDEBAR);
		await w.press("Escape", "Escape", 27);
		await w.browser.size({ ...PHONE, height: 600 });
		await w.browser.reload();
		await w.wait(`document.querySelector("[data-coding-rail-open]") !== null`);
		await w.click("[data-coding-rail-open]");
		await w.browser.settled(pinButton(club));
		await w.shot("docs-phone", DRAWER);
	} finally {
		await w.end();
	}
});
