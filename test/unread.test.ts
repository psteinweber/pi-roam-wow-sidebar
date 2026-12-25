// The Unread view and muting in a real browser. Skipped without PI_ROAM_BROWSER_TESTS=1 and CHROMIUM_BIN.
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { BROWSER_SKIP, owner, PHONE, person } from "@earendil-works/pi-roam/v1/testing";
import { APP, NAMES, pinButton, planted, ROW, type World, world } from "./world.ts";

const SEEN = "[data-wow-sidebar-seen]";
const SWITCH = "[data-wow-sidebar-unread-switch]";

describe("unread and mute", { skip: BROWSER_SKIP, timeout: 300_000 }, () => {
	let w: World;
	let p: Awaited<ReturnType<typeof planted>>;
	/** Later than every read mark so far: a mark only rises. */
	let clock = Date.now();
	const news = async (...names: string[]) => {
		for (const name of names) {
			clock += 2_000;
			await w.unread(p.at(name), true, w.me, clock);
		}
	};
	const readAll = async () => {
		clock += 2_000;
		for (const name of ["Compare flour prices", "December issue", "Job ad for a baker", "Noise rules", "Poster"])
			await w.unread(p.at(name), false, w.me, clock);
	};
	before(async () => {
		w = await world({ viewport: { width: 1000, height: 1200, phone: false } });
		p = await planted(w, {
			"+Events": { "Plan the summer party": 12, "+Permits": { "Noise rules": 2900 } },
			"+Kitchen": { "+Suppliers": { "Compare flour prices": 40, "Order boxes": 6000 } },
			"+Marketing": { Newsletter: { "December issue": 20, Poster: 30 } },
			People: { "Job ad for a baker": 10 },
		});
	});
	after(() => w?.end());
	beforeEach(async () => {
		await readAll();
		await w.mute([]);
		await w.pin([p.at("Kitchen"), p.at("Marketing")]);
		await w.open(APP);
		await w.wait(`document.querySelector('${pinButton(p.at("Marketing"))}') !== null`);
		await w.click(`${ROW} [aria-label='All projects']`);
		await p.unfold();
	});

	const list = `[...document.querySelectorAll("${SEEN} [data-wow-sidebar-unread-item] [data-coding-row-name]")].map((n) => n.textContent).join()`;
	const some = `document.querySelector("${SWITCH}").dataset.wowSidebarUnreadSwitch`;
	const pinDots = `[...document.querySelectorAll("[data-wow-sidebar-pin]:has([data-wow-sidebar-unread])")].map((b) => b.getAttribute("aria-label")).join()`;
	const treeDots = `[...document.querySelectorAll("${SEEN} [data-wow-sidebar-unread-inside]")].map((d) => d.closest("[data-coding-item]").querySelector("[data-coding-row-name]").textContent).join()`;
	const markOf = (name: string) =>
		`(document.querySelector('${SEEN} :is([data-coding-item="${p.at(name)}"], [data-wow-sidebar-unread-item="${p.at(name)}"]) > :first-child [data-session-mark]')?.dataset.sessionMark ?? "")`;
	const bells = `[...document.querySelectorAll("${SEEN} [data-wow-sidebar-muted]")].map((d) => d.closest("[data-coding-item]").querySelector("[data-coding-row-name]").textContent).join()`;
	const row = (name: string) => `${SEEN} [data-coding-row="${p.at(name)}"]`;
	const menu = async (name: string, words: string) => {
		const item = `[...document.querySelectorAll("[role=menuitem]")].find((i) => i.textContent === "${words}")`;
		await w.click(row(name), "right");
		await w.wait(item);
		await w.browser.evaluate(`${item}.click()`);
		await w.wait(`document.querySelector("[role=menuitem]") === null`);
	};
	const toUnread = async () => {
		await w.click(SWITCH);
		await w.wait(`document.querySelector("${SEEN} [data-wow-sidebar-unread-list]") !== null`);
	};

	it("lists what is unread at any depth, the newest first, with where it is", async () => {
		await w.wait(`${some} === "none"`);
		await toUnread();
		await w.wait(`document.querySelector("${SEEN}").innerText.includes("All caught up")`);
		await news("Noise rules", "Compare flour prices", "December issue");
		await w.wait(`${list} === "December issue,Compare flour prices,Noise rules"`);
		assert.equal(await w.browser.evaluate(some), "some");
		assert.equal(await w.browser.evaluate(`document.querySelector("${SWITCH}").ariaPressed`), "true");
		assert.deepEqual(
			await w.browser.evaluate(
				`[...document.querySelectorAll("${SEEN} [data-wow-sidebar-unread-item]")].map((i) => i.lastElementChild.textContent)`,
			),
			["Marketing › Newsletter", "Kitchen › Suppliers", "Events › Permits"],
		);
		assert.ok(!(await w.browser.evaluate<string>(`document.querySelector("${SWITCH}").textContent`)).match(/\d/));
		// It is remembered, like a pin.
		await w.browser.reload();
		await w.wait(`${list} === "December issue,Compare flour prices,Noise rules"`);
	});

	it("keeps a session that is opened from it until the person leaves, and doesn't go anywhere else", async () => {
		await news("Noise rules", "December issue");
		await toUnread();
		await w.wait(`${list} === "December issue,Noise rules"`);
		await w.click(row("December issue"));
		await w.wait(`location.pathname.includes("${p.at("December issue")}")`);
		assert.notEqual(await w.browser.evaluate(markOf("Noise rules")), "");
		clock += 2_000;
		await w.unread(p.at("December issue"), false, w.me, clock);
		await w.wait(`${markOf("December issue")} === ""`);
		assert.equal(await w.browser.evaluate(`${list}.split(",").sort().join()`), "December issue,Noise rules");
		assert.equal(await w.browser.evaluate(`document.querySelector("${SWITCH}").ariaPressed`), "true");
		assert.equal(await w.browser.evaluate(`document.querySelector('${row("December issue")}').ariaCurrent`), "page");
		// It shows what goes on in it although it is in no list any more.
		await w.store.setFacts(
			{ row: p.at("December issue"), kind: SessionWorkspace.name, attention: "working" } as never,
			context,
		);
		await w.wait(`${markOf("December issue")} === "working"`);
		await w.store.setFacts(
			{ row: p.at("December issue"), kind: SessionWorkspace.name, attention: "none" } as never,
			context,
		);
		await w.click(`${ROW} [aria-label='All projects']`);
		await w.wait(`${NAMES}.includes("Events")`);
		await toUnread();
		await w.wait(`${list} === "Noise rules"`);
		assert.deepEqual(w.browser.errors, []);
	});

	it("mutes a session: no dot anywhere and not in the list, but its other marks stay", async () => {
		await news("Compare flour prices");
		await w.wait(`${markOf("Compare flour prices")} === "unread" && ${pinDots} === "Kitchen, unread"`);
		await menu("Compare flour prices", "Mute");
		await w.wait(`${markOf("Compare flour prices")} === "" && ${pinDots} === "" && ${some} === "none"`);
		await w.wait(`${bells} === "Compare flour prices"`);
		assert.deepEqual(await w.mutesOf(), [{ workspace: p.at("Compare flour prices"), muted: true }]);
		await w.click(`${SEEN} [data-coding-fold="${p.at("Kitchen")}"]`);
		assert.equal(await w.browser.evaluate(treeDots), "");
		await w.click(`${SEEN} [data-coding-fold="${p.at("Kitchen")}"]`);
		for (const attention of ["working", "failed"]) {
			await w.store.setFacts(
				{ row: p.at("Compare flour prices"), kind: SessionWorkspace.name, attention } as never,
				context,
			);
			await w.wait(`${markOf("Compare flour prices")} === "${attention}"`);
		}
		await w.store.setFacts(
			{ row: p.at("Compare flour prices"), kind: SessionWorkspace.name, attention: "none" } as never,
			context,
		);
		// Pi Roam's own read mark was never touched: the dot is back at once.
		await menu("Compare flour prices", "Unmute");
		await w.wait(`${markOf("Compare flour prices")} === "unread" && ${pinDots} === "Kitchen, unread"`);
		await w.wait(`${bells} === ""`);
		assert.deepEqual(await w.mutesOf(), []);
	});

	it("mutes a place with all in it, also what is made later, and a single session in it can be heard", async () => {
		await menu("Marketing", "Mute");
		await w.wait(`${bells} === "Marketing"`);
		await news("December issue", "Poster");
		const later = await w.session(p.at("Newsletter"), "January issue");
		clock += 2_000;
		await w.unread(later, true, w.me, clock);
		await w.click(`${SEEN} [data-coding-fold="${p.at("Newsletter")}"]`);
		await w.wait(`${NAMES}.includes("January issue")`);
		await new Promise((done) => setTimeout(done, 300));
		assert.equal(await w.browser.evaluate(`${markOf("Poster")} + ${pinDots} + ${some}`), "none");
		await menu("Poster", "Unmute");
		await w.wait(`${markOf("Poster")} === "unread" && ${pinDots} === "Marketing, unread" && ${some} === "some"`);
		await toUnread();
		await w.wait(`${list} === "Poster"`);
		// From the list: gone at once.
		await menu("Poster", "Mute");
		await w.wait(`${list} === ""`);
		assert.deepEqual(await w.mutesOf(), [{ workspace: p.at("Marketing"), muted: true }]);
		await w.unread(later, false, w.me, clock + 1);
	});

	it("is each person's own, and one who sees only some places has them all in the list", async () => {
		await news("December issue", "Noise rules");
		await w.mute([{ workspace: p.at("Marketing"), muted: true }]);
		await w.wait(`${some} === "some" && ${pinDots} === ""`);
		const own = await world({
			as: (server) => person(server, { name: "Mia" }, context),
			viewport: { width: 1000, height: 1000, phone: false },
		});
		try {
			const party = { kind: "person", person: own.me.person } as const;
			const by = { kind: "person", person: (await owner(own.server, context)).person } as const;
			await own.session(await own.project("Kitchen"), "Oven");
			for (const [at, [name, inside]] of [["Events", "Permit"] as const, ["Shop", "Hours"] as const].entries()) {
				const place = await own.project(name);
				const session = await own.session(place, inside);
				await own.store.setRole({ workspace: place, party, role: "editor", by, source: by } as never, context);
				await own.unread(session, true, own.me, Date.now() + 1_000 * at);
			}
			await own.open(APP);
			await own.wait(`document.querySelector("${SWITCH}")?.dataset.wowSidebarUnreadSwitch === "some"`);
			assert.deepEqual(await own.mutesOf(), []);
			await own.click(SWITCH);
			await own.wait(`${list} === "Hours,Permit"`);
			assert.deepEqual(own.browser.errors, []);
		} finally {
			await own.end();
		}
	});

	it("works on a phone, and without any pin", async () => {
		await news("Noise rules");
		await w.pin([]);
		await w.browser.size(PHONE);
		await w.browser.reload();
		await w.wait(`document.querySelector("[data-coding-rail-open]") !== null`);
		await w.click("[data-coding-rail-open]");
		await w.browser.settled(SWITCH);
		// The drawer slides in.
		await w.wait(`document.querySelector("[data-coding-drawer]").getBoundingClientRect().x === 0`);
		await new Promise((done) => setTimeout(done, 400));
		await w.click(SWITCH);
		await w.wait(`${list} === "Noise rules"`);
		await w.browser.size({ width: 1000, height: 1200, phone: false });
	});
});
