// What a pin shows: one of the plugin's line icons, the person's emoji, else the start of its name. Pure.

/**
 * The icons to choose from, in their order, each with the emoji it is stored as. Never change or reuse an emoji here:
 * people's pins hold it.
 */
export const ICONS = {
	// Business
	growth: "📈",
	marketing: "📣",
	sales: "🤝",
	offers: "🏷",
	shop: "🏪",
	payments: "💳",
	support: "🎧",
	legal: "⚖",
	people: "👥",
	ideas: "💡",
	goals: "🎯",
	calendar: "📅",
	chat: "💬",
	launch: "🚀",
	// Making
	design: "🎨",
	video: "🎬",
	photo: "📷",
	music: "🎵",
	writing: "📝",
	code: "💻",
	science: "🧪",
	tools: "🔧",
	bugs: "🐛",
	robots: "🤖",
	data: "💾",
	// Places and topics
	books: "📖",
	home: "🏠",
	office: "🏢",
	school: "🎓",
	world: "🌍",
	nature: "🌱",
	health: "💗",
	food: "🍴",
	travel: "🛫",
	// Neutral
	star: "⭐",
	lightning: "⚡",
	circle: "⭕",
	diamond: "💎",
} as const;
export type IconName = keyof typeof ICONS;
export const ICON_NAMES = Object.keys(ICONS) as readonly IconName[];

/** Unicode's mark for "this emoji as a plain symbol, not as a picture". */
const AS_SYMBOL = "\ufe0e";

/**
 * A line icon as a pin stores it: an emoji marked as a symbol. Version 0.1.0 shows any stored text as it is, so there it
 * is that emoji, where a name would run across the row. An emoji the person chose has no mark and stays an emoji.
 */
export const storedIcon = (name: IconName): string => ICONS[name] + AS_SYMBOL;

const byStored: ReadonlyMap<string, IconName> = new Map(ICON_NAMES.map((name) => [storedIcon(name), name]));

const EMOJI = /\p{Emoji_Presentation}|\ufe0f/u;

export type Face =
	| { readonly kind: "icon"; readonly name: IconName }
	| { readonly kind: "emoji"; readonly emoji: string }
	| { readonly kind: "letters" };

/** What a stored icon shows. One this version doesn't know is the letter. */
export function faceOf(stored: string | undefined): Face {
	if (stored === undefined) return { kind: "letters" };
	const name = byStored.get(stored);
	if (name !== undefined) return { kind: "icon", name };
	// Marked, but not known: an icon of a later version.
	return EMOJI.test(stored) && !stored.endsWith(AS_SYMBOL) ? { kind: "emoji", emoji: stored } : { kind: "letters" };
}

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/** The first emoji in `text`, for a field that takes any. Never one marked as a symbol. */
export function emojiIn(text: string): string | undefined {
	for (const { segment } of graphemes.segment(text))
		if (EMOJI.test(segment)) return segment.endsWith(AS_SYMBOL) ? segment.slice(0, -1) : segment;
	return undefined;
}

const LETTER = /[\p{L}\p{N}\p{Emoji_Presentation}]/u;

/**
 * Each name's first letter. Where another name starts with the same one: the first letters of its first two words, or
 * the first two of its only one.
 */
export function lettersOf(names: readonly string[]): readonly string[] {
	const words = names.map((name) =>
		name
			.split(/[\s\-_/]+/)
			.map((word) => [...graphemes.segment(word)].map(({ segment }) => segment).filter((each) => LETTER.test(each)))
			.filter((letters) => letters.length > 0),
	);
	const firsts = words.map(([first]) => first?.[0]?.toLocaleUpperCase() ?? "·");
	return firsts.map((first, at) => {
		if (!firsts.some((other, i) => i !== at && other === first)) return first;
		const [word, next] = words[at] ?? [];
		return first + (next?.[0]?.toLocaleUpperCase() ?? word?.[1]?.toLocaleLowerCase() ?? "");
	});
}
