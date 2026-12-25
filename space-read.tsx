// Keeps what the spaces show loaded: the places their sessions are in, and where the things are that the person put
// there by hand. Each once, however many spaces want it.

import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import type { RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import { memo, useMemo } from "react";
import { useInside } from "./inside.tsx";
import { type Levels, ReadAlone, ReadThings } from "./levels.tsx";
import { isIn, type Space } from "./spaces.ts";

type Props = { readonly spaces: readonly Space[]; readonly levels: Levels; readonly model: RailModel };

export const ReadSpaces = memo(function ReadSpaces({ spaces, levels, model }: Props) {
	const rows = useInside((known) => known.rows);
	const found = useMemo(() => {
		const places = new Map<WorkspaceId, readonly WorkspaceId[]>();
		const things = new Map<WorkspaceId, { readonly path: readonly WorkspaceId[]; readonly session: boolean }>();
		const byHand = new Set(
			spaces
				.flatMap(({ items }) => items.filter((item) => item.own === true && item.thing !== undefined))
				.map(({ workspace }) => workspace),
		);
		for (const { workspace, kind, path } of rows ?? []) {
			const ids = path.map((each) => each.workspace);
			const session = kind === SessionWorkspace.name;
			if (byHand.has(workspace)) things.set(workspace, { path: ids, session });
			if (session) {
				const parent = ids.at(-2);
				if (parent !== undefined && !places.has(parent) && spaces.some((space) => isIn(space, { workspace }, ids)))
					places.set(parent, ids.slice(0, -1));
			} else if (spaces.some(({ folders }) => folders.some((folder) => ids.includes(folder))))
				places.set(workspace, ids);
		}
		return { places: [...places], things: [...things] };
	}, [rows, spaces]);
	const read = { levels, model };
	return (
		<>
			{found.places.map(([workspace, path]) => (
				<ReadAlone key={workspace} {...read} path={sameOf(path)} workspace={workspace} />
			))}
			{found.things.map(([workspace, { path, session }]) => (
				<ReadThings key={workspace} {...read} path={sameOf(path)} session={session} workspace={workspace} />
			))}
		</>
	);
});

/** The same object for the same ids: a level is read again for another one. */
const known = new Map<string, readonly WorkspaceId[]>();
function sameOf(path: readonly WorkspaceId[]): readonly WorkspaceId[] {
	const key = path.join();
	const before = known.get(key) ?? path;
	known.set(key, before);
	return before;
}
