# VolleyMaps

<CONTEXT name="project">
Toronto volleyball pickup game finder. Organizers opt in to be listed. Monetization planned via featured listings. Live at https://volleymaps.vercel.app/
</CONTEXT>

<STACK>
- **Next.js 16** (App Router, TypeScript)
- **Neon Postgres** — project `dayfold`, database `volleymaps`, via `@neondatabase/serverless` (server-only, `lib/db.ts`)
- **MapLibre GL JS** + CartoDB Voyager tiles — free, no API key needed
- **shadcn/ui** + Tailwind CSS v4
- **motion** (`motion/react`, formerly Framer Motion) — every animation respects prefers-reduced-motion via MotionProvider + CSS overrides
- **Vercel** — production hosting + Web Analytics (cookieless, aggregate-only; see privacy policy)
</STACK>

<CONTEXT name="env-vars">
## Env vars

Copy `.env.local.example` → `.env.local`:
- `DATABASE_URL` (Neon connection string; all reads and writes, server-only)
- `EVENTS_DATABASE_URL` (optional insert-only Neon connection string for first-party listing analytics)
- `ADMIN_PASSWORD` (admin login)
- `ADMIN_SESSION_SECRET` (optional; otherwise derived from ADMIN_PASSWORD)
- `NEXT_PUBLIC_SITE_URL` (optional; canonical origin for metadata, sitemap, share links and calendar UIDs. Set it when the real domain lands)

Falls back to mock data (`lib/mock-data.ts`) when `DATABASE_URL` is not set.
</CONTEXT>

<CONTEXT name="database">
## Database setup

Schema: `db/schema.sql` (idempotent, no RLS: the app is the only client). Apply with `DATABASE_URL=... npm run db:setup`.

Seed an empty database: `DATABASE_URL=... node scripts/seed.mjs`

One-time copy from the old Supabase project: `scripts/migrate-from-supabase.mjs` (SUPABASE_DB_URL -> DATABASE_URL, `--dry-run` prints counts only).

Data scripts (all read `DATABASE_URL`, all support `--dry-run`):
- `sync-toronto-dropin.mjs` — pulls free City of Toronto adult drop-in volleyball from the CKAN open-data datastore (refreshed daily, ~6 weeks of schedule at a time). Re-runnable: city venues use a `city-` slug prefix and each run rebuilds only their sessions. **Re-run every few weeks or the city window rolls past and those sessions go stale.** Geocodes live in `scripts/data/toronto-rec-geocodes.json`
- `backfill-sessions.mjs` — one-shot title + cost normalisation, keyed by (venue slug, title)
- `add-momentum-sessions.mjs` — fills the Momentum venues that had zero sessions
- `npm run brand` (scripts/make-brand.mjs) — redraws every logo, icon and favicon from lib/brand.json. Replaced make-icons.py
</CONTEXT>

<CONTEXT name="tables">
## Tables

- **venues** — name, type (beach/grass/indoor), address, city, lat, lng, slug, approved, website, photo_url
- **game_sessions** — venue_id, title, day_of_week (0=Sun), specific_date, start_time, end_time, recurring, skill_level, notes, contact_link, featured, cost_type, cost_cents, cost_label
- **submissions** — name, email, venue_name, address, city, type, website, schedule, contact_link, status (pending/approved/rejected)
- **newsletter_subscribers** — email. Written only by the server API.
- **admin_login_attempts** — hashed client IP, attempt count and 15-minute window for persistent admin login limiting. Old rows are pruned on login attempts.
- **rsvps** — session_id (FK game_sessions, cascade), token (anon device token), created_at; unique(session_id, token). 24h TTL enforced at read-time via `created_at` filter (not physical deletion) in `getCount()`.
- **vm_events** — cookieless first-party page and game activity counts; random per-tab sid, event, path, optional venue/session ids, channel and device. No IP or user-agent columns.
</CONTEXT>

<CONTEXT name="structure">
## Project structure

