// Which lines of a long list are drawn: those in sight and some around them, and the one that has the focus.

import { type RefObject, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { lineAt } from "./list.ts";
import { scrollerOf } from "./movement.ts";
import { SightOfView } from "./sight.ts";

/** Drawn above and below what is in sight, in pixels. */
const AROUND = 600;

type Range = { readonly first: number; readonly last: number };

export type Drawn = Range & {
	/** Scrolls line `at` into sight. */
	readonly show: (at: number) => void;
};

/** `starts` in rem. */
export function useDrawn(list: RefObject<HTMLElement | null>, starts: readonly number[]): Drawn {
	const sight = useContext(SightOfView);
	// The first picture has only what is in sight: it is there sooner.
	const around = useRef(0);
	const [range, setRange] = useState<Range>(() => rangeAt(starts, 0, innerHeight, 0));
	const now = useRef(starts);
	const look = useCallback(() => {
		const element = list.current;
		const scroller = scrollerOf(element);
		// Out of sight it stays as it was left: it is back at the same place.
		if (element === null || scroller === undefined || !sight.read() || scroller.clientHeight === 0) return;
		const top = scroller.getBoundingClientRect().top - element.getBoundingClientRect().top;
		const next = rangeAt(now.current, top, top + scroller.clientHeight, around.current);
		setRange((before) => (before.first === next.first && before.last === next.last ? before : next));
	}, [list, sight]);
	useLayoutEffect(() => {
		now.current = starts;
		look();
	}, [starts, look]);
	useLayoutEffect(() => {
		const scroller = scrollerOf(list.current);
		if (scroller === undefined) return;
		const sizes = new ResizeObserver(look);
		sizes.observe(scroller);
		scroller.addEventListener("scroll", look, { passive: true });
		const unsubscribe = sight.subscribe(look);
		return () => {
			sizes.disconnect();
			scroller.removeEventListener("scroll", look);
			unsubscribe();
		};
	}, [list, look, sight]);
	const known = starts.length > 1;
	useEffect(() => {
		if (!known) return;
		const timer = setTimeout(() => {
			around.current = AROUND;
			look();
		}, 100);
		return () => clearTimeout(timer);
	}, [known, look]);
	const show = useCallback(
		(at: number) => {
			const element = list.current;
			const scroller = scrollerOf(element);
			if (element === null || scroller === undefined) return;
			const top = element.getBoundingClientRect().top + (now.current[at] ?? 0) * rem();
			const middle = scroller.getBoundingClientRect().top + scroller.clientHeight / 2;
			scroller.scrollTop += top - middle;
			look();
		},
		[list, look],
	);
	return { ...range, show };
}

export const rem = () => Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

function rangeAt(starts: readonly number[], top: number, bottom: number, around: number): Range {
	const unit = rem();
	return { first: lineAt(starts, (top - around) / unit), last: lineAt(starts, (bottom + around) / unit) };
}
