// Invented websites, in place of DNS and HTTP.
import type { Net, Resolved } from "../favicon-net.ts";

export const PNG = Buffer.from(
	"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
	"base64",
);
/** It would run a script, call a handler and load a picture, wherever it is more than a drawing. */
export const EVIL_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" onload="window.top.hacked = 1"><script>window.top.hacked = 1; document.title = "hacked"</script><image href="https://tracker.example/x.png" width="32" height="32"/><rect width="32" height="32" fill="#c00"/></svg>`;

type Page = { readonly status?: number; readonly headers?: Record<string, string>; readonly body?: string | Buffer };
const page = (head: string): Page => ({ headers: { "content-type": "text/html" }, body: `<html><head>${head}</head>` });
const to = (location: string): Page => ({ status: 302, headers: { location } });

export const SITES: Readonly<Record<string, Page>> = {
	"https://bakery.example/": page(
		`<!-- <link rel="icon" href="/old.png"> --><link rel="apple-touch-icon" href="/touch.png"><link href='/evil.svg?a=1&amp;b=2' rel='shortcut icon'>`,
	),
	"https://bakery.example/evil.svg?a=1&b=2": { headers: { "content-type": "text/html" }, body: EVIL_SVG },
	"https://garden.example/": page(`<link rel="icon" href="/gone.png">`),
	"https://garden.example/favicon.ico": { body: PNG },
	"https://touch.example/": page(`<link rel=apple-touch-icon href=//garden.example/favicon.ico>`),
	"https://moved.example/": to("https://garden.example/"),
	"https://liar.example/": page(`<link rel="icon" href="/icon.png">`),
	"https://liar.example/icon.png": {
		headers: { "content-type": "image/png" },
		body: "<html><script>1</script></html>",
	},
	"https://inward.example/": to("http://inside.example/"),
	"https://metadata.example/": to("http://169.254.169.254/latest/"),
	"https://port.example/": to("https://garden.example:8443/"),
	"https://loop.example/": to("https://loop.example/"),
	"https://endless.example/": { body: Buffer.alloc(600 * 1024, PNG) },
	"http://inside.example/": { body: PNG },
	"http://mixed.example/": { body: PNG },
	"http://169.254.169.254/latest/": { body: PNG },
};

export const ADDRESSES: Readonly<Record<string, readonly string[]>> = {
	"inside.example": ["10.0.0.5"],
	"mixed.example": ["93.184.216.34", "127.0.0.1"],
	"169.254.169.254": ["169.254.169.254"],
};

/** What was connected to. */
export const opened: string[] = [];

export const NET: Net = {
	resolve: async (host) => (ADDRESSES[host] ?? ["93.184.216.34"]).map((address): Resolved => ({ address, family: 4 })),
	open: async (url) => {
		opened.push(url.href);
		const { status, headers = {}, body = "" } = SITES[url.href] ?? { status: 404 };
		return {
			statusCode: status ?? 200,
			headers,
			async *[Symbol.asyncIterator]() {
				yield Buffer.from(body);
			},
		};
	},
};
