const SONG_HOSTS = [/(^|\.)ngfiles\.com$/, /(^|\.)newgrounds\.com$/, /^geometrydashfiles\.b-cdn\.net$/, /^geometrydashcontent\.b-cdn\.net$/];
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function GET(request) {
  let u;
  try {
    u = new URL(new URL(request.url).searchParams.get("url") || "");
  } catch (e) {
    return new Response("bad url", { status: 400, headers: CORS });
  }
  if (u.protocol !== "https:" || !SONG_HOSTS.some((h) => h.test(u.hostname))) {
    return new Response("not allowed", { status: 403, headers: CORS });
  }
  const r = await fetch(u);
  if (!r.ok) return new Response("song not found", { status: r.status, headers: CORS });
  return new Response(r.body, {
    status: 200,
    headers: {
      ...CORS,
      "Content-Type": r.headers.get("Content-Type") || "audio/mpeg",
      "Cache-Control": "public, max-age=2592000",
      "CDN-Cache-Control": "public, max-age=2592000",
    },
  });
}