```
app/
  page.tsx                 — homepage (server, ISR revalidate=3600), fetches via lib/data.ts
  layout.tsx               — SiteHeader + main#main + MobileNav + footer inside MotionProvider; skip link; metadata template '%s · VolleyMaps'; WebSite+Organization JSON-LD
  venues/page.tsx          — venues index grouped Indoor/Beach/Grass, ItemList JSON-LD
  venues/[slug]/page.tsx   — venue hero + quick facts + weekly schedule; JSON-LD @graph: SportsActivityLocation, a SportsEvent per session (startDate = next occurrence via lib/schedule.ts, eventSchedule, Offer/isAccessibleForFree), BreadcrumbList
  venues/[slug]/opengraph-image.tsx — per-venue share card, tinted by venue type (lib/og.tsx)
  brand/page.tsx           — brand guide + press kit (mark, usage, palette with copy buttons, type, pins, voice, downloads)
  add-your-game/           — submission form (layout.tsx holds metadata because page.tsx is a client component)
  admin/layout.tsx         — robots noindex/nofollow for every admin route
  admin/page.tsx           — force-dynamic; shows a loadError banner when DATABASE_URL is unset or a query fails (used to render silently empty lists)
  admin/AdminClient.tsx    — submissions/history/venues/stats tabs, session forms (incl. featured checkbox), "Check this pin on a map" link per venue
  admin/actions.ts         — server actions (auth-gated mutations, revalidatePath); lat/lng validated by lib/coords.ts
  admin/login/page.tsx     — login form (HMAC-signed session via lib/admin-session.ts)
  contact/page.tsx         — contact + newsletter signup
  privacy/page.tsx         — PIPEDA privacy policy
  terms/page.tsx           — terms of use
  api/rsvp/route.ts        — RSVP API. GET is batched: ?sessionIds=<uuid,uuid,...>&token= answers every session in 2 queries ({counts, going}); POST toggles one session. 24h TTL enforced at read-time (created_at filter) so correctness never depends on deletion; physical cleanupStale() only runs on POST. Per-IP in-memory rate limit: separate GET (30/min) and POST (10/min) buckets, map sweeps expired entries past 1000 keys
  api/t/route.ts           — insert-only first-party tracking endpoint; uses EVENTS_DATABASE_URL and drops admin paths and bots
  api/newsletter/route.ts  — newsletter signup
  api/weather/route.ts     — Toronto current weather via Open-Meteo (returns temp/label/WMO code, 30min cache)
  api/embed/[slug]/route.ts — embeddable venue schedule HTML (XSS-escaped), uses lib/data.ts
  sitemap.ts               — static routes (/, /venues, /brand, /add-your-game, /contact, /privacy, /terms) + approved venues, all from SITE_URL
  robots.ts                — allows /, disallows /api/ only (admin is kept out of the index by noindex, not advertised in robots.txt)
  manifest.ts              — PWA manifest (#1C1917)
  opengraph-image.tsx      — site share card (Node runtime, lib/og.tsx)
  favicon.ico, icon.png, apple-icon.png — generated by `npm run brand`

components/
  HomeClient.tsx           — client shell: filter state, selection synced to ?venue=<slug> (replaceState + popstate), Escape closes card then sheet, mobile bottom sheet (motion y value, drag from the handle: open / peek / hidden while a card is open), "No games match" empty state
  Map.tsx                  — MapLibre map. GeoJSON source with clustering (radius 52, max zoom 13, per-type counts); HTML markers diffed against querySourceFeatures on 'render'; pins cached per venue for the map's lifetime; fitBounds on load; branded loading overlay; selection eases the map with an offset so the card never covers the pin
  MapPin.tsx               — createPinElement / createClusterElement (plain DOM, not React). Pins are role=button, tabindex=0, Enter/Space. MapLibre owns the marker element's transform: animate only inner children (.vm-body, .vm-cluster)
  VenuePopover.tsx         — motion card: spring in/out, drag down to dismiss, type-coloured header, focus moves to Close on open, today's remaining sessions or "next <day>"
  LiveFeed.tsx             — desktop sidebar: skeletons until mounted, "Up next · in N min" card, ended rows dimmed, sticky day headers, "Show on map"
  SessionRow.tsx           — THE session template (LiveFeed + VenuePopover + venue page). Live/soon/ended text is gated by useMounted, because ISR HTML is cached and the clock moved on (that was the React #418 hydration error)
  Filters.tsx              — glass pill rows with a shared-layout "puck"; day, cost and skill refinements collapse behind "Filters" on every screen
  SearchBar.tsx            — "/" focuses, Escape clears, one clear button
  SiteHeader.tsx           — logo (hover hop), nav with layoutId highlight, "Add your game" CTA
  MobileNav.tsx            — bottom nav with layoutId indicator
  MotionProvider.tsx       — <MotionConfig reducedMotion="user">
  Reveal.tsx               — whileInView fade-up wrapper
  brand/LogoMark.tsx       — the mark as a motion SVG from lib/brand.json (animate: 'hover' | 'loop' | false)
  brand/Wordmark.tsx       — live-text wordmark
  brand/CopyColor.tsx      — hex copy button (brand page)
  CostChip, RsvpButton, NewsletterSignup, ShareButton, WeatherChip — unchanged roles

lib/
  data.ts                  — SINGLE public read layer. isInSeason also drops one-offs whose date has passed
  db.ts                    — Neon SQL client from DATABASE_URL (server-only)
  stats.ts                 — server-side listing stats queries in America/Toronto time
  tracking.ts              — event names, acquisition channel parsing, and ignore rules
  admin-session.ts         — HMAC session cookie create/verify + timing-safe compare
  sessions.ts              — getTodaysSessions, isLiveNow, isStartingSoon, hasEnded, minutesUntilStart, formatStartsIn (Toronto TZ); ended sessions sort below upcoming
  schedule.ts              — torontoOffset, nextOccurrence (for schema.org startDate)
  hooks.ts                 — useMounted, useNowTick (useSyncExternalStore)
  nav.ts                   — isActivePath: which menu item is current. Never compare usePathname() with '/' directly: on Vercel the rebuilt home page gets '/index' (#16)
  coords.ts                — coordsError: rejects non-numbers, swapped lat/lng, a dropped minus sign, points outside the GTA
  site.ts                  — SITE_URL (NEXT_PUBLIC_SITE_URL, default volleymaps.vercel.app). Use it for every absolute URL
  og.tsx                   — renderOg(): shared 1200×630 card. Satori quirks: no 8-digit hex (use rgba), no `inset`, gradients via backgroundImage, fonts must be woff/ttf (vendored in assets/fonts)
  brand.json               — THE brand source: pin path, ball, seam geometry, colours
  filters.ts               — THE filter predicate (HomeClient + LiveFeed + Map)
  calendar.ts              — Google Calendar URL + .ics builder
  mapbox.ts                — map style constants (MapLibre/CartoDB — name is legacy)
  mock-data.ts             — fallback data when DATABASE_URL is not set

scripts/make-brand.mjs     — `npm run brand`: every logo SVG/PNG in public/brand, app icons, maskable icon, favicon.ico, from lib/brand.json (opentype.js outlines the wordmark, sharp rasterises)
types/index.ts             — Venue, GameSession, Filters, CostType, CostFilter interfaces
docs/                      — data-audit-2026-12-14.md (sessions/venues vs sources), pin-audit-2026-12-14.md (coordinates)
```
</CONTEXT>

