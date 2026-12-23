// The pure parts: changes of the pins, where the sidebar goes, and what a pin shows.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { it } from "node:test";
import { checkValue } from "@earendil-works/pi-roam/v1";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { emojiIn, faceOf, ICON_NAMES, ICONS, lettersOf, storedIcon } from "../icons.ts";
import { messages } from "../messages.ts";
import { ICON_MAX, type Pin, Pins } from "../own.ts";
import { added, detourTo, moved, removed, withIcon } from "../pin-list.ts";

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
	for (const unknown of [undefined, "", "growth", "icon:later", "🐝\ufe0e", "constructor", "__proto__"])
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

it("holds the icons' outlines unchanged, with their notice, and only the ones Pi Roam doesn't export", async () => {
	const own = await readFile(new URL("../material-symbols.tsx", import.meta.url), "utf8");
	const roam = await readFile(new URL(import.meta.resolve("@earendil-works/pi-roam/v1/web")), "utf8");
	const elanor = new URL("../node_modules/@earendil-works/elanor-icons-react/dist/", import.meta.url);
	assert.match(own, /@license Apache-2\.0/);
	const found = [...own.matchAll(/export const (\w+) = symbol\(\s*"([^"]+)"/g)];
	assert.equal(found.length, 27);
	for (const [, name = "", outline = ""] of found) {
		const file = name
			.replace(/Icon$/, "")
			.replace(/(?<!^)[A-Z]/g, "-$&")
			.toLowerCase();
		assert.ok(
			(await readFile(new URL(`${file}.js`, elanor), "utf8")).includes(`"0 -960 960 960", "${outline}"`),
			name,
		);
		assert.ok(!roam.includes(`{ ${name} }`), `${name} is exported by Pi Roam`);
	}
	assert.equal(
		await readFile(new URL("../licenses/Apache-2.0.txt", import.meta.url), "utf8"),
		await readFile(new URL("LICENSE", elanor), "utf8"),
	);
});
