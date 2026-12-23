// The row of icons above Pi Roam's own bottom row: the whole tree, the person's pins, and a plus.

import {
	AppsIcon,
	ChevronLeftIcon,
	ChevronRightIcon,
	ContextMenu,
	EditIcon,
	ErrorLine,
	KeepOffIcon,
	useAction,
	useMessages,
	usePageSlot,
	useSelection,
} from "@earendil-works/pi-roam/v1/web";
import { type KeyboardEvent, type ReactNode, type RefObject, useLayoutEffect, useRef, useState } from "react";
import { AddPin } from "./add-pin.tsx";
import type { Foot } from "./built-in.ts";
import { IconPicker } from "./icon-picker.tsx";
import { messages } from "./messages.ts";
import { Unread } from "./own.ts";
import { PinFace } from "./pin-face.tsx";
import { added, moved, removed, withIcon } from "./pin-list.ts";
import type { ShownPin } from "./pins.ts";
import { wowSidebarPlugin } from "./plugin.ts";
import { type Reorder, useReorder } from "./reorder.ts";
import { Safe } from "./safe.tsx";
import styles from "./sidebar.module.css";
import { Tip } from "./tip.tsx";
import { Picking, Root, type Switcher, useSwitcher } from "./view.ts";

export function footAround(BuiltIn: Foot): Foot {
	return function WowFoot({ model }) {
		const { frame } = model;
		return (
			<>
				{/* The collapsed sidebar shows no list to switch. */}
				{frame.kind === "sidebar" && frame.collapsed ? null : (
					<Safe instead={null}>
						<Row />
					</Safe>
				)}
				<BuiltIn model={model} />
			</>
		);
	};
}

function Row() {
	const [root] = usePageSlot(Root);
	const switcher = useSwitcher(root);
	if (switcher.state === "off" || root === undefined) return null;
	// Nothing until it is known: a row that changes its mind is worse than one that comes a moment later.
	if (switcher.shown.length === 0 && switcher.state === "loading") return <div className={styles.row} />;
	return <Icons switcher={switcher} />;
}

function Icons({ switcher }: { readonly switcher: Switcher }) {
	const { shown, view, choose, change } = switcher;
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
	const picked = shown.find(({ workspace }) => workspace === picking);
	useInSight(scroller, picking ?? view ?? undefined, order.join());
	const add = (
		<AddPin
			hint={shown.length === 0}
			onPick={(workspace) => {
				void action.overlap((context) => {
					const saved = change(added(workspace), context);
					choose(workspace);
					return saved;
				});
			}}
			pinned={switcher.ids}
		/>
	);
	const error = <ErrorLine text={action.error} />;
	if (shown.length === 0)
		return (
			<div className={styles.first} data-wow-sidebar-row="">
				{add}
				{error}
			</div>
		);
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
					stop={!shown.some(({ workspace }) => workspace === view)}
					onPress={() => choose(null)}
				>
					<AppsIcon />
				</IconSwitch>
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
							onIcon={() => pick(pin.workspace)}
							onPress={() => choose(pin.workspace)}
							onUnpin={() => void action.overlap((context) => change(removed(pin.workspace), context))}
							pin={pin}
							reorder={reorder}
						/>
					))}
				</div>
				{add}
			</div>
			{picked === undefined ? null : (
				<IconPicker
					anchor={() =>
						scroller.current?.querySelector<HTMLElement>(`[data-wow-sidebar-pin="${picked.workspace}"]`) ?? null
					}
					key={picked.workspace}
					onClose={() => pick(undefined)}
					onPick={(icon) => void action.overlap((context) => change(withIcon(picked.workspace, icon), context))}
					pin={picked}
				/>
			)}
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
		// Its neighbour shows that there is more.
		const margin = pin.offsetWidth;
		const left = pin.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft;
		if (left - margin < row.scrollLeft) row.scrollLeft = left - margin;
		else if (left + 2 * margin > row.scrollLeft + row.clientWidth)
			row.scrollLeft = left + 2 * margin - row.clientWidth;
	}, [scroller, workspace, order]);
}

function IconSwitch(props: {
	readonly label: string;
	readonly on: boolean;
	/** Where Tab stops in the row. */
	readonly stop?: boolean;
	readonly onPress: () => void;
	readonly children: ReactNode;
	readonly tip?: string;
	readonly button?: Omit<React.ComponentPropsWithRef<"button">, "onClick" | "children">;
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
			text={tip}
		>
			{children}
		</Tip>
	);
}

const ROW_SCREEN = { screen: wowSidebarPlugin.id("row") };

function PinSwitch(props: {
	readonly pin: ShownPin;
	readonly at: number;
	readonly count: number;
	readonly on: boolean;
	readonly onPress: () => void;
	readonly onIcon: () => void;
	readonly onUnpin: () => void;
	readonly move: (to: number) => void;
	readonly reorder: Reorder;
}) {
	const { pin, at, count, on, onPress, onIcon, onUnpin, move, reorder } = props;
	const { t } = useMessages(messages);
	const list = useSelection(Unread, { workspace: pin.workspace, ...ROW_SCREEN });
	const unread = !on && list.kind === "ready" && list.rows.length > 0;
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
					<PinFace pin={pin} />
					{unread ? <span aria-hidden="true" className={styles.dot} data-wow-sidebar-unread="" /> : null}
				</IconSwitch>
			</ContextMenu.Trigger>
			<ContextMenu.Portal>
				<ContextMenu.Positioner>
					<ContextMenu.Popup>
						<ContextMenu.Item closeOnClick icon={<EditIcon />} onClick={onIcon}>
							{t("icon")}
						</ContextMenu.Item>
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
