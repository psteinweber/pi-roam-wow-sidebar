// Where the row of icons stands: between Search and the first project, in a section of Pi Roam's own rail.
//
// There is one rail for each view, but only one row: it moves into the view that is seen. So it keeps its focus, its
// scroll position and an open menu over a switch.

import type { CodingRailSection } from "@earendil-works/pi-roam/v1/web/coding";
import { createContext, useContext, useLayoutEffect, useRef } from "react";
import { wowSidebarPlugin } from "./plugin.ts";
import styles from "./sidebar.module.css";
import { SightOfView } from "./sight.ts";

/** The element that holds the row. */
export const RowHost = createContext<HTMLElement | undefined>(undefined);

/** Its order puts it before everything else below Search. */
export const ROW: CodingRailSection = {
	slot: "body",
	part: wowSidebarPlugin.id("row"),
	order: -1,
	component: RowPlace,
};

function RowPlace() {
	const place = useRef<HTMLDivElement>(null);
	const host = useContext(RowHost);
	const sight = useContext(SightOfView);
	useLayoutEffect(() => {
		const take = () => {
			if (host !== undefined && place.current !== null && sight.read()) moveInto(place.current, host);
		};
		take();
		return sight.subscribe(take);
	}, [host, sight]);
	useLayoutEffect(() => {
		// How far from the top it stays while the list scrolls: below New and Search. Without it, it scrolls along.
		const section = place.current?.closest<HTMLElement>("[data-coding-section]");
		const rail = section?.closest<HTMLElement>("[data-coding-rail]");
		const actions = rail?.querySelector<HTMLElement>(":scope > [data-coding-rail-actions]");
		if (!section || !rail || !actions) return;
		let last = "";
		const sizes = new ResizeObserver(([entry]) => {
			const height = entry?.borderBoxSize[0]?.blockSize ?? 0;
			if (height === 0) return;
			const top = `${height + (Number.parseFloat(getComputedStyle(rail).rowGap) || 0)}px`;
			// On the section alone, and only when it is another: on the rail it made every row's style be worked out again.
			if (top !== last) section.style.insetBlockStart = top;
			last = top;
		});
		sizes.observe(actions);
		return () => sizes.disconnect();
	}, []);
	return <div className={styles.place} ref={place} />;
}

type Movable = HTMLElement & { readonly moveBefore?: (node: Node, before: Node | null) => void };

function moveInto(place: Movable, host: HTMLElement): void {
	if (host.parentElement === place) return;
	if (host.isConnected && place.isConnected && place.moveBefore !== undefined) {
		place.moveBefore(host, null);
		return;
	}
	const focused = host.contains(document.activeElement) ? document.activeElement : null;
	const scrolled = [...host.querySelectorAll("*")].filter(({ scrollLeft }) => scrollLeft > 0);
	const lefts = scrolled.map(({ scrollLeft }) => scrollLeft);
	place.append(host);
	for (const [at, element] of scrolled.entries()) element.scrollLeft = lefts[at] ?? 0;
	if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
}