<CONTEXT name="design">
## Design

"Court Lights" dark theme: warm charcoal, amber primary. Brand guide lives at /brand; lib/brand.json is the single source for the mark and colours, and `npm run brand` regenerates every asset from it. Never hand-edit files in public/brand.
- Mark: a map pin whose head is a volleyball (three tilted concentric seam pairs clipped to the ball). Amber #F5A524 → #E07B00 gradient
- Type colours (pins, chips, cluster rings): beach #F59E0B, indoor #3B6CF6 (CSS token oklch(0.58 0.200 263)), grass #22A355. Status: live #3DDC84, soon #F2E94E
- Fonts: Barlow Condensed 800 italic uppercase for display; DM Sans for body. OG cards vendor Barlow woff files in assets/fonts
- Utilities in globals.css: glass, grain, floodlight, court-lines, sheen. Put court-lines on its own absolutely positioned layer, never on an element that also holds content
- Motion: spring panels, shared-layout pills (layoutId), whileInView reveals, pin drop-in and live pulse in CSS. Everything respects prefers-reduced-motion
- CSS animations on map markers use fill-mode backwards, not both: both holds the last keyframe transform and blocks hover/selected scaling
- WCAG AA: muted-foreground at oklch(0.65 0.020 70), focus-visible rings everywhere, 44px touch targets on mobile controls
</CONTEXT>

