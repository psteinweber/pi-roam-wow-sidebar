// A website's icon on the page: shown from the small picture that is stored, and made into one here.
//
// What the site sent is only ever drawn, through an `<img>` into a canvas: there no script in an SVG runs and nothing is
// loaded. Only the canvas's own PNG goes on.

import { BACKGROUND_CONTEXT } from "@earendil-works/pi-roam/v1";
import { useHeld, useMessages } from "@earendil-works/pi-roam/v1/web";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { SIDE_MAX, siteOf, sourceOf } from "./favicon.ts";
import { PublicIcon } from "./material-symbols.tsx";
import { messages } from "./messages.ts";
import { Favicon, Favicons } from "./own.ts";
import styles from "./sidebar.module.css";

const PICTURE = ["base64"] as const;

/** `instead` for a picture that is gone or isn't what may be shown. */
export function SiteIcon({ picture, instead }: { readonly picture: string; readonly instead: ReactNode }) {
	const hold = useHeld(Favicon, { key: picture }, PICTURE);
	if (hold.kind === "loading") return null;
	const source = hold.kind === "ready" ? sourceOf(hold.held.data.base64) : undefined;
	return source === undefined ? instead : <img alt="" className={styles.site} draggable={false} src={source} />;
}

async function smallPicture(type: string, bytes: Uint8Array): Promise<string> {
	const reader = new FileReader();
	await new Promise((done, failed) => {
		reader.onload = done;
		reader.onerror = failed;
		reader.readAsDataURL(new Blob([new Uint8Array(bytes)], { type }));
	});
	const image = new Image();
	image.src = String(reader.result);
	await image.decode();
	const [width, height] = [image.naturalWidth || SIDE_MAX, image.naturalHeight || SIDE_MAX];
	const longer = Math.max(width, height);
	// A small one stays as it is: made bigger it would only be blurred. At 64 any picture is small enough.
	for (const most of [SIDE_MAX, 64]) {
		const side = type === "image/svg+xml" ? most : Math.min(most, longer);
		const canvas = document.createElement("canvas");
		canvas.width = canvas.height = side;
		const pen = canvas.getContext("2d");
		if (pen === null) break;
		pen.imageSmoothingQuality = "high";
		const [w, h] = [(width / longer) * side, (height / longer) * side];
		pen.drawImage(image, (side - w) / 2, (side - h) / 2, w, h);
		const base64 = canvas.toDataURL("image/png").split(",")[1] ?? "";
		if (sourceOf(base64) !== undefined) return base64;
	}
	throw new Error("wow-sidebar: the picture can't be drawn");
}

/** What the picker offers for an address in its search. `use` is `undefined` without one. */
export function useSite(query: string, onFound: (icon: string) => void) {
	const { t } = useMessages(messages);
	const hold = useHeld(Favicons, {}, []);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const site = held === undefined ? undefined : siteOf(query);
	const [state, setState] = useState<{ readonly query: string; readonly is: "looking" | "missing" }>();
	const now = useRef<string>(undefined);
	useEffect(() => {
		now.current = query;
		return () => {
			now.current = undefined;
		};
	}, [query]);
	const is = state?.query === query ? state.is : undefined;
	const use = useCallback(async () => {
		if (held === undefined || is === "looking") return;
		setState({ query, is: "looking" });
		try {
			const { type, bytes } = await held.plain.find({ address: query }, BACKGROUND_CONTEXT);
			const base64 = await smallPicture(type, bytes);
			if (now.current !== query) return;
			const { icon } = await held.plain.save({ base64 }, BACKGROUND_CONTEXT);
			if (now.current === query) onFound(icon);
		} catch {
			setState((before) => (before?.query === query ? { query, is: "missing" } : before));
		}
	}, [held, is, query, onFound]);
	if (site === undefined) return undefined;
	const line = (
		<>
			<button className={styles.siteLine} onClick={use} type="button">
				<PublicIcon />
				<span className={styles.siteText}>{t(is === "looking" ? "siteLooking" : "siteUse", site.host)}</span>
			</button>
			{is === "missing" ? <output className={styles.siteMissing}>{t("siteMissing")}</output> : null}
		</>
	);
	return { use, line };
}
