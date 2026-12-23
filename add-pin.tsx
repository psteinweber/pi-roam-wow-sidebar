// The plus: a searchable list of the projects the person can see. With no pins yet it says in words what it is for.

import { Button, Text } from "@earendil-works/elanor-react";
import { PI_WORKSPACE, type RolePlaceRow, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { rankLabel } from "@earendil-works/pi-roam/v1/mentions";
import {
	AddIcon,
	ChoiceRow,
	FolderIcon,
	KeepIcon,
	PickerShell,
	RowList,
	SearchField,
	useMessages,
	useRolePlaces,
} from "@earendil-works/pi-roam/v1/web";
import { type KeyboardEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import { messages } from "./messages.ts";
import styles from "./sidebar.module.css";

/** The most projects shown at once: the search finds the others. */
const SHOWN_MAX = 50;
/** `rankLabel`'s score for a part of the text; less is only its letters in order. */
const PART = 50;

type Props = {
	readonly pinned: ReadonlySet<WorkspaceId>;
	readonly onPick: (workspace: WorkspaceId) => void;
};

export function AddPin({ hint, ...choices }: Props & { readonly hint: boolean }) {
	const { t } = useMessages(messages);
	// Read before it opens: a list that comes later would move the field away under the pointer.
	const places = useRolePlaces(PI_WORKSPACE, { containers: true });
	return (
		<PickerShell
			title={t("add")}
			trigger={
				hint ? (
					<Button className={styles.hint} hierarchy="tertiary" iconStart={<KeepIcon />} type="button">
						{t("hint")}
					</Button>
				) : (
					<button aria-label={t("add")} className={styles.icon} tabIndex={-1} title={t("add")} type="button">
						<AddIcon />
					</button>
				)
			}
		>
			{(close) => (
				<Choices
					{...choices}
					rows={places.kind === "ready" ? places.rows : undefined}
					onPick={(workspace) => {
						close();
						choices.onPick(workspace);
					}}
				/>
			)}
		</PickerShell>
	);
}

type Choice = { readonly workspace: WorkspaceId; readonly name: string; readonly above: string };

function choicesOf(rows: readonly RolePlaceRow[], pinned: ReadonlySet<WorkspaceId>): readonly Choice[] {
	return rows
		.filter(({ workspace, path }) => path.length > 1 && !pinned.has(workspace))
		.map(({ workspace, name, path }) => ({
			workspace,
			name,
			above: path
				.slice(1, -1)
				.map((each) => each.name)
				.join(" › "),
		}))
		.sort((a, b) => `${a.above} ${a.name}`.localeCompare(`${b.above} ${b.name}`));
}

function Choices({ pinned, onPick, rows }: Props & { readonly rows: readonly RolePlaceRow[] | undefined }) {
	const { t } = useMessages(messages);
	const [query, setQuery] = useState("");
	const list = useRef<HTMLDivElement>(null);
	const all = useMemo(() => choicesOf(rows ?? [], pinned), [rows, pinned]);
	const found = useMemo(
		() =>
			query.trim() === ""
				? all
				: all
						.map((each) => ({
							each,
							score: Math.max(rankLabel(query, each.name), rankLabel(query, `${each.above} ${each.name}`) - 1),
						}))
						.filter(({ score }) => score >= PART - 1)
						.sort((a, b) => b.score - a.score)
						.map(({ each }) => each),
		[all, query],
	);
	// It keeps the height it opened with: the field stays where it is while the list gets shorter.
	useLayoutEffect(() => {
		if (rows !== undefined && list.current !== null && list.current.style.minBlockSize === "")
			list.current.style.minBlockSize = `${list.current.offsetHeight}px`;
	}, [rows]);
	/** Enter in the field takes the first match; the arrows walk from the field through the rows and back. */
	const onKeyDown = (event: KeyboardEvent) => {
		if (event.nativeEvent.isComposing) return;
		const stops = [...(list.current?.querySelectorAll<HTMLElement>("input, button") ?? [])];
		const at = stops.findIndex((stop) => stop.matches(":focus"));
		const [first] = found;
		if (event.key === "Enter" && stops[at] instanceof HTMLInputElement && first !== undefined)
			onPick(first.workspace);
		else if (event.key === "ArrowDown") stops[at + 1]?.focus();
		else if (event.key === "ArrowUp") stops[at - 1]?.focus();
		else return;
		event.preventDefault();
	};
	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: the keys of the field and the buttons inside it.
		<div className={styles.choices} onKeyDown={onKeyDown} ref={list}>
			<SearchField onChange={setQuery} placeholder={t("search")} value={query} />
			{found.length === 0 ? (
				<Text className={styles.quiet} render={<output />}>
					{t(rows === undefined ? "loading" : all.length === 0 && rows.length > 1 ? "allPinned" : "none")}
				</Text>
			) : (
				<RowList>
					{found.slice(0, SHOWN_MAX).map(({ workspace, name, above }) => (
						<ChoiceRow
							description={above === "" ? undefined : above}
							Icon={FolderIcon}
							key={workspace}
							name={name}
							onChoose={() => onPick(workspace)}
						/>
					))}
				</RowList>
			)}
			{found.length > SHOWN_MAX && <Text className={styles.quiet}>{t("more", found.length - SHOWN_MAX)}</Text>}
		</div>
	);
}
