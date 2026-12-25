// A searchable list to choose from: projects to pin, what to put into a space, where a new session goes.

import { Text } from "@earendil-works/elanor-react";
import { rankLabel } from "@earendil-works/pi-roam/v1/mentions";
import {
	CheckIcon,
	ChoiceRow,
	Popover,
	RowList,
	SearchField,
	SheetFrame,
	useMessages,
	useNarrowViewport,
	usePopup,
	useSheet,
} from "@earendil-works/pi-roam/v1/web";
import {
	type ComponentType,
	type KeyboardEvent,
	type ReactNode,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { messages } from "./messages.ts";
import styles from "./sidebar.module.css";

/** The most shown at once: the search finds the others. */
const SHOWN_MAX = 50;
/** `rankLabel`'s score for a part of the text; less is only its letters in order. */
const PART = 50;

export type Choice = {
	readonly key: string;
	readonly name: string;
	/** What it is in. */
	readonly above: string;
	readonly Icon: ComponentType | undefined;
	/** It is chosen already. */
	readonly on?: boolean;
	/** It stands in the list only when the person looks for it. */
	readonly hidden?: boolean;
};

export function Choices(props: {
	/** `undefined` while they load. */
	readonly all: readonly Choice[] | undefined;
	readonly search: string;
	/** What it says when there is nothing to choose from. */
	readonly nothing: string;
	readonly onPick: (key: string) => void;
	/** Above the list. */
	readonly children?: ReactNode;
}) {
	const { all, search, nothing, onPick, children } = props;
	const { t } = useMessages(messages);
	const [query, setQuery] = useState("");
	const list = useRef<HTMLDivElement>(null);
	const found = useMemo(
		() =>
			query.trim() === ""
				? (all ?? []).filter(({ hidden }) => hidden !== true)
				: (all ?? [])
						.map((each) => ({
							each,
							score: Math.max(rankLabel(query, each.name), rankLabel(query, `${each.above} ${each.name}`) - 1),
						}))
						.filter(({ score }) => score >= PART - 1)
						.sort((a, b) => b.score - a.score)
						.map(({ each }) => each),
		[all, query],
	);
	const ready = all !== undefined;
	// It keeps the height it opened with: the field stays where it is while the list gets shorter.
	useLayoutEffect(() => {
		if (ready && list.current !== null && list.current.style.minBlockSize === "")
			list.current.style.minBlockSize = `${list.current.offsetHeight}px`;
	}, [ready]);
	/** Enter in the field takes the first match; the arrows walk from the field through the rows and back. */
	const onKeyDown = (event: KeyboardEvent) => {
		if (event.nativeEvent.isComposing) return;
		const stops = [...(list.current?.querySelectorAll<HTMLElement>("input, button") ?? [])];
		const at = stops.findIndex((stop) => stop.matches(":focus"));
		const [first] = found;
		if (event.key === "Enter" && stops[at] instanceof HTMLInputElement && first !== undefined) onPick(first.key);
		else if (event.key === "ArrowDown") stops[at + 1]?.focus();
		else if (event.key === "ArrowUp") stops[at - 1]?.focus();
		else return;
		event.preventDefault();
	};
	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: the keys of the field and the buttons inside it.
		<div className={styles.choices} data-wow-sidebar-choices="" onKeyDown={onKeyDown} ref={list}>
			{children}
			<SearchField onChange={setQuery} placeholder={search} value={query} />
			{found.length === 0 ? (
				<Text className={styles.quiet} render={<output />}>
					{ready ? (query.trim() === "" ? nothing : t("nothingFound")) : t("loading")}
				</Text>
			) : (
				<RowList>
					{found.slice(0, SHOWN_MAX).map(({ key, name, above, Icon, on }) => (
						<ChoiceRow
							description={above === "" ? undefined : above}
							end={on === undefined ? undefined : on ? <CheckIcon /> : null}
							Icon={Icon}
							key={key}
							name={name}
							onChoose={() => onPick(key)}
						/>
					))}
				</RowList>
			)}
			{found.length > SHOWN_MAX && <Text className={styles.quiet}>{t("more", found.length - SHOWN_MAX)}</Text>}
		</div>
	);
}

/** A list the person is asked in, from anywhere: beside `anchor`, on a phone as a sheet. */
export function Ask(props: {
	readonly title: string;
	readonly anchor: () => HTMLElement | null;
	readonly onClose: () => void;
	readonly children: ReactNode;
}) {
	const { title, anchor, onClose, children } = props;
	const narrow = useNarrowViewport();
	return narrow ? (
		<AsSheet onClose={onClose} title={title}>
			{children}
		</AsSheet>
	) : (
		<Beside anchor={anchor} onClose={onClose} title={title}>
			{children}
		</Beside>
	);
}

/** Back closes it. */
function AsSheet({ title, onClose, children }: Omit<Parameters<typeof Ask>[0], "anchor">) {
	const sheet = useSheet();
	const open = sheet.isOpen(SHEET);
	const opened = useRef(false);
	const latest = useRef(sheet);
	useLayoutEffect(() => {
		latest.current = sheet;
		if (open) opened.current = true;
		else if (opened.current) onClose();
	});
	useLayoutEffect(() => {
		latest.current.open(SHEET);
		return () => {
			if (latest.current.isOpen(SHEET)) latest.current.close();
		};
	}, []);
	return open ? (
		<SheetFrame onClose={sheet.close} title={title}>
			{children}
		</SheetFrame>
	) : null;
}
const SHEET = "ask";

function Beside({ title, anchor, onClose, children }: Parameters<typeof Ask>[0]) {
	const popup = usePopup();
	const { open, onOpenChange } = popup;
	const opened = useRef(false);
	useLayoutEffect(() => {
		if (open) opened.current = true;
		else if (opened.current) onClose();
		else onOpenChange(true);
	}, [open, onOpenChange, onClose]);
	return (
		<Popover.Root popup={popup}>
			<Popover.Portal>
				<Popover.Positioner align="start" anchor={anchor} side="bottom" sideOffset={6}>
					<Popover.Popup aria-label={title} className={styles.ask}>
						{children}
					</Popover.Popup>
				</Popover.Positioner>
			</Popover.Portal>
		</Popover.Root>
	);
}
