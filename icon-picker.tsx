// Choosing a place's icon and colour: a search over the library, a row of colours, the icons. Any emoji typed in the
// search is taken as it is, and for a website's address its icon. The library is fetched when this first opens.

import { BACKGROUND_CONTEXT, reportError } from "@earendil-works/pi-roam/v1";
import {
	FolderIcon,
	Popover,
	SearchField,
	useMessages,
	useNarrowViewport,
	usePopup,
} from "@earendil-works/pi-roam/v1/web";
import { type KeyboardEvent, memo, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { siteOf } from "./favicon.ts";
import { emojiIn, faceOf, ICON_NAMES, storedIcon } from "./icons.ts";
import file from "./library/icons.txt?url";
import { type Library, type LibraryIcon, readLibrary, searchLibrary } from "./library.ts";
import { COLORS, colorOf, type Look } from "./looks.ts";
import { messages } from "./messages.ts";
import { Face } from "./pin-face.tsx";
import styles from "./sidebar.module.css";
import { useSite } from "./site-icon.tsx";
import { Tip } from "./tip.tsx";

let loaded: Library | undefined;

/** `failed`: only the icons the page has already. The next opening tries again. */
function useLibrary(): Library | "loading" | "failed" {
	const [library, setLibrary] = useState<Library | "loading" | "failed">(loaded ?? "loading");
	useEffect(() => {
		if (loaded !== undefined) return;
		let gone = false;
		fetch(file)
			.then((answer) => {
				if (!answer.ok) throw new Error(`the icon library: ${answer.status}`);
				return answer.text();
			})
			.then((text) => {
				loaded = readLibrary(text);
				if (!gone) setLibrary(loaded);
			})
			.catch((error: unknown) => {
				reportError("wow-sidebar: the icon library", error, BACKGROUND_CONTEXT);
				if (!gone) setLibrary("failed");
			});
		return () => {
			gone = true;
		};
	}, []);
	return library;
}

export function IconPicker(props: {
	readonly name: string;
	readonly look: Look | undefined;
	/** What stands for a pin without an icon; `undefined` for a place that isn't pinned. */
	readonly letters: string | undefined;
	/** A space has no colour: colours stand for folders. */
	readonly colors?: boolean;
	readonly anchor: () => HTMLElement | null;
	readonly onPick: (look: Look) => void;
	readonly onClose: () => void;
}) {
	const { name, look = {}, letters, colors = true, anchor, onPick, onClose } = props;
	const { t } = useMessages(messages);
	const popup = usePopup();
	const { open, onOpenChange } = popup;
	const opened = useRef(false);
	useLayoutEffect(() => {
		if (open) opened.current = true;
		else if (opened.current) onClose();
		else onOpenChange(true);
	}, [open, onOpenChange, onClose]);
	const narrow = useNarrowViewport();
	const body = useRef<HTMLDivElement>(null);
	const list = useRef<HTMLDivElement>(null);
	const [query, setQuery] = useState("");
	const library = useLibrary();
	const color = colorOf(look);
	const pick = (icon: string | undefined, outline?: string) => {
		onPick({ color: look.color, icon, outline });
		onOpenChange(false);
	};
	const latest = useRef(pick);
	useLayoutEffect(() => {
		latest.current = pick;
	});
	// One function for good: a colour doesn't draw several hundred icons again.
	const [pickIcon] = useState(() => (icon: LibraryIcon) => latest.current(icon.stored, icon.outline));
	const [pickSite] = useState(() => (icon: string) => latest.current(icon));
	const site = useSite(query, pickSite);
	const found = useMemo(
		() => (query.trim() === "" || typeof library === "string" ? undefined : searchLibrary(library, query)),
		[library, query],
	);
	const onKeyDown = (event: KeyboardEvent) => {
		if (event.nativeEvent.isComposing) return;
		const inField = event.target instanceof HTMLInputElement;
		if (inField && event.key === "Enter" && site !== undefined) void site.use();
		else if (inField && event.key === "Enter" && found?.[0] !== undefined) pickIcon(found[0]);
		else if (inField && event.key === "ArrowDown") list.current?.querySelector("button")?.focus();
		else return;
		event.preventDefault();
	};
	const language = t("library") === "de" ? "de" : "en";
	const own = faceOf(look.icon, look.outline);
	const stored = own.kind === "letters" ? undefined : look.icon;
	return (
		<Popover.Root popup={popup}>
			<Popover.Portal>
				<Popover.Positioner anchor={anchor} side="bottom" sideOffset={6}>
					<Popover.Popup
						aria-label={t("iconFor", name)}
						className={styles.picker}
						data-wow-sidebar-icons=""
						finalFocus={() => anchor()}
						// A phone's keyboard would cover the icons.
						initialFocus={narrow ? list : undefined}
						onKeyDown={onKeyDown}
						ref={body}
					>
						<SearchField
							onChange={(text) => {
								const emoji = siteOf(text) === undefined ? emojiIn(text) : undefined;
								if (emoji !== undefined) return pick(emoji);
								setQuery(text);
								list.current?.scrollTo(0, 0);
							}}
							placeholder={t("searchIcons")}
							value={query}
						/>
						{colors ? <Colors look={look} onPick={onPick} /> : null}
						{/* biome-ignore lint/a11y/noStaticElementInteractions: the arrow keys of the buttons inside it. */}
						<div
							className={styles.library}
							data-wow-sidebar-color={color}
							onKeyDown={walk}
							ref={list}
							tabIndex={-1}
						>
							{site?.line}
							{found !== undefined ? (
								found.length === 0 ? (
									site !== undefined ? null : (
										<output className={styles.quiet}>{t("noIcons")}</output>
									)
								) : (
									<div className={styles.grid}>
										<Icons icons={found} language={language} on={stored} onPick={pickIcon} />
									</div>
								)
							) : library === "loading" ? null : (
								<>
									<section className={styles.group}>
										<h3>{t("suggested")}</h3>
										<div className={styles.grid}>
											<Choice
												label={t(letters === undefined ? "noIcon" : "letter")}
												on={stored === undefined}
												onPick={() => pick(undefined)}
											>
												{letters === undefined ? (
													<FolderIcon />
												) : (
													<span className={styles.letters}>{letters}</span>
												)}
											</Choice>
											{own.kind === "site" ? (
												<Choice label={t("siteIcon")} on onPick={() => pick(look.icon)}>
													<Face letters="" look={look} />
												</Choice>
											) : null}
											{library === "failed" ? (
												ICON_NAMES.map((each) => (
													<Choice
														key={each}
														label={t(each)}
														on={stored === storedIcon(each)}
														onPick={() => pick(storedIcon(each))}
													>
														<Face letters="" look={{ icon: storedIcon(each) }} />
													</Choice>
												))
											) : (
												<Icons
													icons={library.suggested}
													language={language}
													on={stored}
													onPick={pickIcon}
												/>
											)}
										</div>
									</section>
									{library === "failed" ? (
										<output className={styles.quiet}>{t("fewIcons")}</output>
									) : (
										library.groups.map(({ names, icons }) => (
											<section className={styles.group} key={names.en}>
												<h3>{names[language]}</h3>
												<div className={styles.grid}>
													<Icons icons={icons} language={language} on={stored} onPick={pickIcon} />
												</div>
											</section>
										))
									)}
								</>
							)}
						</div>
					</Popover.Popup>
				</Popover.Positioner>
			</Popover.Portal>
		</Popover.Root>
	);
}

function Colors({ look, onPick }: { readonly look: Look; readonly onPick: (look: Look) => void }) {
	const { t } = useMessages(messages);
	const color = colorOf(look);
	return (
		// biome-ignore lint/a11y/useSemanticElements: a fieldset can't be laid out as a row everywhere.
		<div aria-label={t("color")} className={styles.colors} onKeyDown={walk} role="group">
			{[undefined, ...COLORS].map((each) => (
				<Tip
					button={
						<button
							aria-label={t(each ?? "noColor")}
							aria-pressed={each === color}
							className={styles.color}
							data-wow-sidebar-color={each}
							onClick={() => onPick({ ...look, color: each })}
							tabIndex={each === color ? 0 : -1}
							type="button"
						/>
					}
					key={each ?? "none"}
					text={t(each ?? "noColor")}
				>
					{null}
				</Tip>
			))}
		</div>
	);
}

const Icons = memo(function Icons(props: {
	readonly icons: readonly LibraryIcon[];
	readonly language: "en" | "de";
	readonly on: string | undefined;
	readonly onPick: (icon: LibraryIcon) => void;
}) {
	const { icons, language, on, onPick } = props;
	return icons.map((icon) => (
		<Choice key={icon.stored} label={icon.names[language]} on={icon.stored === on} onPick={() => onPick(icon)}>
			<Face letters="" look={{ icon: icon.stored, outline: icon.outline }} />
		</Choice>
	));
});

/** Its name is the browser's own hint: several hundred of Pi Roam's would make the picker slow. */
function Choice(props: {
	readonly label: string;
	readonly on: boolean;
	readonly onPick: () => void;
	readonly children: ReactNode;
}) {
	return (
		<button
			aria-label={props.label}
			aria-pressed={props.on}
			className={styles.choice}
			onClick={props.onPick}
			tabIndex={props.on ? 0 : -1}
			title={props.label}
			type="button"
		>
			{props.children}
		</button>
	);
}

/** One stop for Tab; the arrows walk through the buttons as they lie on the screen. */
function walk(event: KeyboardEvent<HTMLElement>): void {
	const buttons = [...event.currentTarget.querySelectorAll("button")];
	const from = document.activeElement;
	const at = buttons.indexOf(from as HTMLButtonElement);
	const along = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
	const down = { ArrowDown: 1, ArrowUp: -1 }[event.key];
	if (from === null || at === -1 || (along === undefined && down === undefined)) return;
	event.preventDefault();
	if (along !== undefined) {
		buttons[at + along]?.focus();
		return;
	}
	const start = from.getBoundingClientRect();
	const ahead = down === 1 ? buttons.slice(at + 1) : buttons.slice(0, at).reverse();
	let row: number | undefined;
	let best: { readonly button: HTMLButtonElement; readonly off: number } | undefined;
	for (const button of ahead) {
		const { top, left } = button.getBoundingClientRect();
		if (Math.abs(top - start.top) < 1) continue;
		row ??= top;
		if (Math.abs(top - row) >= 1) break;
		const off = Math.abs(left - start.left);
		if (best === undefined || off < best.off) best = { button, off };
	}
	best?.button.focus();
}
