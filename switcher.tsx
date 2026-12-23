// The row of icons below Search: the whole tree, what is unread, the person's pins, and a plus. `row-place.tsx` puts it there.

import {
	ChevronLeftIcon,
	ChevronRightIcon,
	ContextMenu,
	EditIcon,
	ErrorLine,
	KeepOffIcon,
	useAction,
	useMessages,
	usePageSlot,
} from "@earendil-works/pi-roam/v1/web";
import { type KeyboardEvent, type ReactNode, type RefObject, useLayoutEffect, useRef, useState } from "react";
import { AddPin } from "./add-pin.tsx";
import { IconPicker } from "./icon-picker.tsx";
import { useInside, useUnreadIn } from "./inside.tsx";
import { colorOf } from "./looks.ts";
import { messages } from "./messages.ts";
import { Face } from "./pin-face.tsx";
import { moved, UNREAD } from "./pin-list.ts";
import type { ShownPin } from "./pins.ts";
import { type Reorder, useReorder } from "./reorder.ts";
import { AllIcon, UnreadIcon } from "./row-icons.tsx";
import styles from "./sidebar.module.css";
import { Tip } from "./tip.tsx";
import { Picking, type PickingFor, type Switcher } from "./view.ts";

export function Row({ switcher }: { readonly switcher: Switcher }) {
	if (switcher.state === "off") return null;
	return (
		<>
			{/* Nothing until it is known: a row that changes its mind is worse than one that comes a moment later. */}
			{switcher.shown.length === 0 && switcher.state === "loading" ? (
				<div className={styles.row} />
			) : (
				<Icons switcher={switcher} />
			)}
			<Picker switcher={switcher} />
		</>
	);
}

/** The icon picker, at the pin or at the row of the tree it was asked for. */
function Picker({ switcher }: { readonly switcher: Switcher }) {
	const { shown, looks, setLook } = switcher;
	const action = useAction();
	const [picking, pick] = usePageSlot(Picking);
	return (
		<>
			{picking === undefined ? null : (
				<IconPicker
					anchor={() => anchorOf(picking)}
					key={`${picking.from} ${picking.workspace}`}
					letters={shown.find(({ workspace }) => workspace === picking.workspace)?.letters}
					look={looks.get(picking.workspace)}
					name={picking.name}
					onClose={() => pick(undefined)}
					onPick={(look) => void action.overlap((context) => setLook(picking.workspace, look, context))}
				/>
			)}
			<ErrorLine text={action.error} />
		</>
	);
}

function anchorOf({ workspace, from }: PickingFor): HTMLElement | null {
	const pin = `[data-wow-sidebar-pin="${workspace}"]`;
	const row = `[data-wow-sidebar-seen] [data-coding-row="${workspace}"]`;
	return (
		document.querySelector<HTMLElement>(from === "row" ? pin : row) ??
		document.querySelector<HTMLElement>(from === "row" ? row : pin)
	);
}

