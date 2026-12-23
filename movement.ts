// What a switch does to the page beside changing the view: each view's own scroll position, and the short slide.

import { type RefObject, useLayoutEffect, useRef } from "react";
import { UNREAD, type View } from "./pin-list.ts";
import type { ShownPin } from "./pins.ts";
import { ROW } from "./row-place.tsx";

const SLIDE_MS = 180;
const SLIDE_PX = 20;

export function useMovement(
	frame: RefObject<HTMLElement | null>,
	view: View | undefined,
	detoured: boolean,
	pins: readonly ShownPin[],
): void {
	const tops = useRef(new Map<View, number>());
	const now = useRef(view);
	const order = useRef<readonly View[]>([]);
	useLayoutEffect(() => {
		order.current = [null, UNREAD, ...pins.map(({ workspace }) => workspace)];
	}, [pins]);
	useLayoutEffect(() => {
		const scroller = scrollerOf(frame.current);
		if (scroller === undefined) return;
		const onScroll = () => {
			if (now.current !== undefined && scroller.clientHeight > 0) tops.current.set(now.current, scroller.scrollTop);
		};
		scroller.addEventListener("scroll", onScroll, { passive: true });
		return () => scroller.removeEventListener("scroll", onScroll);
	}, [frame]);
	useLayoutEffect(() => {
		const before = now.current;
		now.current = view;
		if (view === undefined || before === view) return;
		const scroller = scrollerOf(frame.current);
		if (scroller === undefined) return;
		const top = tops.current.get(view) ?? 0;
		const back = order.current.indexOf(view) < order.current.indexOf(before ?? null);
		let ended = false;
		const ends: (() => void)[] = [];
		const place = () => {
			scroller.scrollTop = top;
			// What was opened is what the person looks for.
			if (detoured) ends.push(showOpened(frame.current));
		};
		// Still before the page is painted, but after the sections at rest are back: they are part of the height.
		queueMicrotask(() => {
			if (ended) return;
			if (scroller.clientHeight > 0) {
				place();
				// The first view of a page just is there.
				if (before !== undefined) ends.push(slide(frame.current, back ? -1 : 1));
				return;
			}
			// A closed drawer can't scroll: once it opens.
			const sizes = new ResizeObserver(() => {
				if (scroller.clientHeight === 0) return;
				sizes.disconnect();
				place();
			});
			sizes.observe(scroller);
			ends.push(() => sizes.disconnect());
		});
		return () => {
			ended = true;
			for (const end of ends) end();
		};
	}, [frame, view, detoured]);
}

/** Brings the row of what the page shows into sight, once it is drawn. */
function showOpened(frame: HTMLElement | null): () => void {
	let tries = 60;
	let next = 0;
	const look = () => {
		const row = frame?.querySelector(":scope > [data-wow-sidebar-seen] [aria-current='page']");
		if (row?.checkVisibility()) row.scrollIntoView({ block: "nearest" });
		else if (--tries > 0) next = requestAnimationFrame(look);
	};
	look();
	return () => cancelAnimationFrame(next);
}

/** A first picture that takes longer than this leaves no time for a slide. */
const SMOOTH_MS = 120;

/** Whether the last switch was too slow for one: the next goes without. */
let slow = false;

/** Answers what ends it early. */
function slide(frame: HTMLElement | null, direction: 1 | -1): () => void {
	const shown = frame?.querySelector(":scope > [data-wow-sidebar-seen]");
	// "+ New", Search and the row stay where they are.
	const lists = shown?.querySelectorAll(`[data-coding-browse] > :not([data-coding-section="${ROW.part}"])`) ?? [];
	const start = performance.now();
	const moving =
		slow || matchMedia("(prefers-reduced-motion: reduce)").matches
			? []
			: [...lists].map((list) =>
					list.animate(
						[
							{ transform: `translateX(${direction * SLIDE_PX}px)`, opacity: 0.3 },
							{ transform: "none", opacity: 1 },
						],
						{ duration: SLIDE_MS, easing: "cubic-bezier(0.25, 1, 0.5, 1)" },
					),
				);
	// It waits for the first picture of a long list, which would swallow its first steps.
	for (const each of moving) each.pause();
	let next = requestAnimationFrame(() => {
		next = requestAnimationFrame(() => {
			slow = performance.now() - start > SMOOTH_MS;
			for (const each of moving) slow ? each.cancel() : each.play();
		});
	});
	return () => {
		cancelAnimationFrame(next);
		for (const each of moving) each.cancel();
	};
}

function scrollerOf(element: HTMLElement | null): HTMLElement | undefined {
	for (let at = element?.parentElement; at; at = at.parentElement)
		if (/auto|scroll/.test(getComputedStyle(at).overflowY)) return at;
	return undefined;
}
