// The pixel bots: which one stands for a session, and their squares. Pure. Nothing is stored, as with the shapes.

import { type Figure, GAZES, TILTS, TONES } from "./figure.ts";

/**
 * 5 rows of 5 squares: "#" body, "o" eye, "." empty. A session's bot is chosen by its place here: never change the order,
 * add or remove one, or sessions would look different.
 */
export const PIXELS = [
	".###./#####/#o#o#/#####/.###.",
	"....#/####./o#o##/#####/#.#.#",
	"#...#/#####/#o#o#/#####/.###.",
	"#..../#####/#o#o#/#####/#####",
	"..#../#####/#o#o#/#####/.###.",
	".###./####./o#o##/#####/.#.#.",
	".###./#####/#o#o#/#####/#.#.#",
	"....#/.####/#o#o#/####./.#.#.",
	"#####/#o#o#/#####/#####/#...#",
	"#..../####./#o#o./#####/.#..#",
	"#.#.#/#####/#o#o#/#####/#####",
	".####/#####/#o#o#/#####/##...",
	"..#../.###./#o#o#/#####/#####",
	"...##/.####/#o#o#/#####/.####",
	".###./#o#o#/#####/.###./.#.#.",
	".#.../.###./##o#o/#####/#...#",
	"##.##/#####/#o#o#/#####/##.##",
	".###./#####/##o#o/#####/#.##.",
	".###./.###./#o#o#/#####/#####",
	"#...#/#####/o#o##/####./.##..",
	"#####/#o#o#/#####/.###./..#..",
	"..##./.###./#o#o#/#####/#....",
	".#.#./#####/#o#o#/#####/.#.#.",
	"####./#o#o#/#####/#####/.#.#.",
	"..#../.###./.o#o./#####/#...#",
	".###./#o#o#/#####/####./#.#..",
	"#...#/.###./#o#o#/#####/.#.#.",
	".###./#o#o#/#####/#.#.#/#.#.#",
	".#.#./.###./#o#o#/#####/.###.",
	"#####/#o#o#/#####/.#.#./##.##",
] as const;

/** From all parts of a session's figure, so from the same hash: each bot is equally likely. */
export const pixelsOf = ({ shape, tone, tilt, gaze }: Figure): number =>
	(((shape * TONES + tone) * TILTS.length + tilt) * GAZES.length + gaze) % PIXELS.length;

/** In whole pixels, or the squares would be blurred. */
const SQUARE = 5;
const STEP = 6;
/** A shut eye: how far down in its square, and how high. */
const SHUT = { down: 2, high: 2 };

const pathOf = (rows: string, which: string, down = 0, high = SQUARE): string =>
	rows
		.split("/")
		.flatMap((row, y) =>
			[...row].map((each, x) =>
				which.includes(each) ? `M${x * STEP} ${y * STEP + down}h${SQUARE}v${high}h${-SQUARE}z` : "",
			),
		)
		.join("");
/** Every bot as paths: one for the body, one for the eyes. */
export const BOTS = PIXELS.map((rows) => ({
	body: pathOf(rows, "#o"),
	awake: pathOf(rows, "o"),
	asleep: pathOf(rows, "o", SHUT.down, SHUT.high),
}));

/** What the icon shows of it, as wide as `--shape` in `calm.module.css`: a bot is 29 wide in both. */
export const VIEW = { desktop: "0 0 28 28", phone: "-1 -1 32 32" } as const;
