// Fetches from an address a person typed, without letting it reach into the server's own network. Server only.

import { lookup } from "node:dns/promises";
import { request as http, type IncomingMessage } from "node:http";
import { request as https } from "node:https";
import { BlockList, isIPv4 } from "node:net";
import { networkInterfaces } from "node:os";
import { isWeb } from "./favicon.ts";

export const READ_MAX = 512 * 1024;
const REDIRECTS_MAX = 4;

export type Resolved = { readonly address: string; readonly family: number };
type Answer = Pick<IncomingMessage, "statusCode" | "headers"> & AsyncIterable<Uint8Array>;
/** The way out; tests have one of their own. */
export type Net = {
	readonly resolve: (host: string) => Promise<readonly Resolved[]>;
	/** Connects to one of `to`, whatever the name in `url` means by now. */
	readonly open: (url: URL, to: readonly Resolved[], signal: AbortSignal) => Promise<Answer>;
};

const REFUSED = new BlockList();
for (const range of [
	"0.0.0.0/8 10.0.0.0/8 100.64.0.0/10 127.0.0.0/8 169.254.0.0/16 172.16.0.0/12 192.0.0.0/24 192.0.2.0/24",
	"192.88.99.0/24 192.168.0.0/16 198.18.0.0/15 198.51.100.0/24 203.0.113.0/24 224.0.0.0/3",
].flatMap((line) => line.split(" "))) {
	const [net = "", bits] = range.split("/");
	REFUSED.addSubnet(net, Number(bits), "ipv4");
}
// Teredo and other special ones, examples, and 6to4, which holds an IPv4 address.
for (const [net, bits] of [
	["2001::", 23],
	["2001:db8::", 32],
	["2002::", 16],
	["3fff::", 20],
] as const)
	REFUSED.addSubnet(net, bits, "ipv6");
/** All public IPv6 addresses are in here; loopback, private, link-local, multicast and mapped IPv4 ones are not. */
const PUBLIC_V6 = new BlockList();
PUBLIC_V6.addSubnet("2000::", 3, "ipv6");

export function isPublic(address: string): boolean {
	if (isIPv4(address)) return !REFUSED.check(address, "ipv4");
	return PUBLIC_V6.check(address, "ipv6") && !REFUSED.check(address, "ipv6");
}

const isOwn = (address: string) =>
	Object.values(networkInterfaces()).some((each) => each?.some((own) => own.address === address));

export const NET: Net = {
	resolve: (host) => lookup(host, { all: true }),
	open: (url, to, signal) =>
		new Promise((done, failed) => {
			const [first] = to;
			if (first === undefined) return failed(new Error("no address"));
			const request = (url.protocol === "https:" ? https : http)(url, {
				agent: false,
				headers: {
					accept: "text/html,image/*",
					"accept-encoding": "identity",
					"user-agent": "Mozilla/5.0 (compatible; WowSidebar)",
				},
				// Node connects to what this answers: the name isn't looked up again.
				lookup: (_host, { all }, answer) =>
					all === true ? answer(null, [...to]) : answer(null, first.address, first.family),
				signal,
			});
			request.on("response", done).on("error", failed).end();
		}),
};

export type Loaded = {
	readonly url: URL;
	readonly bytes: Buffer /** Not cut at the limit. */;
	readonly whole: boolean;
};

/** What is at `from`, at most the first `READ_MAX` bytes. Every redirect is checked as the first address is. */
export async function load(from: URL, net: Net, signal: AbortSignal): Promise<Loaded> {
	let url = from;
	for (let redirects = 0; redirects <= REDIRECTS_MAX; redirects++) {
		if (!isWeb(url)) throw new Error("not a web address");
		const to = await net.resolve(url.hostname.replace(/^\[|\]$/g, ""));
		if (to.length === 0 || !to.every(({ address }) => isPublic(address) && !isOwn(address)))
			throw new Error("not a public address");
		signal.throwIfAborted();
		const answer = await net.open(url, to, signal);
		const { statusCode = 0, headers } = answer;
		const parts: Uint8Array[] = [];
		let size = 0;
		// Leaving the loop closes the connection.
		for await (const part of answer) {
			if (statusCode !== 200) break;
			parts.push(part);
			size += part.length;
			if (size > READ_MAX) break;
		}
		if (statusCode === 200)
			return { url, bytes: Buffer.concat(parts).subarray(0, READ_MAX), whole: size <= READ_MAX };
		if (statusCode < 300 || statusCode > 399 || headers.location === undefined)
			throw new Error(`status ${statusCode}`);
		url = new URL(headers.location, url);
	}
	throw new Error("too many redirects");
}
