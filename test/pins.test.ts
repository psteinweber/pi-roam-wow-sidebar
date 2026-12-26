// The pure parts: changes of the pins, where the sidebar goes, and what a pin shows.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { it } from "node:test";
import { checkValue } from "@earendil-works/pi-roam/v1";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { emojiIn, faceOf, ICON_NAMES, ICONS, lettersOf, storedIcon } from "../icons.ts";
import { type Library, readLibrary, searchLibrary } from "../library.ts";
import { COLORS, colorOf, looksOf, placesWithIcon, withLook } from "../looks.ts";
import { messages } from "../messages.ts";
import { isMuted, mutesOf, withMute } from "../mutes.ts";
import { ICON_MAX, Looks, Mutes, type Pin, Pins, type StoredMute } from "../own.ts";
import { added, detourTo, moved, removed, UNREAD, withIcon } from "../pin-list.ts";
import { madeLibrary } from "./make-library.ts";

const [pi, a, b, c, d] = ["pi", "a", "b", "c", "d"].map((id) => ids.workspace(id)) as [
	Pin["workspace"],
	Pin["workspace"],
	Pin["workspace"],
	Pin["workspace"],
	Pin["workspace"],
];
const pins = (...of: Pin["workspace"][]): Pin[] => of.map((workspace) => ({ workspace }));
const order = (of: readonly Pin[]) => of.map(({ workspace }) => workspace);

it("adds a pin once, at the end, and removes it", () => {
	assert.deepEqual(order(added(c)(pins(a, b))), [a, b, c]);
	const same = pins(a, b);
	assert.equal(added(a)(same), same);
	assert.deepEqual(order(removed(a)(pins(a, b))), [b]);
});

it("sets an icon and goes back to the letter", () => {
	const with_ = withIcon(b, "🌻")(pins(a, b));
	assert.deepEqual(with_, [{ workspace: a }, { workspace: b, icon: "🌻" }]);
	assert.deepEqual(withIcon(b, undefined)(with_), pins(a, b));
});

it("moves a pin among the ones that show, and keeps the hidden ones", () => {
	assert.deepEqual(order(moved(a, 2, [a, b, c])(pins(a, b, c))), [b, c, a]);
	assert.deepEqual(order(moved(c, 0, [a, b, c])(pins(a, b, c))), [c, a, b]);
	// `b` can't be seen now.
	assert.deepEqual(order(moved(a, 1, [a, c, d])(pins(a, b, c, d))), [b, c, a, d]);
	assert.deepEqual(order(moved(d, 0, [a, c, d])(pins(a, b, c, d))), [d, a, b, c]);
	const same = pins(a, b);
	assert.equal(moved(a, 5, [a, b])(same), same);
	assert.equal(moved(c, 0, [a, b])(same), same);
});

it("stays where the opened thing is, else goes to the chosen pin, the nearest one or the whole tree", () => {
	// a > b, c and d apart.
	const to = (path: Pin["workspace"][], chosen: Pin["workspace"] | null, detour?: Parameters<typeof detourTo>[2]) =>
		detourTo(path, chosen, detour, [a, b, c]);
	assert.equal(to([pi, a, b], a), undefined);
	assert.equal(to([pi, d], null), undefined);
	assert.deepEqual(to([pi, a, b, ids.workspace("s")], c), { view: b });
	assert.deepEqual(to([pi, a, ids.workspace("s")], c), { view: a });
	assert.deepEqual(to([pi, d], c), { view: null });
	assert.equal(to([pi, c], c, { view: a }), undefined);
	assert.deepEqual(to([pi, a, b], c, { view: a }), { view: a });
	assert.equal(to([pi], c), undefined);
});

it("tells pins apart by letters", () => {
	assert.deepEqual(lettersOf(["Bakery Website", "Garden Club"]), ["B", "G"]);
	assert.deepEqual(lettersOf(["Garden Club", "garage", "Events"]), ["GC", "Ga", "E"]);
	assert.deepEqual(lettersOf(["2027 – plans", "🌻 Garden", "élan", "—"]), ["2", "🌻", "É", "·"]);
});

it("takes the first emoji out of any text", () => {
	assert.equal(emojiIn("abc"), undefined);
	assert.equal(emojiIn("7"), undefined);
	assert.equal(emojiIn("a 👩‍🌾 b 🐝"), "👩‍🌾");
	assert.equal(emojiIn("❤️"), "❤️");
	// Typed, it is an emoji, never one of the line icons.
	assert.equal(emojiIn(storedIcon("growth")), "📈");
});

it("stores each line icon as its own emoji, marked as a symbol, and reads it back", () => {
	assert.equal(new Set(Object.values(ICONS)).size, ICON_NAMES.length);
	for (const name of ICON_NAMES) {
		const stored = storedIcon(name);
		assert.deepEqual(faceOf(stored), { kind: "icon", name });
		// What 0.1.0 checks before it shows the text as it is: one character for the eye, not too long.
		assert.equal([...new Intl.Segmenter().segment(stored)].length, 1, name);
		assert.ok(stored.length <= ICON_MAX);
		assert.equal(checkValue(Pins.schema, [{ workspace: a, icon: stored }]), undefined);
	}
	// A pin on another device may hold these: they stay what they are.
	assert.deepEqual(
		[storedIcon("growth"), storedIcon("legal"), storedIcon("star")],
		["📈\ufe0e", "⚖\ufe0e", "⭐\ufe0e"],
	);
});