## Check and vital flows

`npm run check` — lint + `tsc --noEmit` + `npm test`

Run it before every deploy.

1. Home map and venue pages render with data and JSON-LD.
2. Organizer submission saves a pending row.
3. /admin login gate (wrong password rejected, rate limited) and approve works.
4. RSVP and newsletter POSTs succeed.
5. /api/t and /api/admin/summary respond (summary 401 without key).

<STATUS>
## Current status

First-party cookieless listing stats are implemented. The admin Stats tab reports sessions, game views, contact clicks and rates, per-game performance, daily counts, channels and top pages. Event writes use optional `EVENTS_DATABASE_URL`; apply `db/schema.sql` before enabling it.

Public pages keep small text at 12px or larger and mobile controls at 44px or larger. Card surfaces use flat tokens and hairlines; the LiveFeed sheen appears only on hover. Motion uses named properties and respects reduced-motion settings.

Public SEO includes absolute venue titles capped at 60 characters, one visible H1 on `/brand`, a server-rendered homepage guide with venue links, and venue summaries with the four closest approved venue links. Venue pages show current, upcoming or last-season sessions with matching summaries and SportsEvent data; map, home feed and embed keep in-season filtering.

The homepage map has a type legend that matches pin colours, a phone-collapsed Map key, 44px phone hit areas for map controls and filter chips, and day, cost and skill filters hidden behind "Filters" on every screen. The add-game form uses autocomplete tokens, URL input types with scheme normalization, and 44px phone fields; the desktop header and phone navigation each use one "Add your game" action.

