// Writes shapes.ts: the 16 bodies, equally heavy, as smooth outlines in a box of 36. Run it after a change here:
// node test/make-shapes.ts

import { writeFile } from "node:fs/promises";

type Point = readonly [number, number];
const TAU = Math.PI * 2;
const UP = -Math.PI / 2;

const polar = (radius: (turn: number) => number, count = 360): Point[] =>
	Array.from({ length: count }, (_, i) => {
		const turn = (i / count) * TAU;
		return [radius(turn) * Math.cos(turn), radius(turn) * Math.sin(turn)];
	});

/** Evenly along the closed line through `corners`. */
function along(corners: readonly Point[], count = 360): Point[] {
	const line = [...corners, corners[0] as Point];
	const lengths = line.slice(1).map(([x, y], i) => Math.hypot(x - (line[i] as Point)[0], y - (line[i] as Point)[1]));
	const all = lengths.reduce((a, b) => a + b);
	const points: Point[] = [];
	let at = 0;
	let from = 0;
	for (let i = 0; i < count; i++) {
		const distance = (i / count) * all;
		while (distance > from + (lengths[at] as number)) from += lengths[at++] as number;
		const part = (distance - from) / (lengths[at] as number);
		const [a, b] = [line[at] as Point, line[at + 1] as Point];
		points.push([a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part]);
	}
	return points;
}

/** Rounds every corner. */
function soft(points: readonly Point[], by: number): Point[] {
	const weights = Array.from({ length: 6 * by + 1 }, (_, i) => Math.exp(-((i - 3 * by) ** 2) / (2 * by * by)));
	const sum = weights.reduce((a, b) => a + b);
	const around = (i: number, axis: 0 | 1) =>
		weights.reduce(
			(total, weight, j) =>
				total + weight * (points[(i + j - 3 * by + points.length * 9) % points.length] as Point)[axis],
			0,
		) / sum;
	return points.map((_, i) => [around(i, 0), around(i, 1)]);
}

const corners = (count: number): Point[] =>
	Array.from({ length: count }, (_, i) => [Math.cos((i / count) * TAU + UP), Math.sin((i / count) * TAU + UP)]);
const star = (points: number, inner: number): Point[] =>
	Array.from({ length: 2 * points }, (_, i) => {
		const radius = i % 2 === 0 ? 1 : inner;
		const turn = (i / (2 * points)) * TAU + UP;
		return [radius * Math.cos(turn), radius * Math.sin(turn)];
	});
const arc = (cx: number, cy: number, radius: number, from: number, to: number): Point[] =>
	Array.from({ length: 41 }, (_, i) => {
		const turn = from + ((to - from) * i) / 40;
		return [cx + radius * Math.cos(turn), cy + radius * Math.sin(turn)];
	});
/** The outline around circles that all reach the middle. */
const union = (circles: readonly (readonly [x: number, y: number, radius: number])[]): Point[] =>
	polar((turn) =>
		Math.max(
			...circles.map(([x, y, radius]) => {
				const b = x * Math.cos(turn) + y * Math.sin(turn);
				const inside = b * b - (x * x + y * y - radius * radius);
				return inside < 0 ? 0 : b + Math.sqrt(inside);
			}),
		),
	);

