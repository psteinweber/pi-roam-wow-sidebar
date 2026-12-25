// Dragging a pin along its row with a mouse or a pen. A finger scrolls the row; it has the menu, as the keyboard does.

import { type CSSProperties, type PointerEvent, useRef, useState } from "react";

type Drag = {
	readonly from: number;
	readonly to: number;
	readonly by: number;
	/** From one pin to the next. */
	readonly step: number;
};

export type Reorder = {
	readonly drag: Drag | undefined;
	readonly styleOf: (at: number) => CSSProperties | undefined;
	readonly handlersOf: (
		at: number,
	) => Pick<
		React.ComponentProps<"button">,
		"onPointerDown" | "onPointerMove" | "onPointerUp" | "onPointerCancel" | "onDragStart"
	>;
	/** Whether the click now is the end of a drag. */
	readonly justDropped: () => boolean;
};

const isStill = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A press that moves less is a press. */
const THRESHOLD = 5;

export function useReorder(count: number, drop: (from: number, to: number) => void): Reorder {
	const start = useRef<{ readonly x: number; readonly step: number }>(undefined);
	const dropped = useRef(false);
	const [drag, setDrag] = useState<Drag>();
	const end = () => {
		start.current = undefined;
		setDrag(undefined);
	};
	return {
		drag,
		styleOf: (at) => {
			if (drag === undefined) return undefined;
			const { from, to, by, step } = drag;
			if (at === from) return { transform: `translateX(${by}px)`, zIndex: 1 };
			const shift = at > from && at <= to ? -step : at < from && at >= to ? step : 0;
			return { transform: `translateX(${shift}px)`, transition: isStill() ? undefined : "transform 150ms ease-out" };
		},
		handlersOf: (at) => ({
			onDragStart: (event) => event.preventDefault(),
			onPointerDown: ({ button, pointerType, clientX, currentTarget }: PointerEvent<HTMLElement>) => {
				dropped.current = false;
				if (button !== 0 || pointerType === "touch" || count < 2) return;
				const cell = currentTarget.parentElement;
				// Another one of its group, which a line ends.
				const beside = [cell?.nextElementSibling, cell?.previousElementSibling].find(
					(each) => each && !each.matches("hr"),
				);
				if (!cell || !beside) return;
				const step = Math.abs(beside.getBoundingClientRect().left - cell.getBoundingClientRect().left);
				start.current = { x: clientX, step };
			},
			onPointerMove: ({ clientX, currentTarget, pointerId }) => {
				if (start.current === undefined) return;
				const { x, step } = start.current;
				if (drag === undefined && Math.abs(clientX - x) < THRESHOLD) return;
				currentTarget.setPointerCapture(pointerId);
				const by = Math.min(Math.max(clientX - x, -at * step), (count - 1 - at) * step);
				setDrag({ from: at, to: at + Math.round(by / step), by, step });
			},
			onPointerUp: () => {
				if (drag !== undefined) {
					dropped.current = true;
					if (drag.to !== drag.from) drop(drag.from, drag.to);
				}
				end();
			},
			onPointerCancel: end,
		}),
		justDropped: () => {
			const was = dropped.current;
			dropped.current = false;
			return was;
		},
	};
}
