const GD = "https://www.boomlings.com/database/";
const GD_SECRET = "Wmfd2893gb7";
const PAGES = new Set(["getGJLevels21.php", "downloadGJLevel22.php", "getGJSongInfo.php", "getGJDailyLevel.php"]);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function POST(request) {
  const page = new URL(request.url).searchParams.get("page") || "";
  if (!PAGES.has(page)) return new Response("not allowed", { status: 403, headers: CORS });
  const params = new URLSearchParams(await request.text());
  params.set("secret", GD_SECRET);
  const body = params.toString().slice(0, 2000);
  let response;
  try {
    response = await fetch(GD + page, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "" },
      body,
    });
  } catch (error) {
    return new Response("GD server unreachable", { status: 502, headers: CORS });
  }
  const text = await response.text();
  if (/^\s*</.test(text)) return new Response("blocked by the GD server", { status: 502, headers: CORS });
  return new Response(text, { status: response.status, headers: { ...CORS, "Content-Type": "text/plain" } });
}

export function GET() {
  return new Response("not allowed", { status: 405, headers: CORS });
}
