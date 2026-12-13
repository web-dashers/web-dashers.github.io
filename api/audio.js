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
  let url;
  try {
    url = new URL(new URL(request.url).searchParams.get("url") || "");
  } catch (error) {
    return new Response("bad url", { status: 400, headers: CORS });
  }
  if (url.protocol !== "https:" || !SONG_HOSTS.some((host) => host.test(url.hostname))) {
    return new Response("not allowed", { status: 403, headers: CORS });
  }
  const response = await fetch(url);
  if (!response.ok) return new Response("song not found", { status: response.status, headers: CORS });
  return new Response(response.body, {
    status: 200,
    headers: {
      ...CORS,
      "Content-Type": response.headers.get("Content-Type") || "audio/mpeg",
      "Cache-Control": "public, max-age=2592000",
      "CDN-Cache-Control": "public, max-age=2592000",
    },
  });
}