function Icons({ switcher }: { readonly switcher: Switcher }) {
	const { shown, view, choose, change, canLook } = switcher;
	const { t } = useMessages(messages);
	const action = useAction();
	const [picking, pick] = usePageSlot(Picking);
	const [said, say] = useState("");
	const toolbar = useRef<HTMLDivElement>(null);
	const scroller = useRef<HTMLDivElement>(null);
	const order = shown.map(({ workspace }) => workspace);
	const move = (pin: ShownPin, to: number) => {
		if (to < 0 || to >= order.length) return;
		say(t("movedTo", pin.name, to + 1, order.length));
		void action.overlap((context) => change(moved(pin.workspace, to, order), context));
	};
	const reorder = useReorder(shown.length, (from, to) => {
		const pin = shown[from];
		if (pin !== undefined) move(pin, to);
	});
	useInSight(scroller, picking?.workspace ?? view ?? undefined, order.join());
	const add = (
		<AddPin
			hint={shown.length === 0}
			onPick={(workspace) => {
				void action.overlap((context) => {
					const saved = switcher.pin(workspace, context);
					choose(workspace);
					return saved;
				});
			}}
			pinned={switcher.ids}
		/>
	);
	const error = <ErrorLine text={action.error} />;
	/** One stop for Tab; the arrows walk along the row. */
	const onKeyDown = (event: KeyboardEvent) => {
		const buttons = [...(toolbar.current?.querySelectorAll<HTMLElement>("button") ?? [])];
		const at = buttons.indexOf(document.activeElement as HTMLElement);
		if (at === -1 || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
		const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: buttons.length - 1 }[event.key];
		if (to === undefined) return;
		event.preventDefault();
		buttons[(to + buttons.length) % buttons.length]?.focus();
	};
	return (
		<>
			<div
				aria-label={t("row")}
				className={styles.row}
				data-wow-sidebar-row=""
				onKeyDown={onKeyDown}
				ref={toolbar}
				role="toolbar"
			>
				<IconSwitch
					label={t("all")}
					on={view === null}
					stop={view !== UNREAD && !shown.some(({ workspace }) => workspace === view)}
					onPress={() => choose(null)}
				>
					<AllIcon />
				</IconSwitch>
				<UnreadSwitch on={view === UNREAD} onPress={() => choose(UNREAD)} />
				<div
					className={styles.pins}
					data-dragging={reorder.drag === undefined ? undefined : ""}
					onWheel={({ currentTarget, deltaX, deltaY }) => {
						if (Math.abs(deltaY) > Math.abs(deltaX)) currentTarget.scrollLeft += deltaY;
					}}
					ref={scroller}
				>
					{shown.map((pin, at) => (
						<PinSwitch
							at={at}
							count={shown.length}
							key={pin.workspace}
							move={(to) => move(pin, to)}
							on={view === pin.workspace}
							onIcon={
								canLook ? () => pick({ workspace: pin.workspace, name: pin.name, from: "row" }) : undefined
							}
							onPress={() => choose(pin.workspace)}
							onUnpin={() => void action.overlap((context) => switcher.unpin(pin.workspace, context))}
							pin={pin}
							reorder={reorder}
						/>
					))}
				</div>
				{add}
			</div>
			{error}
			<span aria-live="polite" className={styles.said}>
				{said}
			</span>
		</>
	);
}

/** Keeps the pin `workspace` in sight in a row that scrolls. */
function useInSight(scroller: RefObject<HTMLElement | null>, workspace: string | undefined, order: string): void {
	// biome-ignore lint/correctness/useExhaustiveDependencies: a pin moved within the row is out of sight too.
	useLayoutEffect(() => {
		const row = scroller.current;
		const pin = workspace && row?.querySelector<HTMLElement>(`[data-wow-sidebar-pin="${workspace}"]`);
		if (!row || !pin) return;
		const show = () => {
			// Its neighbour shows that there is more.
			const margin = pin.offsetWidth;
			const left = pin.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft;
			if (left - margin < row.scrollLeft) row.scrollLeft = left - margin;
			else if (left + 2 * margin > row.scrollLeft + row.clientWidth)
				row.scrollLeft = left + 2 * margin - row.clientWidth;
		};
		// It tells the first size too, once the page is laid out and before it is painted: asking for it here would lay out
		// the whole tree once more. Then when a closed drawer opens, and when the sidebar gets narrower.
		const sizes = new ResizeObserver(show);
		sizes.observe(row);
		return () => sizes.disconnect();
	}, [scroller, workspace, order]);
}

function UnreadSwitch({ on, onPress }: { readonly on: boolean; readonly onPress: () => void }) {
	const { t } = useMessages(messages);
	const some = useInside(({ sessions }) => sessions !== undefined && sessions.length > 0);
	return (
		<IconSwitch
			button={{ "data-wow-sidebar-unread-switch": some ? "some" : "none" }}
			label={t(some ? "unreadSome" : "unreadView")}
			on={on}
			onPress={onPress}
			tip={t("unreadView")}
		>
			<UnreadIcon some={some} />
		</IconSwitch>
	);
}

