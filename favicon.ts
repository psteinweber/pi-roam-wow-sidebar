// A website's icon: which text is an address, how a look names the picture, and what may be stored and shown. Pure, for
// the server and the page.

/** The website a text means, or `undefined`. Only the web's own two ports, and no name or password in it. */
export function siteOf(text: string): URL | undefined {
	const typed = text.trim();
	const whole = /^https?:\/\//i.test(typed);
	if (/\s/.test(typed) || (!whole && !/^[^/:?#@]+\.\p{L}[\p{L}\d-]+(?:[/?#]|$)/u.test(typed))) return undefined;
	const url = URL.parse(whole ? typed : `https://${typed}`);
	return url !== null && isWeb(url) ? url : undefined;
}

export const isWeb = ({ protocol, port, username, password, hostname }: URL): boolean =>
	(protocol === "https:" || protocol === "http:") && port + username + password === "" && hostname !== "";

/**
 * A favicon as a look holds it, by the picture's hash. It has the form of a library icon without its outline: versions
 * that don't know favicons show the letter.
 */
export const faviconIcon = (key: string): string => `:site-${key}`;
export const FAVICON_KEY = /^[0-9a-f]{32}$/;
export const faviconKey = (icon: string | undefined): string | undefined =>
	/^:site-([0-9a-f]{32})$/.exec(icon ?? "")?.[1];

/** The longer side of a stored picture, in pixels, and its most bytes. */
export const SIDE_MAX = 96;
export const BYTES_MAX = 20_000;
export const BASE64_MAX = Math.ceil(BYTES_MAX / 3) * 4;

const BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
const PNG_START = "\x89PNG\r\n\x1a\n\0\0\0\rIHDR";
const PNG_END = "\0\0\0\0IEND\xaeB`\x82";

/** The source for an `<img>`, if `base64` is a small PNG. The one check, before it is stored and before it is shown. */
export function sourceOf(base64: string): string | undefined {
	if (base64.length > BASE64_MAX || !BASE64.test(base64)) return undefined;
	const bytes = atob(base64);
	if (!bytes.startsWith(PNG_START) || !bytes.endsWith(PNG_END)) return undefined;
	const side = (at: number) => [0, 1, 2, 3].reduce((sum, i) => sum * 256 + bytes.charCodeAt(at + i), 0);
	const fits = [side(16), side(20)].every((each) => each >= 1 && each <= SIDE_MAX);
	return fits ? `data:image/png;base64,${base64}` : undefined;
}
