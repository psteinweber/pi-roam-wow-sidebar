// The rail: Pi Roam's own, once for the whole tree and once for each pin. All but the one shown are hidden, not removed,
// so a switch only changes which one is seen.

import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { slotOf, useHost } from "@earendil-works/pi-roam/v1/web";
import type { RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import { memo, useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { keepForMenus } from "./actions.ts";
import type { Rail } from "./built-in.ts";
import { SwitchCommands } from "./commands.tsx";
import { FillInside, Inside, InsideOfTree } from "./inside.tsx";
import { KeepView } from "./keep.tsx";
import { placesWithIcon } from "./looks.ts";
import { useMovement } from "./movement.ts";
import { UNREAD, type View } from "./pin-list.ts";
import { modelAt, modelWithoutTree, modelWithRow, PinOfView, whileSeen } from "./pin-model.tsx";
import type { ShownPin } from "./pins.ts";
import { RowHost } from "./row-place.tsx";
import { Safe } from "./safe.tsx";
import styles from "./sidebar.module.css";
import { Sight, SightOfView } from "./sight.ts";
import { Row } from "./switcher.tsx";
import tree from "./tree.module.css";
import { FoldsOfTree, LooksOfPlaces, modelWithLooks, useTouch } from "./tree-look.tsx";
import { modelOfUnread } from "./unread-view.tsx";
import { Picking, useFollowPage, useSwitcher } from "./view.ts";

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
	useFollowPage(switcher);
	const [inside] = useState(() => new Inside());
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
					}),
		[state, ids, canLook, changeMutes, inside, pin, unpin, host],
	);
	// Another model only when another place has an icon: it makes every row look again.
	const withIcon = placesWithIcon(looks).join();
	const touch = useTouch();
	const looked = useMemo(
		() => modelWithLooks(model, new Set(withIcon === "" ? [] : (withIcon.split(",") as WorkspaceId[])), touch),
		[model, withIcon, touch],
	);
	const [row] = useState(() => document.createElement("div"));
	// Drawn out of sight once their rows are there.
	const [warm, setWarm] = useState<ReadonlySet<WorkspaceId>>(new Set());
	const onReady = useCallback((workspace: WorkspaceId) => setWarm((before) => new Set(before).add(workspace)), []);
	const current: View = view ?? null;
	const frame = useRef<HTMLDivElement>(null);
	useMovement(frame, view, detoured, shown);
	const [visited, setVisited] = useState<ReadonlySet<WorkspaceId>>(new Set());
	if (current !== null && current !== UNREAD && !visited.has(current)) setVisited(new Set(visited).add(current));
	const kept = shown.filter(({ workspace }, at) => at < KEPT_MAX || visited.has(workspace));
	const pins = new Map(shown.map((pin) => [pin.workspace, pin]));
	const views = [null, UNREAD, ...pins.keys()].filter(
		(each) => each === current || warm.has(each === null || each === UNREAD ? root : each),
	);
	return (
		<div className={`${styles.views} ${tree.tree}`} data-wow-sidebar-rail="" ref={frame}>
			<SwitchCommands choose={choose} pins={shown} view={current} />
			<KeepView model={model} onReady={onReady} path={rootPath} workspace={root} />
			{kept.map(({ workspace, path }) => (
				<KeepView key={workspace} model={model} onReady={onReady} path={path} workspace={workspace} />
			))}
			{/* Not before the first rows: they don't wait for it. */}
			{warm.has(root) && mutes !== undefined ? <FillInside inside={inside} mutes={mutes} root={root} /> : null}
			<RowHost value={row}>
				<LooksOfPlaces value={looks}>
					<InsideOfTree value={inside}>
						{createPortal(
							<Safe instead={null}>
								<Row switcher={switcher} />
							</Safe>,
							row,
						)}
						{views.map((each) => (
							<OneView
								BuiltIn={BuiltIn}
								key={each ?? "all"}
								model={looked}
								pin={each === null ? undefined : pins.get(each)}
								seen={each === current}
								view={each}
								waits={view === undefined}
							/>
						))}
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
	readonly waits: boolean;
};

function OneView({ seen, ...view }: ViewProps & { readonly seen: boolean }) {
	const [sight] = useState(() => new Sight(seen));
	useLayoutEffect(() => sight.set(seen), [sight, seen]);
	return (
		// The mark of Pi Roam's scroller: from a row, it looks for the next one to focus only up to here.
		<div
			className={seen ? undefined : styles.away}
			data-coding-rail-scroll=""
			data-wow-sidebar-seen={seen ? "" : undefined}
			data-wow-sidebar-view={view.view ?? "all"}
		>
			<SightOfView value={sight}>
				<Drawn {...view} />
			</SightOfView>
		</div>
	);
}

const Drawn = memo(function Drawn({ BuiltIn, model, view, pin, waits }: ViewProps) {
	const own = useMemo(
		() =>
			modelWithRow(
				whileSeen(
					pin !== undefined
						? modelAt(model, pin.workspace, pin.path)
						: view === UNREAD
							? modelOfUnread(model)
							: waits
								? modelWithoutTree(model)
								: model,
				),
			),
		[model, view, pin, waits],
	);
	return (
		<PinOfView value={pin}>
			<FoldsOfTree value={own}>
				<BuiltIn model={own} />
			</FoldsOfTree>
		</PinOfView>
	);
});
