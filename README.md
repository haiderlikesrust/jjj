# Jellycut

Type an idea, get a cartoon reel with its own characters, voices and jokes. Every movement is made by code. AI only writes, draws and records, once per video or character.

## Start it

1. `npm install` (Node 26, Google Chrome or Chromium, and ffmpeg on the path)
2. Copy `.env.example` to `.env.local` and fill in `OPENROUTER_API_KEY` and `SITE_URL`
3. `npm run seed` makes an admin and a test customer. The logins are written to `seed.config.json`
4. `npm run dev` for the site on http://localhost:4310, and `npm run worker` in a second window to turn queued videos into MP4s

For a server: `npm run build`, `npm start` and `npm run worker`, each kept running by your process manager. All data is in `data/`, so back that folder up.

## Dokploy

Create a single application from the `main` branch, using the root `Dockerfile` and build context `.`. One container supervises the web server and render worker. Run a single replica on one host. The server image includes Chromium and FFmpeg. It starts with one CPU renderer.

1. Before deploying, mount a persistent named Docker volume at `/app/data` for SQLite, uploads and rendered videos. The container runs as UID 1000. Back up the volume with the app stopped or use a SQLite-aware snapshot.
2. Route `jellycut.pro` to container port `4310` through the Dokploy proxy. Point the apex DNS A record at the server, then enable HTTPS with Let's Encrypt. The app expects `SITE_URL=https://jellycut.pro` during build and at runtime. For another domain override both.
3. Enter `OPENROUTER_API_KEY`, `WHOP_API_KEY` and any optional integration secrets as runtime variables over a secure connection. Keep them out of Git, build arguments and container logs. Use the Whop instructions below to configure webhooks. Without keys the site can use starter scripts but AI calls and checkout are unavailable.
4. Verify that `/api/health` returns 200. The check requires a recent heartbeat from the render worker. In a private container console run `node deploy/admin.mjs you@example.com` once with an unused email. Store the generated password securely. This creates the first admin without any test accounts. Never use the development seed in production.

### Encrypted Whop setting for jellycut.pro

The Docker entry point keeps a private key in `/app/data/.secrets`. Include that directory in secure volume backups. After the first launch and HTTPS verification, run `node --env-file=.env.local scripts/seal-whop.mjs` on the owner's computer. It downloads the deployment's public key over verified HTTPS, encrypts the local Whop key, and prints only the `WHOP_API_KEY_SEALED` assignment. Save that assignment as a runtime environment variable and redeploy. The web process receives the decrypted key on startup. A plain runtime `WHOP_API_KEY` takes precedence if supplied. Startup logs report how many of the four offers passed a read-only check.

## Settings for the worker

Set these in the environment the worker starts from (it does not read `.env.local`).

| Name | What it does |
| --- | --- |
| `RENDER_WORKERS` | How many browsers draw frames at once, about 1 GB of memory each. Empty picks a number that fits: 2 on a server with 4 processors and 8 GB |
| `RENDER_GPU` | `off` on a server without a graphics card |
| `HYPERFRAMES_BROWSER_PATH` | Where Chrome is, if it is not in the usual place |

## Studio workflow

- Use **Review script** on the new video page. Edit the title, dialogue, speakers and actions or reorder and remove scenes. **Approve & create** starts the artwork and voice stages. Writing a draft uses one script allowance when AI is on. Examples and blank projects open directly.
- In the editor, open **Version history** with the clock icon. Name a version or preview and restore an earlier one. History keeps the last 30 versions per video, groups automatic backups within a minute, and backs up the current draft before a restore. Restoring leaves exported files alone.
- Select a free scene and open **Motion**. Choose a subject and a camera preset, or scrub to a point, add a keyframe and adjust zoom and focus. The move into each key can use a smooth or linear transition, a cut, or a short ease. Actor tracking follows horizontal movement. 3D also offers orbit and tilt. Each free scene holds up to 12 camera keys.

For API clients, the idea-based `POST /api/videos` returns `{ draft, review }` in the final stream message. Submit those fields with the edited review to the same route to create the video. Drafts are account-specific, expire after 24 hours, and the ten most recent unclaimed drafts are retained. A draft may be approved once. The editor sends the current `revision` when saving and restoring so an older tab cannot silently overwrite newer work.

## How characters work

- `public/engine/body.js` plans and plays movements (walking, waving, sitting, falling) on a skeleton.
- `public/engine/skin.js` bends the drawing around the skeleton, closes the eyelids and shapes the mouth.
- `public/engine/drawn.js` turns drawings made of code into characters, places and things.
- `lib/rebuild.mjs` turns an uploaded picture into a character. Flat cartoons are redrawn as code (`copyPerson` in `lib/artist.mjs`). Fur, paint and 3D keep their own picture, which is cut out and bent (`lib/puppet.mjs`).
- `lib/rigcheck.mjs` and `lib/svg.mjs` check everything the AI sends back. It can only send numbers and plain drawings, never program code.
- Older characters and videos keep working on the older kind of skeleton.