const BODIES: Readonly<Record<string, readonly Point[]>> = {
	circle: polar(() => 1),
	square: polar((t) => 1 / (Math.abs(Math.cos(t)) ** 4.5 + Math.abs(Math.sin(t)) ** 4.5) ** (1 / 4.5)),
	triangle: soft(along(corners(3)), 23),
	hexagon: soft(along(corners(6)), 9),
	pill: along([...arc(0.34, 0, 0.95, UP, -UP), ...arc(-0.34, 0, 0.95, -UP, -UP + Math.PI)]),
	drop: soft(along([[0, -1.32], ...arc(0, 0.2, 1, -0.45, Math.PI + 0.45)]), 9),
	clover: soft(
		union([
			[0.5, 0.5, 0.56],
			[-0.5, 0.5, 0.56],
			[0.5, -0.5, 0.56],
			[-0.5, -0.5, 0.56],
		]),
		3,
	),
	flower: polar((t) => 1 + 0.13 * Math.cos(6 * t)),
	star: soft(along(star(5, 0.56)), 9),
	spark: soft(along(star(4, 0.62)), 11),
	cross: soft(
		along([
			[-0.42, -1],
			[0.42, -1],
			[0.42, -0.42],
			[1, -0.42],
			[1, 0.42],
			[0.42, 0.42],
			[0.42, 1],
			[-0.42, 1],
			[-0.42, 0.42],
			[-1, 0.42],
			[-1, -0.42],
			[-0.42, -0.42],
		]),
		7,
	),
	arch: soft(along([...arc(0, -0.1, 1, Math.PI, TAU), [1, 0.95], [-1, 0.95]]), 12),
	leaf: soft(along([...arc(0, 0, 1, UP, 0), [1, 1], ...arc(0, 0, 1, -UP, Math.PI), [-1, -1]]), 11),
	peanut: soft(
		union([
			[0.46, -0.1, 0.8],
			[-0.46, 0.1, 0.8],
		]),
		5,
	),
	cloud: soft(
		union([
			[-0.62, 0.24, 0.5],
			[0.66, 0.26, 0.48],
			[-0.12, -0.28, 0.64],
			[0.45, -0.12, 0.44],
			[0, 0.3, 0.46],
		]),
		4,
	),
	blob: polar((t) => 1 + 0.11 * Math.cos(2 * t + 0.7) + 0.09 * Math.cos(3 * t + 2)),
};

const BOX = 36;
/** How much of the box each one covers, unless it would stick out of it. */
const COVERS = 0.56;
const STEPS = 60;

const areaOf = (points: readonly Point[]) =>
	Math.abs(
		points.reduce((sum, [x, y], i) => {
			const [u, v] = points[(i + 1) % points.length] as Point;
			return sum + x * v - u * y;
		}, 0),
	) / 2;

function bodyOf(points: readonly Point[]) {
	const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
	const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
	const scale = BOX * Math.min(Math.sqrt(COVERS / areaOf(points)), 1 / (right - left), 1 / (bottom - top));
	const placed = points.map(
		([x, y]): Point => [(x - (left + right) / 2) * scale + BOX / 2, (y - (top + bottom) / 2) * scale + BOX / 2],
	);
	const few = Array.from({ length: STEPS }, (_, i) => placed[(i * placed.length) / STEPS] as Point);
	const at = (i: number) => few[(i + STEPS) % STEPS] as Point;
	const round = (value: number) => String(Math.round(value * 100) / 100);
	const say = (x: number, y: number) => `${round(x)} ${round(y)}`;
	// Through every point, and smooth there.
	const curves = few.map(([x, y], i) => {
		const [[ax, ay], [cx, cy], [dx, dy]] = [at(i - 1), at(i + 1), at(i + 2)];
		return `C${say(x + (cx - ax) / 6, y + (cy - ay) / 6)} ${say(cx - (dx - x) / 6, cy - (dy - y) / 6)} ${say(cx, cy)}`;
	});
	const middle = (axis: 0 | 1) => placed.reduce((sum, point) => sum + point[axis], 0) / placed.length;
	return { outline: `M${say(...at(0))}${curves.join("")}Z`, x: Number(round(middle(0))), y: Number(round(middle(1))) };
}

const lines = Object.entries(BODIES).map(([name, points]) => {
	const { outline, x, y } = bodyOf(points);
	return `\t// ${name}\n\t{ x: ${x}, y: ${y}, outline: "${outline}" },`;
});
await writeFile(
	new URL("../shapes.ts", import.meta.url),
	`// Written by test/make-shapes.ts. The bodies of the sessions in a box of ${BOX}, each with its middle. A session's body is
// chosen by its place here: never change the order.

export const BOX = ${BOX};
export const SHAPES: readonly { readonly x: number; readonly y: number; readonly outline: string }[] = [
${lines.join("\n")}
];
`,
);
