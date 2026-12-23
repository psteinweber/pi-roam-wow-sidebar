// The large icon library: a file of its own, fetched when the icon picker first opens. Reading it and searching it are
// pure. `library/words.txt` says which icons there are, `test/make-library.ts` writes the file.

import { ICONS, type IconName, librarySymbol, storedIcon } from "./icons.ts";

export type LibraryIcon = {
	/** What is stored for it: see `icons.ts`. */
	readonly stored: string;
	readonly names: { readonly en: string; readonly de: string };
	/** `undefined`: one of the first icons, which the page has already. */
	readonly outline: string | undefined;
	/** What the search looks through: the names first, then the other words. */
	readonly inNames: readonly string[];
	readonly inWords: readonly string[];
};
export type LibraryGroup = {
	readonly names: { readonly en: string; readonly de: string };
	readonly icons: readonly LibraryIcon[];
};
export type Library = {
	readonly suggested: readonly LibraryIcon[];
	readonly groups: readonly LibraryGroup[];
};

export function readLibrary(text: string): Library {
	const suggested: LibraryIcon[] = [];
	const groups: { names: LibraryGroup["names"]; icons: LibraryIcon[] }[] = [];
	for (const line of text.split("\n")) {
		const [key = "", en = "", de = "", words = "", drawn = ""] = line.split("\t");
		if (key === "#") groups.push({ names: { en, de }, icons: [] });
		if (key === "" || key === "#") continue;
		const own = drawn.startsWith("=") ? (drawn.slice(1) as IconName) : undefined;
		if (own !== undefined && !(own in ICONS)) continue;
		const symbol = key.replace("*", "");
		const icon: LibraryIcon = {
			stored: own === undefined ? librarySymbol(symbol) : storedIcon(own),
			names: { en, de },
			outline: own === undefined ? drawn : undefined,
			inNames: [...forms(en), ...forms(de)],
			inWords: [...forms(words), ...forms(symbol)],
		};
		groups.at(-1)?.icons.push(icon);
		if (key.startsWith("*")) suggested.push(icon);
	}
	return { suggested, groups };
}

const plain = (text: string) => text.toLowerCase().replaceAll("ß", "ss").normalize("NFD").replace(/\p{M}/gu, "");
const wordsOf = (text: string) => text.split(/[^\p{L}\p{N}&]+/u).filter((word) => word !== "");

/** The words of `text` as people type them: "büro" is also "buro" and "buero". */
function forms(text: string): readonly string[] {
	const spelled = text.toLowerCase().replaceAll("ä", "ae").replaceAll("ö", "oe").replaceAll("ü", "ue");
	return [...new Set([...wordsOf(plain(text)), ...wordsOf(plain(spelled))])];
}

const ENDING = /^(s|es|e|n|en|er)$/;

/** How well `asked` fits one of `words`: the whole word, its start, a longer form of it, or a part of it. */
function fit(asked: string, words: readonly string[]): number {
	let best = 0;
	for (const word of words) {
		if (word === asked) return 4;
		if (word.startsWith(asked)) best = Math.max(best, 3);
		// "Rechnungen" finds "Rechnung", "taxes" finds "tax".
		else if (word.length >= 3 && asked.startsWith(word) && ENDING.test(asked.slice(word.length)))
			best = Math.max(best, 2);
		else if (asked.length >= 3 && word.includes(asked)) best = Math.max(best, 1);
	}
	return best;
}

/** The icons that fit every word of `query`, in English or German, the best first. */
export function searchLibrary({ groups }: Library, query: string): readonly LibraryIcon[] {
	const asked = wordsOf(plain(query));
	if (asked.length === 0) return [];
	return groups
		.flatMap(({ icons }) => icons)
		.map((icon) => {
			const fits = asked.map((word) => Math.max(fit(word, icon.inNames) * 2 + 1, fit(word, icon.inWords) * 2));
			return { icon, score: fits.includes(1) ? 0 : fits.reduce((sum, each) => sum + each, 0) };
		})
		.filter(({ score }) => score > 0)
		.sort((a, b) => b.score - a.score)
		.map(({ icon }) => icon);
}
