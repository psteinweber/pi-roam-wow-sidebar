// The rail: Pi Roam's own, once for the whole tree and once for each pin. All but the one shown are hidden, not removed,
// so a switch only changes which one is seen.

import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { slotOf, useHost } from "@earendil-works/pi-roam/v1/web";
import type { RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import { type MouseEvent, memo, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { keepForMenus } from "./actions.ts";
import type { Rail } from "./built-in.ts";
import calm from "./calm.module.css";
import { CalmTitle, LevelsOfList, modelWithCalmList, modelWithTitle } from "./calm-list.tsx";
import { SwitchCommands } from "./commands.tsx";
import { FillInside, Inside, InsideOfTree } from "./inside.tsx";
import { KeepView } from "./keep.tsx";
import { Levels, ReadView, useFlips, useFold } from "./levels.tsx";
import { FiguresOfList, useFigures, useListing } from "./listing.tsx";
import { placesWithIcon } from "./looks.ts";
import { useMovement } from "./movement.ts";
import { UNREAD, type View } from "./pin-list.ts";
import { modelAt, modelWithoutTree, modelWithRow, PinOfView, whileSeen } from "./pin-model.tsx";
import type { ShownPin } from "./pins.ts";
import { Questions } from "./questions.tsx";
import { RowHost } from "./row-place.tsx";
import { Safe } from "./safe.tsx";
import styles from "./sidebar.module.css";
import { Sight, SightOfView } from "./sight.ts";
import { ReadSpaces } from "./space-read.tsx";
import { ChangeSpaces, DeleteSpace, modelOfSpace, SpaceOfView } from "./space-view.tsx";
import { isSpace, type Space, spaceOf, viewOf } from "./spaces.ts";
import { Row } from "./switcher.tsx";
import tree from "./tree.module.css";
import { FoldsOfTree, LooksOfPlaces, modelWithLooks, useTouch } from "./tree-look.tsx";
import { modelOfUnread } from "./unread-view.tsx";
import { Asked, Picking, useFollowPage, useSwitcher } from "./view.ts";

/** How many pins are kept ready before the person has been there. */
const KEPT_MAX = 12;

export function railAround(BuiltIn: Rail): Rail {
	return function WowRail({ model }) {
		return (
			<Safe instead={<BuiltIn model={model} />}>
				<Views BuiltIn={BuiltIn} model={model} />
			</Safe>
		);
	};
}

function Views({ BuiltIn, model }: { readonly BuiltIn: Rail; readonly model: RailModel }) {
	const host = useHost();
	const { root, rootPath } = model;
	const switcher = useSwitcher(root);
	const { shown, ids, looks, canLook, mutes, changeMutes, pin, unpin, view, detoured, choose, state } = switcher;
	const { spaces, changeSpaces } = switcher;
	useFollowPage(switcher);
	// Another model only when another place has an icon: it makes every row look again.
	const withIcon = placesWithIcon(looks).join();
	const touch = useTouch();
	const listing = useListing();
	const figures = useFigures();
	const isCalm = listing !== "tree";
	const [levels] = useState(() => new Levels());
	const [inside] = useState(() => new Inside());
	const fold = useFold(model, true);
	const flips = useFlips();
	// Spaces and Unread have no place for what is in a session.
	const things = isCalm && model.thingsShown === "all" && view !== UNREAD && !isSpace(view) ? flips : undefined;
	const main = rootPath.length + 1;
	useLayoutEffect(
		() =>
			state === "off"
				? undefined
				: keepForMenus({
						ids,
						canLook,
						changeMutes,
						inside,
						pin,
						unpin,
						pickIcon: (workspace, name) => slotOf(host, Picking).set({ workspace, name, from: "tree" }),
						space: spaceOf(spaces, view),
						changeSpaces,
						ask: (question) => slotOf(host, Asked).set(question),
						calm: isCalm ? { levels, main, fold, things } : undefined,
					}),
		[
			state,
			ids,
			canLook,
			changeMutes,
			inside,
			pin,
			unpin,
			host,
			isCalm,
			levels,
			main,
			fold,
			things,
			spaces,
			view,
			changeSpaces,
		],
	);
	const looked = useMemo(
		() =>
			isCalm
				? modelWithCalmList(model)
				: modelWithLooks(model, new Set(withIcon === "" ? [] : (withIcon.split(",") as WorkspaceId[])), touch),
		[model, isCalm, withIcon, touch],
	);
	// The spaces are lists of their own, also beside the tree.
	const flat = useMemo(() => modelWithCalmList(model), [model]);
	const [row] = useState(() => document.createElement("div"));
	// Drawn out of sight once their rows are there.
	const [warm, setWarm] = useState<ReadonlySet<WorkspaceId>>(new Set());
	const onReady = useCallback((workspace: WorkspaceId) => setWarm((before) => new Set(before).add(workspace)), []);
	const current: View = view ?? null;
	const frame = useRef<HTMLDivElement>(null);
	const order = useMemo<readonly View[]>(
		() => [null, UNREAD, ...spaces.map(viewOf), ...shown.map(({ workspace }) => workspace)],
		[spaces, shown],
	);
	useMovement(frame, view, detoured, order);
	const [visited, setVisited] = useState<ReadonlySet<WorkspaceId>>(new Set());
	if (current !== null && current !== UNREAD && !visited.has(current)) setVisited(new Set(visited).add(current));
	const kept = shown.filter(({ workspace }, at) => at < KEPT_MAX || visited.has(workspace));
	const pins = new Map(shown.map((pin) => [pin.workspace, pin]));
	const views = order.filter((each) =>
		each === current || isSpace(each)
			? each === current || visited.has(each as WorkspaceId)
			: warm.has(each === null || each === UNREAD ? root : each),
	);
	return (
		<div className={`${styles.views} ${isCalm ? calm.look : tree.tree}`} data-wow-sidebar-rail="" ref={frame}>
			<SwitchCommands
				choose={choose}
				pins={[...spaces.map((space) => ({ workspace: viewOf(space), name: space.name })), ...shown]}
				view={current}
			/>
			<InsideOfTree value={inside}>
				{/* In the calm list the pins wait for the first rows. */}
				{[
					{ workspace: root, path: rootPath },
					...(isCalm && !warm.has(root) ? kept.filter(({ workspace }) => workspace === current) : kept),
				].map(({ workspace, path }) => {
					const view = { model, onReady, path, workspace };
					return isCalm ? (
						<ReadView inside={workspace !== root} key={workspace} levels={levels} {...view} />
					) : (
						<KeepView key={workspace} {...view} />
					);
				})}
				{spaces.length > 0 ? <ReadSpaces levels={levels} model={model} spaces={spaces} /> : null}
			</InsideOfTree>
			{/* Not before the first rows: they don't wait for it. */}
			{warm.has(root) && mutes !== undefined ? <FillInside inside={inside} mutes={mutes} root={root} /> : null}
			<RowHost value={row}>
				<LooksOfPlaces value={looks}>
					<InsideOfTree value={inside}>
						<ChangeSpaces value={changeSpaces}>
							<FiguresOfList value={figures}>
								<LevelsOfList value={isCalm ? levels : undefined}>
									{createPortal(
										<Safe instead={null}>
											<Row switcher={switcher} />
											<Questions levels={levels} model={model} switcher={switcher} />
											<DeleteSpace change={changeSpaces} spaces={spaces} />
										</Safe>,
										row,
									)}
									{views.map((each) => (
										<OneView
											BuiltIn={BuiltIn}
											key={each ?? "all"}
											levels={levels}
											model={isSpace(each) ? flat : looked}
											space={spaceOf(spaces, each)}
											pin={each === null ? undefined : pins.get(each)}
											seen={each === current}
											view={each}
											waits={view === undefined || listing === undefined}
										/>
									))}
								</LevelsOfList>
							</FiguresOfList>
						</ChangeSpaces>
					</InsideOfTree>
				</LooksOfPlaces>
			</RowHost>
		</div>
	);
}

type ViewProps = {
	readonly BuiltIn: Rail;
	readonly model: RailModel;
	readonly view: View;
	/** The one that is `view`. */
	readonly pin: ShownPin | undefined;
	readonly space: Space | undefined;
	readonly levels: Levels;
	readonly waits: boolean;
};

function OneView({ seen, ...view }: ViewProps & { readonly seen: boolean }) {
	const [sight] = useState(() => new Sight(seen));
	useLayoutEffect(() => sight.set(seen), [sight, seen]);
	const host = useHost();
	const { space } = view;
	/** Pi Roam's New would ask nothing: which folder it is in isn't said by a space. */
	const onNew = (event: MouseEvent) => {
		if (space === undefined || !(event.target instanceof Element)) return;
		if (event.target.closest("[data-coding-new]") === null) return;
		event.preventDefault();
		event.stopPropagation();
		slotOf(host, Asked).set({ kind: "new", space: space.id });
	};
	return (
		// The mark of Pi Roam's scroller: from a row, it looks for the next one to focus only up to here.
		<div
			className={`${seen ? "" : styles.away} ${space === undefined ? "" : calm.look}`}
			data-coding-rail-scroll=""
			data-wow-sidebar-seen={seen ? "" : undefined}
			data-wow-sidebar-view={view.view ?? "all"}
			onClickCapture={onNew}
		>
			<SightOfView value={sight}>
				<Drawn {...view} />
			</SightOfView>
		</div>
	);
}

const Drawn = memo(function Drawn({ BuiltIn, model, view, pin, space, levels, waits }: ViewProps) {
	const isCalm = useContext(LevelsOfList) !== undefined;
	const own = useMemo(
		() =>
			modelWithRow(
				whileSeen(
					pin !== undefined
						? modelAt(model, pin.workspace, pin.path, isCalm ? CalmTitle : undefined)
						: isSpace(view)
							? modelOfSpace(model)
							: view === UNREAD
								? modelOfUnread(model)
								: waits
									? modelWithoutTree(model)
									: isCalm
										? modelWithTitle(model)
										: model,
				),
			),
		[model, view, pin, waits, isCalm],
	);
	const drawn = (
		<PinOfView value={pin}>
			<FoldsOfTree value={own}>
				<BuiltIn model={own} />
			</FoldsOfTree>
		</PinOfView>
	);
	return space === undefined ? (
		drawn
	) : (
		<LevelsOfList value={levels}>
			<SpaceOfView value={space}>{drawn}</SpaceOfView>
		</LevelsOfList>
	);
});
