// Websites' icons: which addresses are asked, what is taken from them, and what may be stored.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { beforeEach, it } from "node:test";
import { checkValue } from "@earendil-works/pi-roam/v1";
import { faviconIcon, faviconKey, SIDE_MAX, siteOf, sourceOf } from "../favicon.ts";
import { findFavicon, iconLink, typeOf } from "../favicon-find.ts";
import { isPublic, NET as REAL } from "../favicon-net.ts";
import { faceOf } from "../icons.ts";
import { iconInPin } from "../looks.ts";
import { Looks } from "../own.ts";
import { EVIL_SVG, NET, opened, PNG } from "./sites.ts";

beforeEach(() => {
	opened.length = 0;
});
const find = (address: string) => findFavicon(siteOf(address) as URL, NET);

it("knows an address from a search", () => {
	assert.equal(siteOf(" example.com ")?.href, "https://example.com/");
	assert.equal(siteOf("http://example.com/page?a=1")?.href, "http://example.com/page?a=1");
	for (const text of [
		..."shop,money bag,1.5,🐝,a@example.com,example.com:8080,http://example.com:81".split(","),
		..."ftp://example.com,file:///etc/passwd,javascript:alert(1),https://paul:word@example.com,data:text/html".split(
			",",
		),
	])
		assert.equal(siteOf(text), undefined, text);
});

it("tells public addresses from all others", () => {
	for (const address of ["8.8.8.8", "93.184.216.34", "2606:4700::1111"]) assert.ok(isPublic(address), address);
	for (const address of (
		"0.0.0.0 10.1.2.3 100.64.0.1 127.0.0.1 169.254.169.254 172.16.0.1 192.168.1.1 198.18.0.1 224.0.0.1 240.0.0.1 " +
		"255.255.255.255 :: ::1 ::ffff:8.8.8.8 ::ffff:7f00:1 64:ff9b::a00:1 fe80::1 fe80::1%eth0 fc00::1 fd12::1 ff02::1 " +
		"2001:db8::1 2002:a00:1:: nonsense"
	).split(" "))
		assert.ok(!isPublic(address), address);
});

it("takes the page's icon, else the one for phones, else /favicon.ico, or the picture itself", async () => {
	assert.equal((await find("bakery.example"))?.type, "image/svg+xml");
	assert.deepEqual(opened, ["https://bakery.example/", "https://bakery.example/evil.svg?a=1&b=2"]);
	for (const address of ["garden.example", "touch.example", "moved.example", "garden.example/favicon.ico"])
		assert.deepEqual(await find(address), { type: "image/png", bytes: PNG }, address);
});

it("never connects to a private address, not by name and not by a redirect", async () => {
	for (const address of ["http://inside.example", "http://mixed.example", "http://169.254.169.254/latest/"])
		assert.equal(await find(address), undefined, address);
	assert.deepEqual(opened, []);
	for (const address of ["inward.example", "metadata.example", "port.example"])
		assert.equal(await find(address), undefined, address);
	assert.deepEqual(
		opened.filter((url) => !/^https:\/\/(?:inward|metadata|port)\.example\/(?:favicon\.ico)?$/.test(url)),
		[],
	);
	opened.length = 0;
	assert.equal(await find("loop.example"), undefined);
	assert.equal(opened.filter((url) => url === "https://loop.example/").length, 5);
	assert.equal(await find("endless.example"), undefined);
});

it("connects to the address that was checked, whatever the name means", async () => {
	const server = createServer((request, answer) => answer.end(request.headers.host));
	await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
	try {
		const { port } = server.address() as AddressInfo;
		const url = new URL(`http://no-such-name.invalid:${port}/`);
		const answer = await REAL.open(url, [{ address: "127.0.0.1", family: 4 }], AbortSignal.timeout(5000));
		let text = "";
		for await (const part of answer) text += Buffer.from(part).toString();
		assert.equal(text, url.host);
	} finally {
		server.close();
	}
});

it("tells a picture by its bytes, not by what the site says", async () => {
	assert.equal(await find("liar.example"), undefined);
	assert.equal(typeOf(Buffer.from(`<?xml version="1.0"?><!-- a --><!DOCTYPE svg>\n${EVIL_SVG}`)), "image/svg+xml");
	for (const text of ["<html><svg></svg>", `<!DOCTYPE svg [<!ENTITY a "b">]><svg/>`, "GIF87", ""])
		assert.equal(typeOf(Buffer.from(text)), undefined, text);
	// One that says it is huge isn't handed to a browser.
	const huge = Buffer.from(PNG);
	huge.writeUInt32BE(50_000, 16);
	const net = {
		...NET,
		open: async () => ({
			statusCode: 200,
			headers: {},
			[Symbol.asyncIterator]: async function* () {
				yield huge;
			},
		}),
	};
	assert.equal(await findFavicon(new URL("https://huge.example"), net), undefined);
});

it("isn't kept busy by a page made for it", () => {
	const started = performance.now();
	const at = new URL("https://example.com");
	for (const part of ["<link ", "<!--", "<link rel=", "<link href='"])
		assert.equal(iconLink(part.repeat((512 * 1024) / part.length), at), undefined);
	assert.ok(performance.now() - started < 3000);
	assert.equal(iconLink(`<link rel="icon" href="javascript:alert(1)"><link rel="icon" href="data:,">`, at), undefined);
});

it("stores and shows nothing but a small PNG", () => {
	const png = PNG.toString("base64");
	assert.equal(sourceOf(png), `data:image/png;base64,${png}`);
	const big = Buffer.from(PNG);
	big.writeUInt32BE(SIDE_MAX + 1, 16);
	const svg = Buffer.from(EVIL_SVG).toString("base64");
	for (const wrong of [
		"",
		svg,
		`data:image/svg+xml;base64,${svg}`,
		`data:image/png;base64,${png}`,
		Buffer.from("<html></html>").toString("base64"),
		"https://example.com/icon.png",
		`${png}"onerror="alert(1)`,
		`${png}\n`,
		big.toString("base64"),
		Buffer.concat([PNG, Buffer.from("<script>")]).toString("base64"),
		Buffer.concat([PNG, Buffer.alloc(20_000), PNG]).toString("base64"),
	])
		assert.equal(sourceOf(wrong), undefined, wrong.slice(0, 60));
});

it("is held by a look as an icon that older versions take for an unknown one", () => {
	const icon = faviconIcon("0123456789abcdef".repeat(2));
	assert.equal(faviconKey(icon), "0123456789abcdef".repeat(2));
	assert.deepEqual(faceOf(icon), { kind: "site", picture: faviconKey(icon) });
	assert.equal(checkValue(Looks.schema, [{ workspace: "a", icon }] as never), undefined);
	assert.equal(iconInPin({ icon }), undefined);
	// As the version before did: a name without an outline is the letter.
	assert.match(icon, /^:[a-z0-9-]+$/);
});
