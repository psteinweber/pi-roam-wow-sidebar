// Each person's favicons on the server: finding one, keeping its small picture, and handing it to its person.

import { createHash } from "node:crypto";
import {
	allow,
	and,
	constant,
	deny,
	EpochMs,
	epochNow,
	epochPlus,
	eq,
	type FacetHost,
	invalid,
	method,
	obj,
	PersonId,
	type PiRoamPrincipal,
	queries,
	query,
	str,
} from "@earendil-works/pi-roam/v1";
import { MyPreferences } from "@earendil-works/pi-roam/v1/preferences";
import { faviconIcon, siteOf, sourceOf } from "./favicon.ts";
import { findFavicon } from "./favicon-find.ts";
import { NET } from "./favicon-net.ts";
import { Favicon, Favicons, LOOKS_MAX, Looks, SPACES_MAX, Spaces } from "./own.ts";
import { wowSidebarPlugin } from "./plugin.ts";

/** One for every place and space that can have an icon. */
export const FAVICONS_MAX = LOOKS_MAX + SPACES_MAX;
/** A picture is kept before its look is: an unused one stays that long. */
const UNUSED_MS = 10 * 60_000;

const Pictures = wowSidebarPlugin.table("favicons", {
	version: 1,
	columns: { person: PersonId, key: str(), base64: str(), at: EpochMs },
	key: ["person", "key"],
});

/** Server code of this plugin only: it checks no caller. */
const FaviconStore = wowSidebarPlugin.local("favicon-store", {
	version: 1,
	params: {},
	members: {
		pictures: queries(obj({ base64: str() }), { one: obj({ person: PersonId, key: str() }) }),
		/** Keeps a picture and forgets those that `used`, the person's looks as text, doesn't name. */
		keep: method(obj({ person: PersonId, base64: str(), used: str() }), obj({ icon: str() })),
	},
});

export function serveFavicons(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(FaviconStore, (_params, self) => {
		const pictures = self.table(Pictures);
		return {
			pictures: self.queries(
				pictures,
				{ map: ({ base64 }) => ({ base64 }), reads: ["base64"] },
				{
					// The key.
					one: ({ person, key }: { person: PersonId; key: string }) =>
						query(Pictures).where((row) => and(eq(row.person, person), eq(row.key, key))),
				},
			),
			keep: async ({ person, base64, used }, ctx) => {
				if (sourceOf(base64) === undefined) throw invalid("args", "wow-sidebar: not a small PNG");
				const key = createHash("sha256").update(base64).digest("hex").slice(0, 32);
				await self.tx(async (tx) => {
					const before = epochPlus(epochNow(), -UNUSED_MS);
					let count = 0;
					for await (const row of tx.rows(
						pictures,
						query(Pictures).where((each) => eq(each.person, person)),
					)) {
						if (row.key === key) continue;
						if (row.at < before && !used.includes(faviconIcon(row.key)))
							tx.delete(pictures, { person, key: row.key });
						else count++;
					}
					if (count >= FAVICONS_MAX) throw invalid("args", "wow-sidebar: too many favicons");
					tx.put(pictures, { person, key, base64, at: epochNow() });
				}, ctx);
				return { icon: faviconIcon(key) };
			},
		};
	});
	const admit = (_params: unknown, principal: PiRoamPrincipal) =>
		constant(
			principal.kind === "person"
				? allow({ person: principal.person })
				: deny("wow-sidebar: only a person has icons"),
		);
	host.serve(
		Favicons,
		(_params, _principal, { person }, self) => {
			const store = self.get(FaviconStore, {});
			// Held as the person.
			const [looks, spaces] = [Looks, Spaces].map(({ name }) => self.get(MyPreferences, { key: name }));
			return {
				find: async ({ address }) => {
					const site = siteOf(address);
					const found = site && (await findFavicon(site, NET));
					if (found === undefined) throw invalid("args", "wow-sidebar: no favicon found");
					return { type: found.type, bytes: new Uint8Array(found.bytes) };
				},
				save: ({ base64 }, ctx) =>
					store.keep({ person, base64, used: JSON.stringify([looks?.current.value, spaces?.current.value]) }, ctx),
			};
		},
		{ admit },
	);
	host.serve(
		Favicon,
		({ key }, _principal, { person }, self) => {
			const row = self.liveQuery(self.get(FaviconStore, {}).pictures.one, { person, key }, { first: 1 });
			return { base64: self.derive([row], ([{ rows }]) => rows[0]?.base64 ?? "") };
		},
		{ admit },
	);
}
