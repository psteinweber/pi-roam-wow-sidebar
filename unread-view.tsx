// The Unread view: all unread sessions as one flat list, however deep they are, each with where it is. Pi Roam draws the
// rows, with their menus and marks.

import { SideNavigation } from "@earendil-works/elanor-react";
import { NO_TIME, Workspace, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { ReadAt } from "@earendil-works/pi-roam/v1/sessions";
import { useHeldEach, useMessages } from "@earendil-works/pi-roam/v1/web";
import {
	type CodingRailSection,
	type RailModel,
	type RailRow,
	RailRowView,
} from "@earendil-works/pi-roam/v1/web/coding";
import { memo, useContext, useMemo, useState, useSyncExternalStore } from "react";
import { LevelsOfList, ViewTitle } from "./calm-list.tsx";
import { InsideOfTree, type Path, type UnreadSession, useInside } from "./inside.tsx";
import { messages } from "./messages.ts";
import { isMuted } from "./mutes.ts";
import { wowSidebarPlugin } from "./plugin.ts";
import { UnreadIcon } from "./row-icons.tsx";
import { SightOfView } from "./sight.ts";
import styles from "./unread.module.css";

const LIST: CodingRailSection = {
	slot: "body",
	part: wowSidebarPlugin.id("unread"),
	order: 0,
	component: UnreadList,
};

/** `model` with the list in place of the tree. */
export function modelOfUnread(model: RailModel): RailModel {
	return { ...model, sections: [...model.sections.filter(({ slot }) => slot === "header"), LIST] };
}

/** The most shown at once: the next come up as these are read. */
const SHOWN_MAX = 100;
const ACTIVITY = ["activity"] as const;
const NONE: readonly UnreadSession[] = [];

type Seen = ReadonlyMap<WorkspaceId, UnreadSession>;

function UnreadList({ model }: { readonly model: RailModel }) {
	const { t } = useMessages(messages);
	const sight = useContext(SightOfView);
	const isCalm = useContext(LevelsOfList) !== undefined;
	const inside = useContext(InsideOfTree);
	const seen = useSyncExternalStore(sight.subscribe, sight.read);
	const now = useInside(({ sessions }) => sessions);
	const paths = useInside((known) => known.paths);
	const mutes = useInside((known) => known.mutes);
	const sessions = now ?? NONE;
	// All that showed since the person came here stays until they leave: what they open is read then, and would go away
	// under their hand.
	const [kept, setKept] = useState<Seen>(new Map());
	if (seen ? sessions.some((each) => kept.get(each.row) !== each) : kept.size > 0)
		setKept(seen ? new Map([...kept, ...sessions.map((each) => [each.row, each] as const)]) : new Map());
	const unread = useMemo(() => new Set(sessions.map(({ row }) => row)), [sessions]);
	const shown = useMemo(
		() =>
			[...new Map([...kept, ...sessions.map((each) => [each.row, each] as const)]).values()]
				.filter(({ row }) => paths.has(row) && !(mutes && isMuted(inside.pathOf(row, []), mutes)))
				.sort((a, b) => b.touchedAt - a.touchedAt),
		[kept, sessions, paths, mutes, inside],
	);
	const some = shown.slice(0, SHOWN_MAX);
	const read = useMemo(() => shown.filter(({ row }) => !unread.has(row)).map(({ row }) => row), [shown, unread]);
	// What is read now is in no list any more: whether it works or failed comes from itself.
	const activities = useHeldEach(
		Workspace,
		useMemo(() => read.map((workspace) => ({ workspace })), [read]),
		ACTIVITY,
	);
	return (
		<div data-wow-sidebar-unread-list="">
			{isCalm ? (
				<ViewTitle text={t("unreadView")} />
			) : (
				<h2 className={styles.title}>
					<span className={styles.tile}>
						<UnreadIcon some={sessions.length > 0} />
					</span>
					{t("unreadView")}
				</h2>
			)}
			{now === undefined ? null : some.length === 0 ? (
				<output className={styles.empty}>{t("caughtUp")}</output>
			) : (
				<SideNavigation.Root aria-label={t("unreadView")}>
					<SideNavigation.List>
						{some.map((session) => {
							const hold = activities[read.indexOf(session.row)];
							return (
								<Item
									activity={hold?.kind === "ready" ? hold.held.data.activity : undefined}
									key={session.row}
									model={model}
									path={paths.get(session.row) ?? []}
									session={session}
									unread={unread.has(session.row)}
								/>
							);
						})}
					</SideNavigation.List>
				</SideNavigation.Root>
			)}
			{shown.length > some.length ? (
				<p className={styles.empty}>{t("moreUnread", shown.length - some.length)}</p>
			) : null}
		</div>
	);
}

type Activity = Pick<UnreadSession, "touchedAt" | "attention" | "summary">;

const Item = memo(function Item(props: {
	readonly model: RailModel;
	readonly session: UnreadSession;
	readonly path: Path;
	readonly unread: boolean;
	readonly activity: Activity | undefined;
}) {
	const { model, session, path, unread, activity } = props;
	const row = useMemo<RailRow>(() => {
		const { touchedAt, attention, summary } = activity ?? session;
		const { [ReadAt.name]: _, ...others } = session.marks;
		return {
			kind: "workspace",
			workspace: session.row,
			workspaceKind: session.kind as Extract<RailRow, { kind: "workspace" }>["workspaceKind"],
			name: path.at(-1)?.name ?? session.name,
			path: path.map(({ workspace }) => workspace),
			presence: {
				kind: "present",
				touchedAt: touchedAt ?? NO_TIME,
				attention,
				summary,
				marks: unread ? session.marks : others,
			},
			access: undefined,
		};
	}, [session, path, unread, activity]);
	return (
		<SideNavigation.Item className={styles.item} data-wow-sidebar-unread-item={session.row}>
			<RailRowView model={model} row={row} />
			<span className={styles.where}>
				{path
					.slice(1, -1)
					.map(({ name }) => name)
					.join(" › ")}
			</span>
		</SideNavigation.Item>
	);
});