## How 3D videos work

- `engine3d/` is our 3D engine, built on three.js. `library.mjs` holds the ready characters, places and things, `figure.js` builds and moves people, `scene.js` does the light and the camera. Run `npm run engine3d` after every change there, which writes `public/engine/jelly3d.js`.
- A 3D video is a normal project with `dim: '3d'`. The editor, voices, captions and credits are the same as in 2D.
- `lib/artist3.mjs` asks the AI to model new people, places and things. It answers with shapes, sizes and colours only. `lib/solid.mjs` checks every one of them and throws away anything else.
- A customer's own character is modelled once from its picture and kept in `data/solid/`.
- Without a graphics card the engine switches to simpler light by itself. It still needs much more processor time than 2D.

After changing anything in `lib/`, `engine3d/` or `public/engine/`, restart the worker.

## Scripts

| Command | What it makes |
| --- | --- |
| `npm test` | Runs the tests |
| `npm run examples` | Exports the example videos again (add names to do only some) |
| `node scripts/puppets.mjs` | Builds the skeletons of the built-in characters from `scripts/puppet-specs.mjs` |
| `node --env-file=.env.local scripts/films.mjs` | Records the voices of the hand-made example films. Uses OpenRouter credit |
| `npm run engine3d` | Builds the 3D engine |
| `node scripts/film3d/make.mjs` | Renders the six 3D films (add names to do only some) |
| `node --env-file=.env.local scripts/film3d/scripts.mjs` | Records the voices of the newer 3D films. Uses OpenRouter credit |
| `node scripts/ads.mjs` | Builds the two adverts in `ads/` |
| `node scripts/share.mjs` | Draws the pictures shown when a page is shared |
| `node scripts/music.mjs`, `node scripts/sfx.mjs` | Makes the music and sound effects |
| `node scripts/prepare-art.mjs`, `node scripts/prepare-icons.mjs` | Prepares the pictures and objects |

## Whop billing

Jellycut uses the following Whop offers. The server pins the seller, products, variants and API version in `lib/whop.mjs` and checks the price and billing type before opening checkout.

| Offer | USD | Credits |
| --- | --- | --- |
| Starter | $19 monthly | 90 per paid month |
| Creator | $39 monthly | 200 per paid month |
| Pro | $89 monthly | 500 per paid month |
| 100 credits | $22 once | 100 per paid order |

A Free account can start one subscription. Any plan can buy a pack without switching plans. A pending manual request does not block checkout. Once payment is verified, the matching older request is marked as superseded to prevent a second grant.

1. Keep `WHOP_API_KEY` in the ignored `.env.local` file. The Jellycut account key needs only `checkout_configuration:create`, `payment:basic:read` and `member:basic:read`. For a fresh setup, `node scripts/whop-setup.mjs` offers a one-use form on loopback. Restart the Next.js server after a key change.
2. Sign in and open [Billing](http://localhost:4310/app/billing). Click a price or choose **Subscribe with Whop** for a plan or **Buy with Whop** for a pack. Start here for every customer. Direct storefront purchases lack the link to their Jellycut account. Keep individual checkout links private.
3. On HTTP localhost, Whop opens in a separate tab. Return to Billing or select **Check status**. The server checks Whop using the stored checkout reference. Neither browser input nor the customer's email can authorize a credit grant. The running Node server also checks payments every five minutes and periodically refreshes known memberships. Restarting it catches missed payments.
4. Use **Manage subscription** to open Whop. A scheduled cancellation keeps the plan until the paid period ends. Expiration leaves the credit balance intact. A full refund or lost dispute removes only the unused portion of that payment's grant. Partial refunds leave credits unchanged. Review payments and reversals under **Admin → Orders**.

For local use, leave `WHOP_WEBHOOK_SECRET` empty. For a future HTTPS deployment, set `SITE_URL` to the app origin, register `/api/whop/webhook` for this account in Whop and configure its signing secret on the server. The endpoint handles `payment.succeeded`, `payment.failed`, `payment.requires_action`, `membership.activated`, `membership.updated`, `refund.created`, `refund.updated`, `dispute.created` and `dispute.updated`. It checks signatures and looks up the latest records through the API.

`npm test` uses simulated Whop responses and an in-memory database for billing tests. Completing a real checkout on localhost would start a paid subscription or buy a one-time pack.

## Not connected yet

Email sending and password reset, automatic posting to Instagram or TikTok, and the terms and privacy pages.
