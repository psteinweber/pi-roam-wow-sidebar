// What stands for a session or a thing in the calm list. A session: a simple shape with two eyes, or a pixel bot if the
// person chose them, always the same for the same session, in the colour of the category it is in.

import { useNarrowViewport } from "@earendil-works/pi-roam/v1/web";
import type { RailModel, RailRow } from "@earendil-works/pi-roam/v1/web/coding";
import { type ComponentType, createContext, useContext } from "react";
import styles from "./calm.module.css";
import { categoryOf, figureOf, GAZES, TILTS } from "./figure.ts";
import { InsideOfTree, useInside } from "./inside.tsx";
import { FiguresOfList } from "./listing.tsx";
import { colorOf } from "./looks.ts";
import { isMuted } from "./mutes.ts";
import { BOTS, pixelsOf, VIEW } from "./pixels.ts";
import { BOX, SHAPES } from "./shapes.ts";
import { LooksOfPlaces } from "./tree-look.tsx";

/** From the middle to each eye. */
const APART = 3.7;

/** The colour of the nearest category around a session or a thing, and the ids down to it. */
function useColor(row: RailRow) {
	const looks = useContext(LooksOfPlaces);
	const inside = useContext(InsideOfTree);
	// A row of a flat list says only its parent: then the whole path, once that is known.
	const whole = useInside(({ paths }) => paths.get(row.workspace));
	const path = whole === undefined ? row.path : inside.pathOf(row.workspace, row.path);
	const category = categoryOf(path, looks);
	return { path, color: category === undefined ? undefined : colorOf(looks.get(category)) };
}

type Icon = RailModel["look"] extends (row: RailRow) => { readonly icon: infer Found } ? Found : never;
const tiles = new WeakMap<Icon["component"], ComponentType<{ readonly row: RailRow }>>();

/** Around a line of settings: their icons are as Pi Roam draws them. */
export const PlainIcons = createContext(false);

/** What stands for a thing, such as a document: its own icon on a square tile, coloured as a session is, without eyes. */
export function tileOf(icon: Icon): Icon {
	const known = tiles.get(icon.component);
	if (known !== undefined) return { kind: "row", component: known };
	const ThingTile = ({ row }: { readonly row: RailRow }) => {
		const { color } = useColor(row);
		const own = icon.kind === "row" ? <icon.component row={row} /> : <icon.component />;
		if (useContext(PlainIcons)) return own;
		return (
			<span className={styles.thing} data-wow-sidebar-color={color} data-wow-sidebar-thing="">
				{own}
			</span>
		);
	};
	tiles.set(icon.component, ThingTile);
	return { kind: "row", component: ThingTile };
}

export function Shape({ row }: { readonly row: RailRow }) {
	const { path, color } = useColor(row);
	const quiet = useInside(({ mutes }) => mutes !== undefined && isMuted(path, mutes));
	const figure = figureOf(row.workspace);
	const pixels = useContext(FiguresOfList) === "pixels";
	if (pixels) return <Bot at={pixelsOf(figure)} color={color} quiet={quiet} />;
	const { shape, tone, tilt, gaze } = figure;
	const body = SHAPES[shape];
	if (body === undefined) return null;
	const [dx, dy] = GAZES[gaze] ?? GAZES[0];
	const [x, y] = [body.x + dx, body.y + dy];
	return (
		<svg
			aria-hidden="true"
			className={styles.shape}
			data-tone={tone}
			data-wow-sidebar-color={color}
			data-wow-sidebar-shape={quiet ? "asleep" : "awake"}
			focusable="false"
			viewBox={`0 0 ${BOX} ${BOX}`}
		>
			<g transform={`rotate(${TILTS[tilt]} ${BOX / 2} ${BOX / 2})`}>
				<path d={body.outline} />
				{[-APART, APART].map((side) =>
					quiet ? (
						<rect height={1.9} key={side} rx={0.95} width={4.6} x={x + side - 2.3} y={y - 0.95} />
					) : (
						<circle cx={x + side} cy={y} key={side} r={2.35} />
					),
				)}
			</g>
		</svg>
	);
}

function Bot(props: { readonly at: number; readonly color: string | undefined; readonly quiet: boolean }) {
	const { at, color, quiet } = props;
	const narrow = useNarrowViewport();
	const bot = BOTS[at];
	if (bot === undefined) return null;
	return (
		<svg
			aria-hidden="true"
			className={`${styles.shape} ${styles.bot}`}
			data-wow-sidebar-color={color}
			data-wow-sidebar-pixels={at}
			data-wow-sidebar-shape={quiet ? "asleep" : "awake"}
			focusable="false"
			viewBox={narrow ? VIEW.phone : VIEW.desktop}
		>
			<path d={bot.body} />
			<path d={quiet ? bot.asleep : bot.awake} />
		</svg>
	);
}
