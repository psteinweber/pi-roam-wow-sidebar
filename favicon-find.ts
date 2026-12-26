// Finds a website's icon: the page's own link, else /favicon.ico, or the address is the picture itself. Server only.
// The page is only searched for its link tags. A picture's type is told by its bytes, never by what the site says.

import { isWeb } from "./favicon.ts";
import { type Loaded, load, type Net } from "./favicon-net.ts";

export const TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp", "image/x-icon", "image/svg+xml"] as const;
export type Picture = { readonly type: (typeof TYPES)[number]; readonly bytes: Buffer };

const TIME_MS = 8_000;
/** The longest side a browser is asked to decode. */
const PIXELS_MAX = 4096;

/** `undefined` for whatever reason: a reason could tell what is inside the server's network. */
export async function findFavicon(site: URL, net: Net): Promise<Picture | undefined> {
	const signal = AbortSignal.timeout(TIME_MS);
	const late = new Promise<undefined>((done) =>
		signal.addEventListener("abort", () => done(undefined), { once: true }),
	);
	return Promise.race([late, find(site, (url) => load(url, net, signal).catch(() => undefined))]);
}

async function find(site: URL, get: (url: URL) => Promise<Loaded | undefined>): Promise<Picture | undefined> {
	const page = await get(site);
	const itself = pictureIn(page);
	if (itself !== undefined) return itself;
	const linked = page && iconLink(page.bytes.toString("utf8"), page.url);
	return (linked && pictureIn(await get(linked))) ?? pictureIn(await get(new URL("/favicon.ico", page?.url ?? site)));
}

/** Without patterns that run over the whole text: a page made for it could keep them busy for minutes. */
export function iconLink(html: string, page: URL): URL | undefined {
	const shown = html.split("<!--").map((part, at) => (at === 0 ? part : part.slice(part.indexOf("-->") + 3)));
	const links = shown
		.join("")
		.split(/<link\s/i)
		.slice(1)
		.map((rest) => {
			const tag = rest.slice(0, 2000).split(">")[0] ?? "";
			const value = (name: string) => {
				const found = new RegExp(`(?:^|[\\s"'])${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, "i").exec(
					tag,
				);
				return found?.[1] ?? found?.[2] ?? found?.[3] ?? "";
			};
			const url = value("href") === "" ? null : URL.parse(value("href").replaceAll("&amp;", "&"), page);
			return { rels: value("rel").toLowerCase().split(/\s+/), url: url !== null && isWeb(url) ? url : undefined };
		});
	const first = (rel: string) => links.find(({ rels, url }) => url !== undefined && rels.includes(rel))?.url;
	return first("icon") ?? first("apple-touch-icon");
}

function pictureIn(loaded: Loaded | undefined): Picture | undefined {
	if (loaded === undefined || !loaded.whole) return undefined;
	const { bytes } = loaded;
	const type = typeOf(bytes);
	if (type === undefined) return undefined;
	try {
		return sizesOf(type, bytes).every((side) => side <= PIXELS_MAX) ? { type, bytes } : undefined;
	} catch {
		// Its header ends too soon.
		return undefined;
	}
}

export function typeOf(bytes: Buffer): Picture["type"] | undefined {
	const start = bytes.toString("latin1", 0, 12);
	if (start.startsWith("\x89PNG\r\n\x1a\n")) return "image/png";
	if (start.startsWith("\xff\xd8\xff")) return "image/jpeg";
	if (/^GIF8[79]a/.test(start)) return "image/gif";
	if (/^RIFF.{4}WEBP/s.test(start)) return "image/webp";
	if (start.startsWith("\0\0\x01\0")) return "image/x-icon";
	return isSvg(bytes.toString("utf8", 0, 4096)) ? "image/svg+xml" : undefined;
}

/** Whether `<svg` is the first element. One that declares entities isn't taken. */
function isSvg(text: string): boolean {
	let rest = text.replace(/^\ufeff/, "").trimStart();
	for (;;) {
		if (/^<svg[\s>]/.test(rest)) return true;
		const end = rest.startsWith("<!--")
			? "-->"
			: rest.startsWith("<?")
				? "?>"
				: /^<!doctype svg/i.test(rest)
					? ">"
					: "";
		const at = end === "" ? -1 : rest.indexOf(end);
		if (at === -1) return false;
		rest = rest.slice(at + end.length).trimStart();
	}
}

/** The sides that the header tells. Reading past the end throws. */
function sizesOf(type: Picture["type"], bytes: Buffer): readonly number[] {
	if (type === "image/png") return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
	if (type === "image/gif") return [bytes.readUInt16LE(6), bytes.readUInt16LE(8)];
	if (type === "image/webp") {
		const kind = bytes.toString("latin1", 12, 16);
		if (kind === "VP8X") return [bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1];
		if (kind === "VP8 ") return [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff];
		const bits = bytes.readUInt32LE(21);
		return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1];
	}
	if (type === "image/jpeg") {
		// From one segment to the next, until the frame that has the size.
		for (let at = 2; ; at += 2 + bytes.readUInt16BE(at + 2)) {
			const marker = bytes.readUInt16BE(at);
			if (marker >= 0xffc0 && marker <= 0xffcf && ![0xffc4, 0xffc8, 0xffcc].includes(marker))
				return [bytes.readUInt16BE(at + 5), bytes.readUInt16BE(at + 7)];
		}
	}
	// An icon is at most 256 wide, unless a PNG in it says otherwise.
	if (type === "image/x-icon")
		return Array.from({ length: Math.min(bytes.readUInt16LE(4), 64) }, (_, i) => {
			const inner = bytes.subarray(bytes.readUInt32LE(6 + 16 * i + 12));
			return typeOf(inner) === "image/png" ? sizesOf("image/png", inner) : [];
		}).flat();
	return [];
}
