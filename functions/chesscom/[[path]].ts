/**
 * Same-origin proxy for the chess.com PubAPI, as a Cloudflare Pages Function.
 *
 * The browser cannot call chess.com directly: any browser user agent gets a 403
 * with no CORS headers. This function identifies itself and forwards the call,
 * so the frontend keeps talking to `/chesscom/...` with no CORS at all.
 */

const UPSTREAM = "https://api.chess.com";
const PREFIX = "/chesscom";
const USER_AGENT = "blunderful/0.1 (+https://github.com/Mxo01/blunderful)";
const CACHE_SECONDS = 300;

interface FunctionContext {
	request: Request;
}

export async function onRequest({ request }: FunctionContext): Promise<Response> {
	const url = new URL(request.url);

	if (!url.pathname.startsWith("/chesscom/")) {
		return new Response("Not found", { status: 404 });
	}

	const rest = url.pathname.slice(PREFIX.length);

	const upstream = await fetch(`${UPSTREAM}/pub${rest}${url.search}`, {
		headers: { "User-Agent": USER_AGENT, Accept: "application/json" }
	});

	const headers = new Headers(upstream.headers);
	headers.set("Cache-Control", `public, max-age=${CACHE_SECONDS}`);

	return new Response(upstream.body, { status: upstream.status, headers });
}
