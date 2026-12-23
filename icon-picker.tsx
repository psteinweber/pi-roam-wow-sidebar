// Choosing a pin's icon: its first letter, one of the line icons, or any emoji from the keyboard.

import { Popover, useMessages, usePopup } from "@earendil-works/pi-roam/v1/web";
import { type KeyboardEvent, type ReactNode, useLayoutEffect, useRef } from "react";
import { emojiIn, faceOf, ICON_NAMES, storedIcon } from "./icons.ts";
import { messages } from "./messages.ts";
import { LineIcon, PinFace } from "./pin-face.tsx";
import type { ShownPin } from "./pins.ts";
import styles from "./sidebar.module.css";
import { Tip } from "./tip.tsx";

/** As many as the style sheet's grid has. */
const COLUMNS = 8;

export function IconPicker(props: {
	readonly pin: ShownPin;
	readonly anchor: () => HTMLElement | null;
	readonly onPick: (icon: string | undefined) => void;
	readonly onClose: () => void;
}) {
	const { pin, anchor, onPick, onClose } = props;
	const { t } = useMessages(messages);
	const popup = usePopup();
	const { open, onOpenChange } = popup;
	const opened = useRef(false);
	useLayoutEffect(() => {
		if (open) opened.current = true;
		else if (opened.current) onClose();
		else onOpenChange(true);
	}, [open, onOpenChange, onClose]);
	const pick = (icon: string | undefined) => {
		onPick(icon);
		onOpenChange(false);
	};
	const face = faceOf(pin.icon);
	return (
		<Popover.Root popup={popup}>
			<Popover.Portal>
				<Popover.Positioner anchor={anchor} side="top" sideOffset={6}>
					<Popover.Popup
						aria-label={t("iconFor", pin.name)}
						finalFocus={() => anchor()}
						className={styles.picker}
						data-wow-sidebar-icons=""
					>
						{/* biome-ignore lint/a11y/noStaticElementInteractions: the arrow keys of the buttons inside it. */}
						<div className={styles.grid} onKeyDown={walk}>
							<Choice
								label={t("letter")}
								on={face.kind === "letters"}
								onPick={() => pick(undefined)}
								stop={face.kind !== "icon"}
							>
								<span className={styles.letters}>{pin.letters}</span>
							</Choice>
							{ICON_NAMES.map((name) => {
								const on = face.kind === "icon" && face.name === name;
								return (
									<Choice key={name} label={t(name)} on={on} onPick={() => pick(storedIcon(name))} stop={on}>
										<LineIcon name={name} />
									</Choice>
								);
							})}
						</div>
						<div className={styles.other}>
							{face.kind === "emoji" ? <PinFace pin={pin} /> : null}
							<input
								aria-label={t("otherEmoji")}
								onChange={({ currentTarget }) => {
									const emoji = emojiIn(currentTarget.value);
									if (emoji !== undefined) pick(emoji);
								}}
								placeholder={t("otherEmoji")}
							/>
						</div>
					</Popover.Popup>
				</Popover.Positioner>
			</Popover.Portal>
		</Popover.Root>
	);
}

/** One stop for Tab; the arrows walk through the grid. */
function walk(event: KeyboardEvent<HTMLElement>): void {
	const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: COLUMNS, ArrowUp: -COLUMNS }[event.key];
	if (by === undefined) return;
	event.preventDefault();
	const buttons = [...event.currentTarget.querySelectorAll("button")];
	buttons[buttons.indexOf(document.activeElement as HTMLButtonElement) + by]?.focus();
}

function Choice(props: {
	readonly label: string;
	readonly on: boolean;
	/** Where Tab stops in the grid. */
	readonly stop: boolean;
	readonly onPick: () => void;
	readonly children: ReactNode;
}) {
	return (
		<Tip
			button={
				<button
					aria-label={props.label}
					aria-pressed={props.on}
					className={styles.choice}
					onClick={props.onPick}
					tabIndex={props.stop ? 0 : -1}
					type="button"
				/>
			}
			text={props.label}
		>
			{props.children}
		</Tip>
	);
}