Public repo `nimobenne/volleymaps` (fresh history since 2026-11-24; old private history archived as `nimobenne/volleymaps-archive`). Never commit secrets or personal data, and name the operator only as "Nimo Benne". The production database is Neon. Public pages use mock data when `DATABASE_URL` is unset. Failed public queries show a Court Lights error state on the homepage and venue pages; embeds return a service-unavailable response. Admin login uses Neon-backed per-IP attempt limits; newsletter signup and "Add your game" (`submitGame`, 5/hour, issue #5) use in-memory per-IP limits. next.config.ts sets nosniff, Referrer-Policy, Permissions-Policy (geolocation self only) on every route, a basic CSP on non-embed routes, and X-Frame-Options DENY on all but /api/embed, which organizers iframe. GitHub Actions runs lint, tests, and build on Node 24.

2026-12-14 overhaul (one session): audit fixes (hydration #418, map controls overlap, clustering, keyboard pins, Escape, ?venue= deep links, ended sessions sorted last, past one-offs hidden), brand kit and /brand page, motion-based UI, /venues index, Event JSON-LD, per-venue OG cards, admin noindex + data-error banner + coordinate validation, co-located pins fanned out. Data and pin audits are in docs/.

Open: data fixes (need DATABASE_URL; details and sources in docs/data-audit-2026-12-14.md)
- [ ] **City sync**: last run 2026-12-16 (45 venues, 91 sessions). Dry run 2026-12-27: 44 venues, 80 sessions, nothing written. The Claude desktop schedule `volleymaps-city-sync` runs it on the 4th and 22nd at 10:00, first 2027-01-04; if the laptop was off, run by 2027-01-06: `node --env-file=.env.local scripts/sync-toronto-dropin.mjs` (`DATABASE_URL` in `.env.local`)
- [ ] **TMU**: notes show a staff member's personal email publicly. Remove it, un-feature the session, set the website to the TMU Recreation drop-in schedule. Drop-in is paused until 2027-01-11
- [ ] **TPASC**: all 4 sessions have wrong times; delete the UTSC session (not public)
- [ ] **Javelin**: Pakmen and Canoe Landing times and prices are outdated; Eastdale is no longer listed (unpublish)
- [ ] **Momentum**: De La Salle and TVC sessions are gone (delete); York School cost is $12.98 with holiday closures; momentum-kings-court is really a Javelin venue
- [ ] Marie Curtis Park address should be 2 Forty Second St (its pin is wrong too, see below); JAM link redirects; Lithuania Park meetup link is dead; Heydon Park unverifiable (unpublish until sourced)
- [ ] **10 pins are in the wrong place** (lat/lng and sources in docs/pin-audit-2026-12-14.md): javelin-pakmen 4.2 km, momentum-kings-court 2.7 km, marie-curtis-park 1.6 km (pin is on an industrial building), javelin-eastdale 1.2 km, tpasc-adult-drop-in 729 m, lithuania-park-grass-vb 543 m, junction-pickup-volleyball 381 m, momentum-york-school 325 m, toronto-volleyball-centre 313 m, rendezviews-sand-court 304 m (likely). Fix via /admin, which now has a map link per venue
- [ ] Pins on the right beach but off the courts: Woodbine (Off Limit Sports, Sandsharks) ~400 m east of the courts; the Ashbridges pair is on the parking lot. Eyeball high-park-south-fields, sunnyside-beach and kew-balmy-beach
- [ ] Decide whether youth-capped city programs (Age Max <= 24) should be excluded by isAdult() in the sync
- [ ] **Three venue rows for 75 Carl Hall Rd** (toronto-volleyball-centre, momentum-tvc-downsview, tvc-the-hangar). Merging changes public URLs, so it needs a decision

Open: other
- [ ] **Home page #418 (#16)**: fixed in the code, not deployed yet. Close after the live `/` loads 5 times without #418, more than an hour after the deploy (a fresh deploy always looks fine)
- [ ] Set NEXT_PUBLIC_SITE_URL when a real domain is bought
- [ ] Optional: set ADMIN_SESSION_SECRET in Vercel
- [ ] Visual-test the bottom sheet, venue card and nav on real devices (iPhone SE + notched)
- [ ] Cherry Beach organized mixed 6s: add when organizer info is available
</STATUS>

<CONTEXT name="next-up">
## Next up

Prioritized 2026-07-14 by the product-review agent, grounded in what's actually in the codebase now. RSVP rate limiting (was #1) shipped same day — see STATUS.

1. **Human actions, highest ROI (2026-07-18 review):** turn on Vercel Analytics dashboard tab; buy a real domain (organizers won't pay to be featured on a vercel.app subdomain); pitch 2-3 organizers a comped featured slot (the admin checkbox already exists — sell before building Stripe).
2. **Distribution, not code** — refresh the May reddit post, Toronto volleyball FB/Discord groups, ask newsletter subscribers what's missing. Codebase is above the bar for this stage; audience isn't.
3. "Joined in the last hour" momentum chip — `rsvps.created_at` already supports this with zero schema change, reusing the existing Live/Soon badge pattern.

Done, not deferred:
- ~~Share a session's going-count~~ — shipped 2026-07-27, see STATUS.

Deferred, with reasons (not just parked):
- **Featured listings + Stripe** — right idea, wrong sequencing. Validate demand with the manual admin toggle (#3) first; only build checkout once an organizer has actually asked to pay.
- **Organizer portal (auth)** — no demand signal yet (`submissions` is a one-shot form, not accounts), and it's a real architecture change (auth + per-owner access rules) against tables currently gated by one shared admin password.
- **Expand beyond Toronto** — "Toronto" and `America/Toronto` are hardcoded across ~18 files including the live/soon time logic in `lib/sessions.ts`. This is a multi-day rewrite, not a config flag, and there's no traffic data yet (#4) to justify it.
- **LiveFeed virtualization** — correctly deferred, nowhere near the 200-session trigger.
- **Push/email nudges** — explicitly not recommended yet; would need new infrastructure (service worker, subscription table, email-sending library) that doesn't exist, not a compounding move on what's shipped.
</CONTEXT>

<RULE name="keep-updated">
---

## Keep This File Updated

At the end of every session, update this file to reflect what changed:
- Current status and completed work
- New decisions, files, or architecture changes
- Remove anything no longer accurate
- Refresh what's next / pending

This file is Claude's primary context for this project. Keep it current. Use XML tags on all sections.
</RULE>