function IconSwitch(props: {
	readonly label: string;
	readonly on: boolean;
	/** Where Tab stops in the row. */
	readonly stop?: boolean;
	readonly onPress: () => void;
	readonly children: ReactNode;
	readonly tip?: string;
	readonly button?: Omit<React.ComponentPropsWithRef<"button">, "onClick" | "children"> & {
		readonly "data-wow-sidebar-unread-switch"?: "some" | "none";
	};
}) {
	const { label, tip = label, on, stop = on, onPress, children, button } = props;
	return (
		<Tip
			button={
				<button
					{...button}
					aria-label={label}
					aria-pressed={on}
					className={styles.icon}
					onClick={onPress}
					tabIndex={stop ? 0 : -1}
					type="button"
				/>
			}
			side="bottom"
			text={tip}
		>
			<span className={styles.cell}>{children}</span>
		</Tip>
	);
}

function PinSwitch(props: {
	readonly pin: ShownPin;
	readonly at: number;
	readonly count: number;
	readonly on: boolean;
	readonly onPress: () => void;
	/** `undefined`: icons can't be kept now. */
	readonly onIcon: (() => void) | undefined;
	readonly onUnpin: () => void;
	readonly move: (to: number) => void;
	readonly reorder: Reorder;
}) {
	const { pin, at, count, on, onPress, onIcon, onUnpin, move, reorder } = props;
	const { t } = useMessages(messages);
	const inside = useUnreadIn(pin.workspace);
	const unread = inside && !on;
	const onKeyDown = (event: KeyboardEvent) => {
		const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
		if (!event.shiftKey || by === undefined) return;
		event.preventDefault();
		move(at + by);
	};
	return (
		<ContextMenu.Root>
			<ContextMenu.Trigger className={styles.pin} render={<span />} style={reorder.styleOf(at)}>
				<IconSwitch
					button={{
						...reorder.handlersOf(at),
						...{
							"data-wow-sidebar-pin": pin.workspace,
							"data-wow-sidebar-color": colorOf(pin.look),
							"data-lifted": reorder.drag?.from === at ? "" : undefined,
						},
						onKeyDown,
					}}
					label={unread ? t("unread", pin.name) : pin.name}
					on={on}
					onPress={() => {
						if (!reorder.justDropped()) onPress();
					}}
					tip={pin.name}
				>
					<Face letters={pin.letters} look={pin.look} />
					{unread ? <span aria-hidden="true" className={styles.dot} data-wow-sidebar-unread="" /> : null}
				</IconSwitch>
			</ContextMenu.Trigger>
			<ContextMenu.Portal>
				<ContextMenu.Positioner>
					<ContextMenu.Popup>
						{onIcon === undefined ? null : (
							<ContextMenu.Item closeOnClick icon={<EditIcon />} onClick={onIcon}>
								{t("icon")}
							</ContextMenu.Item>
						)}
						{at === 0 ? null : (
							<ContextMenu.Item closeOnClick icon={<ChevronLeftIcon />} onClick={() => move(at - 1)}>
								{t("moveLeft")}
							</ContextMenu.Item>
						)}
						{at === count - 1 ? null : (
							<ContextMenu.Item closeOnClick icon={<ChevronRightIcon />} onClick={() => move(at + 1)}>
								{t("moveRight")}
							</ContextMenu.Item>
						)}
						<ContextMenu.Item closeOnClick icon={<KeepOffIcon />} onClick={onUnpin}>
							{t("unpin")}
						</ContextMenu.Item>
					</ContextMenu.Popup>
				</ContextMenu.Positioner>
			</ContextMenu.Portal>
		</ContextMenu.Root>
	);
}
