// The first two icons of the row, on the same grid and equally big: All is nine dots. Unread is the same with one dot
// that stands out, larger and in Pi Roam's own colour for unread; a ring when nothing is.

import styles from "./sidebar.module.css";

const SPOTS = [6.5, 12, 17.5] as const;

export function AllIcon() {
	return (
		<Icon>
			<Dots />
		</Icon>
	);
}

export function UnreadIcon({ some }: { readonly some: boolean }) {
	return (
		<Icon>
			<g opacity={0.6}>
				<Dots but />
			</g>
			{some ? (
				<circle className={styles.news} cx={16.5} cy={7.5} r={2.5} />
			) : (
				<circle cx={16.5} cy={7.5} fill="none" r={2} stroke="currentColor" strokeWidth={1} />
			)}
		</Icon>
	);
}

/** `but`: without the one at the top right. */
function Dots({ but = false }: { readonly but?: boolean }) {
	return SPOTS.flatMap((y) =>
		SPOTS.filter((x) => !(but && x === 17.5 && y === 6.5)).map((x) => (
			<circle cx={x} cy={y} key={`${x} ${y}`} r={1.5} />
		)),
	);
}

function Icon({ children }: { readonly children: React.ReactNode }) {
	return (
		<svg aria-hidden="true" fill="currentColor" focusable="false" height={24} viewBox="0 0 24 24" width={24}>
			{children}
		</svg>
	);
}
