# GD proxy on Vercel

GD's servers block requests that come from Cloudflare Workers, so the workers in `GD_PROXY_HOSTS` get a block page instead of levels. Requests from Vercel's servers are not blocked.

This is a drop-in proxy that uses the same URLs as the workers:

- `POST /getGJLevels21.php`, `/downloadGJLevel22.php`, `/getGJSongInfo.php`, `/getGJDailyLevel.php`
- `GET /audio-proxy?url=<song url>` (Newgrounds and GD's song CDNs only)

## Deploy

1. Import this repo on [vercel.com/new](https://vercel.com/new) and set **Root Directory** to `proxy/vercel`. No build settings or environment variables are needed.
2. Add the deployment URL (for example `https://your-project.vercel.app`) to `GD_PROXY_HOSTS` in `index.html`.

Or from this folder with the Vercel CLI: `npx vercel --prod`.

## Limits

The free Hobby plan includes a monthly allowance of function calls and bandwidth. Songs are streamed through the proxy, so they use most of the bandwidth.
