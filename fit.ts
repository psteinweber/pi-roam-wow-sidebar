// Makes icons look equally big. Material outlines fill their box very differently: a bolt takes half of it, a calendar
// nearly all. This finds what an outline really covers, and answers how to draw it centred, equally big and with equally strong lines. Pure.

type Box = { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number };

const NUMBERS: Readonly<Record<string, number>> = { m: 2, l: 2, h: 1, v: 1, q: 4, t: 2, c: 6, s: 4, a: 7, z: 0 };

/** What the outline `path` covers. `undefined` for one it can't read. */
export function inkOf(path: string): Box | undefined {
	let [x, y, startX, startY, controlX, controlY] = [0, 0, 0, 0, 0, 0];
	let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
	const reach = (px: number, py: number) => {
		left = Math.min(left, px);
		right = Math.max(right, px);
		top = Math.min(top, py);
		bottom = Math.max(bottom, py);
	};
	/** A curve reaches as far as its ends, and as the point where it turns back. */
	const curve = (cx: number, cy: number, toX: number, toY: number) => {
		for (const [from, over, to, across] of [
			[x, cx, toX, true],
			[y, cy, toY, false],
		] as const) {
			const at = (from - over) / (from - 2 * over + to);
			if (!(at > 0 && at < 1)) continue;
			const turn = (1 - at) ** 2 * from + 2 * at * (1 - at) * over + at ** 2 * to;
			if (across) reach(turn, y);
			else reach(x, turn);
		}
		[controlX, controlY] = [cx, cy];
	};
	let before = "";
	for (const [, letter = "", rest = ""] of path.matchAll(/([a-z])([^a-z]*)/gi)) {
		const kind = letter.toLowerCase();
		const count = NUMBERS[kind];
		// Material's outlines have none of the others.
		if (count === undefined || "csa".includes(kind)) return undefined;
		const [byX, byY] = letter === kind ? [() => x, () => y] : [() => 0, () => 0];
		if (kind === "z") {
			[x, y] = [startX, startY];
			before = kind;
			continue;
		}
		const numbers = (rest.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number);
		for (let i = 0; i + count <= numbers.length; i += count) {
			const [a = 0, b = 0, c = 0, d = 0] = numbers.slice(i, i + count);
			let [toX, toY] = [byX() + a, byY() + b];
			if (kind === "h") toY = y;
			if (kind === "v") [toX, toY] = [x, byY() + a];
			if (kind === "q") {
				[toX, toY] = [byX() + c, byY() + d];
				curve(byX() + a, byY() + b, toX, toY);
			}
			// It goes on from the curve before.
			if (kind === "t") {
				const smooth = before === "q" || before === "t";
				curve(smooth ? 2 * x - controlX : x, smooth ? 2 * y - controlY : y, toX, toY);
			}
			// A mere move draws nothing yet, and some outlines hold empty ones: the line after it counts its start.
			if (kind === "m" && i === 0) [startX, startY] = [toX, toY];
			else {
				reach(x, y);
				reach(toX, toY);
			}
			[x, y] = [toX, toY];
			before = kind;
		}
	}
	return right > left && bottom > top ? { left, top, right, bottom } : undefined;
}

/** The cell an icon is drawn in, in CSS pixels. */
export const CELL = 24;
/** The longer side of what is visible. A square or a circle looks bigger than anything narrower: a pixel less. */
const SIDE = 14;
const FULL_SIDE = 13;
const FULL_FROM = 0.93;
/** A line, on the page and as Material draws it in its box of 960. */
const LINE = 1.5;
const DRAWN_LINE = 72;
/** So much bigger at most: a lone stroke stays a stroke. */
const BIGGEST = 0.0235;

export type Fit = {
	/** The `viewBox` in which the outline is centred and as big as the others. */
	readonly box: string;
	/** The line to add around it, in its own units, so that all lines are equally strong. Never less than none. */
	readonly line: number;
};
const AS_DRAWN: Fit = { box: "-96 -1056 1152 1152", line: 0 };

const fits = new Map<string, Fit>();

export function fitOf(path: string): Fit {
	const known = fits.get(path);
	if (known !== undefined) return known;
	const ink = inkOf(path);
	const fit = ink === undefined ? AS_DRAWN : fitted(ink);
	fits.set(path, fit);
	return fit;
}

function fitted({ left, top, right, bottom }: Box): Fit {
	const [width, height] = [right - left, bottom - top];
	const longer = Math.max(width, height);
	const side = Math.min(width, height) / longer > FULL_FROM ? FULL_SIDE : SIDE;
	// The outline and the line around it give the side together.
	let scale = Math.min(BIGGEST, (side - LINE) / (longer - DRAWN_LINE));
	let line = LINE - DRAWN_LINE * scale;
	if (line < 0) [scale, line] = [Math.min(BIGGEST, side / longer), 0];
	const room = CELL / scale;
	const start = (from: number, to: number) => ((from + to - room) / 2).toFixed(1);
	return {
		box: `${start(left, right)} ${start(top, bottom)} ${room.toFixed(1)} ${room.toFixed(1)}`,
		line: Math.round((line / scale) * 10) / 10,
	};
}
