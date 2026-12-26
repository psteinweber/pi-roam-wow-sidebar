// A website's icon in a real browser. Skipped without PI_ROAM_BROWSER_TESTS=1 and CHROMIUM_BIN.
import assert from "node:assert/strict";
import { after, before, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, until } from "@earendil-works/pi-roam/v1";
import { BROWSER_SKIP, person, within } from "@earendil-works/pi-roam/v1/testing";
import { faviconKey, sourceOf } from "../favicon.ts";
import { Favicon, Favicons } from "../own.ts";
import { EVIL_SVG, PNG } from "./sites.ts";
import { APP, gardenAndBakery, pinButton, type World, world } from "./world.ts";

const options = { skip: BROWSER_SKIP, timeout: 120_000 };
let w: World;
before(async () => {
	if (!BROWSER_SKIP) w = await world({ sites: fileURLToPath(new URL("./sites.ts", import.meta.url)) });
}, options);
after(() => w?.end());

it("takes a website's icon for a folder and a space, keeps only its own bitmap, and replaces it", options, async () => {
	const { bakery } = await gardenAndBakery(w);
	await w.pin([bakery]);
	await w.look([{ workspace: bakery, color: "teal" }]);
	await w.space([{ id: "space-week", name: "My week" }]);
	await w.open(APP);
	const line = `[...document.querySelectorAll("[data-wow-sidebar-icons] button")].find((b) => b.textContent.includes(".example"))`;
	const ask = async (id: string, address: string) => {
		await w.wait(`document.querySelector("[role=menuitem]") === null && document.querySelector('${pinButton(id)}')`);
		await w.click(pinButton(id), "right");
		const item = `[...document.querySelectorAll("[role=menuitem]")].find((i) => /^(Choose|Change) icon$/.test(i.textContent))`;
		await w.wait(item);
		await w.browser.evaluate(`${item}.click()`);
		await w.wait(`document.activeElement.closest("[data-wow-sidebar-icons]") !== null`);
		await w.browser.call("Input.insertText", { text: address });
		await w.wait(`${line}?.textContent === "Use the icon of ${new URL(`https://${address}`).host}"`);
		await w.browser.enter();
	};
	const source = (id: string) => `document.querySelector('${pinButton(id)} img')?.src`;
	const closed = `document.querySelector("[data-wow-sidebar-icons]") === null`;

	await ask(bakery, "bakery.example/");
	await w.wait(`${closed} && ${source(bakery)}`);
	const shown = await w.browser.evaluate<string>(source(bakery));
	const base64 = shown.replace("data:image/png;base64,", "");
	assert.equal(sourceOf(base64), shown);
	assert.ok(!Buffer.from(base64, "base64").includes("script"));
	const [look] = await w.looksOf();
	assert.match(look?.icon ?? "", /^:site-/);
	assert.equal(look?.color, "teal");
	// The SVG's rectangle was drawn; its script and handler didn't run, and its picture wasn't asked for.
	assert.deepEqual(
		await w.browser.evaluate(`(async () => {
			const image = document.querySelector('${pinButton(bakery)} img');
			const canvas = document.createElement("canvas");
			canvas.width = canvas.height = 1;
			const pen = canvas.getContext("2d");
			pen.drawImage(image, 0, 0, 1, 1);
			return [image.naturalWidth, [...pen.getImageData(0, 0, 1, 1).data], window.hacked ?? null, document.title === "hacked", performance.getEntriesByType("resource").some((r) => r.name.includes("tracker"))];
		})()`),
		[96, [204, 0, 0, 255], null, false, false],
	);

	await ask("space-week", "garden.example/favicon.ico");
	await w.wait(`${closed} && ${source("space-week")}`);
	assert.notEqual(await w.browser.evaluate(source("space-week")), shown);
	await w.open(APP);
	await w.wait(`${source(bakery)} === ${JSON.stringify(shown)} && ${source("space-week")}`);

	await ask(bakery, "liar.example");
	await w.wait(
		`document.querySelector("[data-wow-sidebar-icons] output")?.textContent.startsWith("Can't find a favicon there.")`,
	);
	await w.browser.type("[data-wow-sidebar-icons] input", "🦔");
	await w.wait(`document.querySelector('${pinButton(bakery)}').textContent === "🦔"`);
});

it("refuses to store anything else, also from a request made by hand", options, async () => {
	const svg = Buffer.from(EVIL_SVG).toString("base64");
	await w.as(w.me, async (ctx) => {
		const icons = await ctx.get(Favicons, {});
		for (const base64 of [
			`data:image/svg+xml;base64,${svg}`,
			svg,
			"https://example.com/icon.png",
			btoa("<html></html>"),
		])
			await assert.rejects(icons.save({ base64 }, ctx), /not a small PNG/);
	});
	// What is stored is its person's alone.
	const read = (who: typeof w.me, key: string) =>
		w.as(who, async (ctx) => {
			const picture = await ctx.get(Favicon, { key });
			return until(picture.base64, (value) => typeof value === "string", within("a picture", ctx));
		});
	const base64 = PNG.toString("base64");
	const { icon } = await w.as(w.me, async (ctx) => (await ctx.get(Favicons, {})).save({ base64 }, ctx));
	const key = faviconKey(icon) as string;
	assert.equal(await read(w.me, key), base64);
	assert.equal(await read(await person(w.server, { name: "Mia" }, context), key), "");
});