it("keeps every emoji of 0.1.0, and shows the letter for what it doesn't know", () => {
	const before = [..."🚀📈💡🎯🧪🔧🧩📣📚🎨🎬🎵📷💬📦🔒🏠🏢🏪🎓🌍🧭🌱🌻🌊🔥⭐🌙🍞🐝🦊", "👩‍🌾", "❤️", "🏴‍☠️", "🇪🇺", "7️⃣"];
	for (const emoji of before) assert.deepEqual(faceOf(emoji), { kind: "emoji", emoji });
	for (const unknown of [undefined, "", "growth", "icon:later", "🐝\ufe0e", ":payments", "constructor", "__proto__"])
		assert.deepEqual(faceOf(unknown), { kind: "letters" }, unknown);
});

it("names every icon once in both languages", () => {
	assert.deepEqual(
		messages.translations.map(({ locale }) => locale),
		["en", "de"],
	);
	for (const { messages: texts } of messages.translations) {
		const names = ICON_NAMES.map((name) => texts[name]);
		assert.ok(names.every((name) => typeof name === "string"));
		assert.equal(new Set(names).size, ICON_NAMES.length);
	}
});

it("holds the icons' outlines unchanged, with their notice", async () => {
	const own = await readFile(new URL("../material-symbols.tsx", import.meta.url), "utf8");
	const elanor = new URL("../node_modules/@earendil-works/elanor-icons-react/dist/", import.meta.url);
	assert.match(own, /@license Apache-2\.0/);
	const found = [...own.matchAll(/export const (\w+) = symbol\(\s*"([^"]+)"/g)];
	assert.equal(found.length, ICON_NAMES.length);
	for (const [, name = "", outline = ""] of found) {
		const file = name
			.replace(/Icon$/, "")
			.replace(/(?<!^)[A-Z]/g, "-$&")
			.toLowerCase();
		assert.ok(
			(await readFile(new URL(`${file}.js`, elanor), "utf8")).includes(`"0 -960 960 960", "${outline}"`),
			name,
		);
	}
	assert.equal(
		await readFile(new URL("../licenses/Apache-2.0.txt", import.meta.url), "utf8"),
		await readFile(new URL("LICENSE", elanor), "utf8"),
	);
});

const library = async (): Promise<Library> =>
	readLibrary(await readFile(new URL("../library/icons.txt", import.meta.url), "utf8"));

it("holds the library as it is made, with every first icon in it and every outline short enough to store", async () => {
	assert.equal(await readFile(new URL("../library/icons.txt", import.meta.url), "utf8"), madeLibrary());
	const { groups, suggested } = await library();
	const icons = groups.flatMap((group) => group.icons);
	assert.ok(icons.length >= 600, `${icons.length} icons`);
	assert.equal(new Set(icons.map(({ stored }) => stored)).size, icons.length);
	const all = new Set(icons.map(({ stored }) => stored));
	for (const name of ICON_NAMES) assert.ok(all.has(storedIcon(name)), name);
	assert.ok(suggested.length >= 20 && suggested.length <= 30);
	for (const { stored: icon, outline } of icons) {
		const look = { workspace: a, icon, ...(outline === undefined ? {} : { outline }), color: "blue" };
		assert.equal(checkValue(Looks.schema, [look]), undefined, icon);
		assert.notEqual(faceOf(icon, outline).kind, "letters", icon);
	}
});

it("finds icons by everyday words in English and German", async () => {
	const all = await library();
	const found = (query: string) => searchLibrary(all, query).map(({ names }) => names.en);
	const top = (query: string, name: string) =>
		assert.ok(found(query).slice(0, 8).includes(name), `${query}: ${found(query).slice(0, 8).join(", ")}`);
	for (const [query, name] of [
		["money", "Cash"],
		["Geld", "Cash"],
		["hiring", "Hiring"],
		["Einstellung", "Hiring"],
		["Bewerber", "Recruiting"],
		["Büro", "Office"],
		["buero", "Office"],
		["buro", "Office"],
		["Verträge", "Contracts"],
		["vertraege", "Contracts"],
		["Rechnung", "Invoices"],
		["taxes", "Accounting"],
		["Steuern", "Accounting"],
		["HR", "HR"],
		["ceo", "Leadership"],
		["Vertrieb", "Sales"],
		["instagram", "Social media"],
		["Lager", "Inventory"],
		["dsgvo", "Data protection"],
		["online shop", "Online shop"],
		["KI", "AI"],
	] as const)
		top(query, name);
	assert.deepEqual(found("xqzt"), []);
	assert.deepEqual(found("  "), []);
});

it("keeps looks beside the pins, and an older version's choice wins", () => {
	const first = withLook(a, { icon: ":payments", outline: "M0", color: "green" })([]);
	assert.deepEqual(first, [{ workspace: a, icon: ":payments", outline: "M0", color: "green" }]);
	assert.deepEqual(looksOf(first, pins(a)).get(a), { icon: ":payments", outline: "M0", color: "green" });
	assert.deepEqual(looksOf(first, [{ workspace: a, icon: "🐝" }]).get(a), { icon: "🐝", color: "green" });
	assert.deepEqual(withLook(a, {})(first), []);
	// What a later version added stays.
	const later = [{ workspace: a, icon: ":x-later", shape: "round" } as never];
	assert.equal(checkValue(Looks.schema, later), undefined);
	assert.deepEqual(withLook(a, { color: "red" })(later), [{ workspace: a, shape: "round", color: "red" }]);
	// A library icon without its outline, and a colour of a later version: the letter, without colour.
	assert.deepEqual(placesWithIcon(looksOf(later, [])), []);
	assert.equal(colorOf({ color: "ultraviolet" }), undefined);
	assert.equal(COLORS.length, 19);
});

it("keeps every colour visible in light and dark", async () => {
	const css = await readFile(new URL("../sidebar.module.css", import.meta.url), "utf8");
	/** The relative luminance of an OKLCH colour. */
	const luminance = (l: number, chroma: number, hue: number) => {
		const [x, y] = [chroma * Math.cos((hue * Math.PI) / 180), chroma * Math.sin((hue * Math.PI) / 180)];
		const long = (l + 0.3963377774 * x + 0.2158037573 * y) ** 3;
		const middle = (l - 0.1055613458 * x - 0.0638541728 * y) ** 3;
		const short = (l - 0.0894841775 * x - 1.291485548 * y) ** 3;
		const rgb = [
			4.0767416621 * long - 3.3077115913 * middle + 0.2309699292 * short,
			-1.2684380046 * long + 2.6097574011 * middle - 0.3413193965 * short,
			-0.0041960863 * long - 0.7034186147 * middle + 1.707614701 * short,
		].map((each) => Math.min(1, Math.max(0, each))) as [number, number, number];
		return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
	};
	const contrast = (one: number, other: number) => (Math.max(one, other) + 0.05) / (Math.min(one, other) + 0.05);
	for (const color of COLORS) {
		const found = new RegExp(
			`color="${color}"\\] \\{\\s*--wow-sidebar-tint: light-dark\\(oklch\\(([\\d.]+)% ([\\d.]+) ([\\d.]+)\\), oklch\\(([\\d.]+)% ([\\d.]+) ([\\d.]+)`,
		).exec(css);
		assert.ok(found, color);
		const [l1 = 0, c1 = 0, h1 = 0, l2 = 0, c2 = 0, h2 = 0] = found.slice(1).map(Number);
		// On the page, for icons beside a name: the brightest in light are chosen for their look, and no weaker than this.
		assert.ok(contrast(luminance(l1 / 100, c1, h1), 0.973) >= 2.4, `${color} in light`);
		assert.ok(contrast(luminance(l2 / 100, c2, h2), 0.011) >= 4.4, `${color} in dark`);
	}
});

it("mutes by the nearest word: a place covers all in it, one in it can be heard, and nothing is stored twice", () => {
	// pi > a > b > c, and d beside b.
	const path = { a: [pi, a], b: [pi, a, b], c: [pi, a, b, c], d: [pi, a, d] };
	const isIn = (workspace: Pin["workspace"], place: Pin["workspace"]) =>
		Object.values(path).some((ids) => ids.at(-1) === workspace && ids.includes(place));
	const muted = (stored: readonly StoredMute[]) =>
		Object.entries(path)
			.filter(([, ids]) => isMuted(ids, mutesOf(stored)))
			.map(([name]) => name)
			.join("");
	assert.equal(muted([]), "");
	const all = withMute(path.a, true, isIn)([]);
	assert.deepEqual([muted(all), all], ["abcd", [{ workspace: a, muted: true }]]);
	const one = withMute(path.c, false, isIn)(all);
	assert.equal(muted(one), "abd");
	// Muting it again needs no word of its own; muting the place again covers it.
	assert.deepEqual(withMute(path.c, true, isIn)(one), all);
	assert.deepEqual(withMute(path.a, true, isIn)(one), all);
	// What was muted itself stays so when the place around it is heard again.
	const both = withMute(path.a, true, isIn)(withMute(path.b, true, isIn)([]));
	assert.equal(muted(withMute(path.a, false, isIn)(both)), "bc");
	assert.equal(checkValue(Mutes.schema, [{ workspace: a, muted: true, until: 5 } as never]), undefined);
});

it("doesn't leave the Unread view when something is opened from it", () => {
	assert.equal(detourTo([pi, a, b], UNREAD, undefined, [a, b]), undefined);
	assert.equal(detourTo([pi, d], UNREAD, undefined, [a, b]), undefined);
});
