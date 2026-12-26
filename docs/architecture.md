# Architecture and current state

What the site is and how it is built, as of November 2026. For running and
testing it, see [`development.md`](development.md); the original go-live
checklist is [`plan.md`](plan.md), no longer maintained.

## What the site does

A direct-booking site for three short-term rental houses in Austin (An Oak
Hill Home, South Austin Stay, Fire Side Home) run by Alexis, Gabe, and Aaron.
Booking on Airbnb adds roughly 15% in guest fees; here guests book the same
calendar through Hospitable's embeddable widgets, with Airbnb kept as a
secondary link. The look is ported from the "Keep Austin Staying" artifact
(`design/artifact.html`): warm paper palette, Newsreader headlines, IBM Plex
Sans body, IBM Plex Mono labels, plus a dark mode.

**Status:** live on the site's own booking widget and search since
2026-11-05: Production and Preview both run `native` through
`NEXT_PUBLIC_HOSPITABLE_MODE` (the repo default is `stub`; `hospitable`, the
embedded widget, is kept and tested but no longer deployed). Still open from
[`plan.md`](plan.md): Resend is not set up (the contact form runs dry and
delivers nothing), the CSP is still report-only, and some copy is still
`[TBC]` (rates, policies, host bios, area picks).

## Stack and key decisions

| Area      | Choice                                                                                                     |
| --------- | ---------------------------------------------------------------------------------------------------------- |
| Framework | Next.js 16.4 App Router (Turbopack), React 19.3, `cacheComponents` and `partialPrefetching` on             |
| Language  | TypeScript 6 strict with `noUncheckedIndexedAccess` (stays on 6.x until typescript-eslint supports 7)      |
| Styling   | Tailwind v4 through the `@tailwindcss/turbopack` loader (not PostCSS); tokens in `app/globals.css`         |
| Tooling   | pnpm 12 (exact pin), Node 24 LTS, ESLint 10 flat config, Prettier with the Tailwind plugin                 |
| Content   | Typed data files in `content/`, parsed through zod 4 at import; photos in `public/photos/`                 |
| Booking   | Own widget over the Hospitable Public API, paying on Hospitable's checkout; Hospitable's embed as fallback |
| Contact   | `POST /api/contact` sends via Resend; dry run without a key                                                |
| Theme     | `next-themes` on `data-theme`, system preference plus a light / dark / system toggle                       |
| Analytics | Vercel Web Analytics (`@vercel/analytics`, cookieless)                                                     |
| Hosting   | Vercel, on the custom domain                                                                               |
| Tests     | Playwright against production builds, axe-core for accessibility                                           |

Dependencies are kept on the latest stable releases their peers support.
pnpm's default one-day `minimumReleaseAge` means a version published in the
last 24 hours resolves to the previous one; that is intended.
`pnpm-workspace.yaml` holds the build-script policy (`allowBuilds`).

## Routes

| Path                                 | File                                                  | Render     | Notes                                                                                                                        |
| ------------------------------------ | ----------------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `/`                                  | `app/page.tsx`                                        | static     | Hero, stays, area (TikToks), why book direct + form, reviews, hosts                                                          |
| `/stays/[slug]`                      | `app/stays/[slug]/page.tsx`                           | static × 3 | `oak-hill`, `south-austin`, `fire-side`; unknown slugs 404 via proxy                                                         |
| `/area`                              | `app/area/page.tsx`                                   | static     | Area picks with travel times from every house; "Closest to" and "Show" filters via `?house=` / `?kind=`                      |
| `/search`                            | `app/search/page.tsx`                                 | static     | Search results (streamed into the static page in `native` mode, Hospitable's embed otherwise); `noindex`, not in the sitemap |
| `/api/contact`                       | `app/api/contact/route.ts`                            | dynamic    | POST only (other methods 405)                                                                                                |
| `/api/properties`                    | `app/api/properties/route.ts`                         | dynamic    | Booking API: the bookable houses (see Booking API)                                                                           |
| `/api/calendar/[propertyId]`         | `app/api/calendar/[propertyId]/route.ts`              | dynamic    | Booking API: availability and nightly prices                                                                                 |
| `/api/quote`                         | `app/api/quote/route.ts`                              | dynamic    | Booking API: POST, prices a stay and returns the checkout URL                                                                |
| `/api/availability`                  | `app/api/availability/route.ts`                       | dynamic    | Booking API: which houses are free for a stay, with estimates                                                                |
| `/sitemap.xml`                       | `app/sitemap.ts`                                      | static     | `/`, the three stays, `/area`                                                                                                |
| `/robots.txt`                        | `app/robots.ts`                                       | static     | Disallows `/kitchen-sink`, `/api/`, `/_404/`                                                                                 |
| `/opengraph-image`                   | `app/opengraph-image.tsx`                             | static     | Placeholder share card                                                                                                       |
| `/stays/[slug]/opengraph-image`      | `app/stays/[slug]/opengraph-image.tsx`                | static     | Per-house share card                                                                                                         |
| `/icon.svg`, `/icon1`, `/apple-icon` | `app/icon.svg`, `app/icon1.tsx`, `app/apple-icon.tsx` | static     | Placeholder "AC" monogram                                                                                                    |
| `/kitchen-sink`                      | `app/(dev)/kitchen-sink/`                             | dev only   | Every primitive in forced light and dark; 404 in production                                                                  |
| 404                                  | `app/not-found.tsx`                                   | —          | Branded 404 inside the site shell                                                                                            |

`app/layout.tsx` composes `SkipLink`, `SiteHeader`, `<main id="main">`, and
`SiteFooter` inside `ThemeProvider`, with `<Analytics />` last. Pages never
render their own `<main>`. Root metadata uses the title template
`%s · The Austin Collection` and `metadataBase` from `getSiteUrl()`.

Header nav: Stays (`/#stays`), The area (`/area`), Book direct (`/#direct`),
then the theme toggle. The footer carries the colophon, a link to the
contact form (`/#direct`; there is no public email or Instagram), and the
three STR license numbers.

### Home page sections, in order

1. `components/home/Hero.tsx` — h1 from `site.tagline`, lede naming the
   hosts, 21:9 hero collage, the search bar (`SearchWidget`: the site's own
   `SearchBar` in `native` mode, Hospitable's bar or the stub otherwise),
   and `CityMap`.
2. `components/home/Stays.tsx` (`#stays`) — one `PropertyBand` per house
   (rooms only; rate, minimum nights, and amenities are on the house page).
3. `components/area/AreaGuide.tsx` (`#area`) — the TikTok row from
   `site.tiktoks` (an empty list drops it) and a link to `/area`.
4. `components/home/WhyBookDirect.tsx` (`#direct`) — pitch from
   `site.directPitch`, the "What direct booking changes" ledger, and the
   `ContactForm`.
5. `components/home/GuestReviews.tsx` (`#reviews`) — weighted average rating,
   each house's record and Airbnb link, and a timed `ReviewCarousel` of two
   quotes per house (starts paused under reduced motion).
6. `components/home/HostsStrip.tsx` — the three hosts.

### House page

`app/stays/[slug]/page.tsx`: back link, `PropertyHeader`, a phone-only "Book
direct" button, the `Gallery` carousel with an all-photos pop-up, then a
two-column grid: the copy column (description and spec strip, amenities,
guest quotes slideshow, `section#practicals` with every policy row plus the
direct-booking FAQ, `CityMap` with this house highlighted, "Near this house"
with its three closest area picks) beside a sticky `BookingPanel`
(`#book`: the Hospitable widget, "Same calendar as Airbnb, no platform fee",
and an external Airbnb link). `OtherHouses` follows. Per-house metadata,
Open Graph, canonical, and `VacationRental` JSON-LD come from
`generateMetadata` and `lib/seo.ts`.

**404 status.** With Cache Components the route keeps a fallback shell that
Next sends with status 200 before `notFound()` can run. `proxy.ts` (matcher
`/stays/:slug`) checks the slug against content and rewrites unknown ones to
`/_404/stays/<slug>`, a private path no route can own, so Next answers with a
real 404. The page still exports `instant = false` and calls `notFound()` as
the dev-mode path. Keep the `stays.spec.ts` status assertion.

## Code layout

- `app/` — routes (above) and `globals.css`.
- `components/` — grouped by area. Import UI primitives from
  `@/components/ui`; most folders have a barrel `index.ts`.
  - `ui/` — `Container`, `Section`, `SectionHead`, `Eyebrow`, `Button`,
    `Tag`/`TagList`, `SpecRow`, `Credential`, `PhotoFrame`, `Ledger`,
    `Prose`, `Tbc`, `TbcText`/`stripTbc`. Server Components styled only with
    token utilities.
  - `layout/` — `SkipLink`, `SiteHeader`, `SiteFooter`.
  - `theme/` — `ThemeProvider`, `ThemeToggle` (`data-theme-toggle`,
    `data-mode` for tests).
  - `home/`, `area/`, `practicals/`, `map/` (`CityMap`: the Apple map in
    `AppleCityMap` with its custom callout in `callout.ts` when
    `NEXT_PUBLIC_MAPKIT_TOKEN` is set, else the drawn SVG in `CitySketch`),
    `property/`
    (`PropertyBand`, `PropertyHeader`, `Gallery`, `AmenityList`, `Quotes`,
    `BookingPanel`, `PropertyCard`, `OtherHouses`, `MonoHeading`).
  - `booking/` — the site's own widget: `BookingWidget` (client; state,
    fetching, Reserve), `Calendar`, `GuestPicker`, `PricePanel`,
    `GuestForm`, `StickySummary` (the pinned total and Reserve footer),
    `useQuote` (debounced quoting), `BookingAnalytics` (DOM events →
    Vercel). See "Booking widget and API".
  - `hospitable/` — `PropertyWidget` and `SearchWidget` (Server Components to
    mount; `SearchWidget` is also the mode switch between the embed, the
    stub and the site's own search) and their client cores
    `HospitableWidget` / `HospitableSearch`, plus the stubs.
  - `search/` — the site's own search: `SearchBar` (client; the GET form
    with the `Calendar` and `GuestPicker` popovers), `SearchResults` (async
    Server Component; the `/search` results, with `ResultsSkeleton`) and
    `ResultCard`. See "Search".
  - `embeds/TikTokEmbed.tsx`, `contact/ContactForm.tsx`, `seo/`
    (`JsonLd`, `MonogramIcon`).
- `content/` — typed site content (below).
- `lib/` — non-component code: `fonts.ts` (`next/font`, self-hosted),
  `site-url.ts`, `seo.ts`, `og-font.ts`, `cx.ts`, `csp.ts`, `hospitable.ts`,
  `hooks/useInjectedScript.ts`, `rateLimit.ts` (shared by the contact,
  quote and availability routes), `contact/` (schema, email), `booking/` (the Hospitable
  Public API client behind the booking routes, with `*.test.ts` unit tests
  and recorded responses in `__fixtures__/`).
- `proxy.ts` — the unknown-slug 404 rewrite.
- `scripts/` — `check-content.ts`, `check-colors.ts`.
- `public/photos/` — one folder per house plus `area/` and `home/`.
- `assets/fonts/` — Newsreader TTFs for the share cards (with `OFL.txt`).
- `e2e/` — Playwright specs.
- `design/artifact.html` — static visual reference; do not edit.

Conventions: Server Components by default, `"use client"` only where needed;
class names are always literal strings (Tailwind must see them; `lib/cx.ts`
joins them); property copy is never hardcoded in components.

## Content model

`content/types.ts` holds the zod schemas; the data files (`properties.ts`,
`photos.ts`, `hosts.ts`, `area.ts`, `policies.ts`, `site.ts`) are plain typed
objects; `content/index.ts` parses all of them at import, so a bad value
fails `next build` and `pnpm check:content`. **Always import from
`@/content`**, never from a data file. Accessors: `getAllProperties()`,
`getProperty(slug)` (undefined for unknown slugs), `getPropertySlugs()`,
`getHosts()`, `getAreaPicks()`, `getAreaPicksNear(slug)`, `getPolicies()`,
`getFaqs()`, `getLicenses()` (derived from the properties), `getSite()`.

- **Unconfirmed values** are `null` (rates, minimum nights, drive times) or
  strings starting with `[TBC]`. `isTbc()` detects them; `TbcText` renders
  them as a dashed "to confirm" gap with the marker stripped. Policy and FAQ
  rows carry `tbc: true` until confirmed. A `[TBC]` value never becomes a
  live link and is kept out of JSON-LD.
- **Photos**: `content/photos.ts` lists every house photo with alt text and
  real pixel sizes. Each house has `hero.jpg` (its listing cover) and
  `gallery-NN.jpg` in walk-through order with outdoor shots last
  (`check:content` enforces that from the alt text). Resized from the hosts'
  originals: 2400 px long edge for heroes, 1600 px for the gallery, JPEG q80,
  metadata stripped; frames crop to 3:2. `home/hero-collage.jpg` is the real
  21:9 collage. Area-guide photos are 3:2 like the gallery, 1200 px long
  edge (they only fill a card), JPEG q80, in `public/photos/area/<pick-id>.jpg`;
  most are Wikimedia Commons or Flickr photos under CC/public-domain licences,
  credited on the card from `photoCredit` (`check:content` fails on a photo
  with no credit unless `photoOwned` is set). A pick with no photo shows the
  striped placeholder.
- **Airbnb titles**: each property's `airbnbTitle` is its listing title on
  Airbnb, copied by hand. `AirbnbTitle` shows it as a subtitle under the
  short house name on the home cards and bands, the house page header and
  the `/search` result cards, so a guest who found a house on Airbnb
  recognises it here. The short names stay the headings, page titles and
  URLs. Update the content when a listing is retitled on Airbnb.
- **Guest quotes**: three per house from Airbnb reviews in
  `content/properties.ts` (author and month optional). Ratings and review
  counts were refreshed from the listings on 2026-10-12.
- **Hospitable ids**: `site.hospitable` holds `mode` (default `stub`),
  `siteUuid`, `theme` (`boutique`), and `searchWidgetId`. Each property has
  `hospitable.propertyId`: Oak Hill `2338067` ("Parkwood A" in Hospitable),
  `south-austin` `2338069` ("Dan Jean Unit A"), `fire-side` `2338068` ("Dan
  Jean B"), and `hospitable.uuid`, its Public API id used by the booking routes
  (null keeps a house out of them).
- **Slugs and titles cross over**: `/stays/south-austin` is titled "Fire Side
  Home" and `/stays/fire-side` is titled "South Austin Stay". The hosts
  swapped the titles in December 2026; the slugs stayed so links keep working.
- **Map pins** are `mapPin: { x, y }` in `CitySketch`'s 400×400 viewBox, and
  `mapArea: { latitude, longitude }` on the Apple map: a neighbourhood-level
  point, never the street address (the map also caps zoom at about 2.5 km).
  The two Dan Jean units are one building; their pins sit about 500 m apart
  so each can be tapped. Each pin is labelled with `shortName`, and the map
  opens on a fixed frame (`lib/map-frame.ts`) that includes downtown and
  the river, with the houses in the south-west.
- **Area picks** carry an `id` (for `/area#<id>` anchors) and `driveMinutes`
  keyed by every house slug (plus optional `walkMinutes`);
  `lib/area-travel.ts` checks ids are unique and every house has a time.
  `/area` has a "Closest to" filter (`components/area/AreaPicksBrowser.tsx`):
  the server renders each card once and the per-house order, and the browser
  re-sorts and groups them (a short walk / under 10 / 10–20 / over 20 min)
  for the house in `?house=<slug>`. A "Show" row narrows the cards to one
  `kind` (coffee, eat, outdoors, local knowledge) via `?kind=<kind>`; the two
  combine, and an unknown value shows everything. The page stays static;
  "Near this house" links open `/area?house=<slug>`.

`pnpm check:content` additionally asserts unique slugs, a hero photo per
house, outdoor-last gallery order, that every image file exists under
`public/`, and one STR license per house.

## Design tokens and theming

`app/globals.css` defines raw light values on `:root, [data-theme="light"]`
and dark values on `[data-theme="dark"]`, mapped into Tailwind with
`@theme inline` (`bg-paper`, `text-ink-soft`, `border-hairline`,
`fill-map-water`, `font-display`, `font-mono`, `max-w-maxw`, `px-gutter`,
`max-w-measure`, ...). `dark:` is a custom variant on `[data-theme="dark"]`,
not `prefers-color-scheme`. A wrapper with either `data-theme` forces that
theme for its subtree (the kitchen sink relies on this).

Never use raw colours in `components/` or `app/`; `pnpm check:colors` fails
on hex, `rgb(`/`hsl(`/`oklch(`, and bare `white`/`black`. Exempt:
`app/globals.css` and the four files rendered outside the page's CSS that
copy the light values by hand (`app/opengraph-image.tsx`,
`app/stays/[slug]/opengraph-image.tsx`, `components/seo/MonogramIcon.tsx`,
`app/icon.svg`).

Accessibility baseline: one h1 per route, landmarks (`banner`, named
`navigation`s, `main`, `contentinfo`), alt text from content, a global
`:focus-visible` ring (2 px ink, 3 px offset), `prefers-reduced-motion`
zeroes transitions and pauses the slideshows, `PhotoFrame` dims photos with
`dark:brightness-90`. `accent` (3.3:1 on light paper) is decoration only. The dark palette is
approved as is.
axe reports zero violations on every audited page in both themes.

## Hospitable integration

`NEXT_PUBLIC_HOSPITABLE_MODE` (`stub` | `hospitable` | `native`) overrides
`site.hospitable.mode` (`resolveHospitableMode` in `lib/hospitable.ts`). It is
inlined at build time. `live`, the old name of `hospitable`, still resolves to
it so an un-updated Vercel environment keeps the embedded widget.

The dashboard snippets the code is built against (ids are in `content/`):

```html
<!-- Direct → self-hosted site: booking widget, one per house -->
<script
  src="https://cdn.hsptb.com/direct-booking-widget/widget-loader.prod.js"
  data-site-uuid="a2dd8e69-2e7b-4a23-a07e-718ab1e46afb"
  data-property-id="2338068"
  data-theme="boutique"
></script>

<!-- Direct → Property Search: library script plus the custom element -->
<script src="https://hospitable.b-cdn.net/direct-property-search-widget/hospitable-search-widget.prod.js"></script>
<hospitable-direct-mps
  identifier="178e46fc-3dbb-4433-ac2d-3ebe9d9cca07"
  type="custom"
></hospitable-direct-mps>
```

**Booking widget** (house pages). The loader pings
`api.hospitable.com` (it checks the property's name is in the page text),
then inserts `<iframe id="booking-iframe">` from `booking.hospitable.com`
right after the script. Because that id is fixed, a mount must clear the old
one first. `lib/hooks/useInjectedScript.ts` appends the script into a leaf
`div` React never renders children into, defers insertion to a microtask so
strict-mode double mounts add exactly one script, and on cleanup removes the
script and empties the container, so client-side navigation between houses
remounts cleanly. Do not use `next/script` for it (it dedupes by src). The
iframe is light-only and styled only from the Hospitable dashboard.

**Search widget** (the home hero bar and `/search`, in `stub` and
`hospitable` modes; `native` mode renders the site's own, see "Search"). A
library from
`hospitable.b-cdn.net` registers `<hospitable-direct-mps identifier="…"
type="custom">`. The hero carries `results-url="/search"`; `/search` renders
the results variant. It loads once per page through `next/script` (dedupe is
correct here). `HospitableSearch.tsx` appends a small stylesheet into the
widget's shadow root so it fits the hairline frame and uses the site font.
The booking loader reads `checkin`, `checkout`, guest counts, locale, and
`utm_*` from the page URL itself, so search terms carry into the booking
iframe with no extra code.

**Stubs.** In stub mode, or in hospitable mode when an id is null, the widgets
render `HospitableStub` / `HospitableSearchStub` (disabled fields and an
Airbnb link) and, in hospitable mode, `console.warn` once.

## Contact

`POST /api/contact` (`app/api/contact/route.ts`, with `lib/contact/`):

- `schema.ts` — zod: `name` (2–80), `email`, `message` (10–2000), optional
  `property` (a known slug; `""` means General), `checkIn` / `checkOut`
  (`YYYY-MM-DD`, checkout after check-in), honeypot `website`. Strings are
  trimmed; `""` counts as absent for optional fields.
- Responses: `200 { ok: true }` (sent, dry run, or honeypot — deliberately
  indistinguishable); `400 { ok: false, message, errors }` with one message
  per field; `429` with `Retry-After`; `500` with a generic message (the
  cause is only logged). Non-JSON bodies are 400.
- `lib/rateLimit.ts` — in-memory sliding window, 5 valid inquiries per address
  per 10 minutes, keyed on the first `x-forwarded-for` entry (shared
  `unknown` bucket without it). Per instance on Vercel; Upstash is the
  documented drop-in.
- `email.ts` — Resend from `CONTACT_FROM` to `CONTACT_TO`, Reply-To the
  guest, subject `Inquiry: <house or General> — <name>`, text and simple HTML
  bodies. Without `RESEND_API_KEY` it logs
  `[contact] RESEND_API_KEY is not set; dry run` and succeeds. A key without
  the two addresses returns 500.

`components/contact/ContactForm.tsx` posts every field as-is, shows a
pending state, maps 400 errors inline (focusing the first), shows the API's
message for 429/500, and replaces itself with a thank-you on success. The
honeypot sits off-screen with `tabindex="-1"` (deliberately not
`display:none`).

## Booking widget and API

In `native` mode (`NEXT_PUBLIC_HOSPITABLE_MODE`, or `site.hospitable.mode`)
the house pages render the site's own widget instead of Hospitable's embed.
The widget talks to three routes on this site (properties, calendar, quote);
the search's availability route and an admin spot-check sit beside them. All
of them put the Hospitable Public API v2 behind the server so the browser
never sees the access token. They only read and quote; nothing writes
reservations, calendars, or messages.

### Routes

- `GET /api/properties` — houses listed in `content/` that Hospitable also
  lists, with capacity, hero image, check-in/out times, and Hospitable's
  per-channel markups. Cached an hour per instance.
- `GET /api/calendar/:propertyId?start&end` — per day: `available`, `price`
  (Hospitable's base rate, cents), `minStay`, `closedToArrival`,
  `closedToDeparture`. The 18-month window is fetched once per house and
  cached five minutes; requests are slices of it.
- `POST /api/quote` — zod-validated, 20 per minute per client address
  (`lib/rateLimit.ts`), never cached. Returns Hospitable's totals, a nightly
  breakdown derived from the calendar and reconciled against `sub_total`,
  the hosted checkout URL, and, when the comparison is on and direct is
  cheaper, the Airbnb estimate. Errors carry a `code` (`INVALID`,
  `NOT_FOUND`, `UNAVAILABLE`, `MIN_STAY`, `MAX_NIGHTS`, `MAX_GUESTS`,
  `RATE_LIMITED`, `UPSTREAM`, `NOT_CONFIGURED`) and a message a guest can
  be shown. Guest details are forwarded, never logged or stored.
- `GET /api/availability?checkin&checkout&adults&children&infants&pets` —
  the site's own search: which houses are free for a stay, with an estimate
  of the nights. Hospitable has no search endpoint and none is called; the
  answer comes from the cached property list and calendars, judged by the
  widget's own rules (`lib/booking/search.ts` imports them from `rules.ts`,
  so a house called free is one its calendar would let the guest pick),
  plus `adults + children ≤ maxGuests` and `pets === 0 || petsAllowed`.
  `results` has one entry per house in content order, each the card fields
  (`id`, `slug`, `name`, `bedrooms`, `bathrooms`, `maxGuests`,
  `petsAllowed`, `heroImage`, `currency`; no markups, Airbnb link or
  check-in times) and a `stay`:
  `{ available: true, nights, nightly: { min, max }, estimatedNightlyTotal }`
  (cents, each night at the calendar's direct preview, nights only: no
  cleaning fee or taxes; the quote on the house page is the price) or
  `{ available: false, reason, nights }` with `reason`
  one of `unavailable`, `min-stay` (with the check-in day's `minStay`),
  `max-nights`, `closed-to-arrival`, `closed-to-departure`, `max-guests`,
  `pets`, `past`, or `unknown` when that house's calendar could not be read
  (never reported free). The query is parsed strictly (`parseSearchQuery`):
  ISO dates, check-in not in the past, one to `MAX_NIGHTS` nights, `adults`
  1–16, `children` 0–16, `infants` 0–5, `pets` 0–2 (`MAX_GUESTS`,
  `MAX_INFANTS`, `MAX_PETS` in `rules.ts`); a repeated parameter's first
  value counts. Missing guest counts default to two adults; anything else
  wrong is `400 INVALID` with `errors` keyed by parameter. 60 per minute per
  client address, `Cache-Control: no-store`; `502 UPSTREAM` only when every
  calendar failed.
- `GET /api/admin/comparison-check?propertyId&date` — `Bearer
BOOKING_ADMIN_TOKEN`, compared in constant time; a 404 while the token is
  unset. Returns the base rate, the Airbnb estimate and the direct preview
  for one night, for checking the formula against the real host calendar.

Code is in `lib/booking/`: `config.ts` reads the environment, `client.ts`
holds the token (`server-only`), builds URLs from `HOSPITABLE_API_BASE_URL`,
times out at 12 s, and retries a GET once on a network failure, timeout,
429 or 5xx (a quote POST is never retried); `normalize.ts` maps Hospitable
payloads and the checkout-URL allow-list; `comparison.ts` is the Airbnb
formula; `rules.ts` the calendar rules; `search.ts` the search (a stay
against one house's calendar; the URL contract, strict for the route and
lenient for a page; the results page's links and copy); `quote-state.ts`
the quote reducer; `server.ts`
ties it together, including `loadInitialBookingData` for the first paint
and `searchAvailability` over every house; `today.ts` is the cached date the
home-page search bar is prerendered with. Without `HOSPITABLE_PERSONAL_ACCESS_TOKEN` every route answers
`503 NOT_CONFIGURED`. Upstream calls log method, path, status, and duration
only. What the Public API actually returns (prices in integer cents,
check-in-day `min_stay`, no nightly breakdown or expiry on quotes, markups
per house) is recorded in [`hospitable-discovery.md`](hospitable-discovery.md).

### The widget

`BookingPanel` (a Server Component) wraps `<Suspense>` around an async
child that awaits `connection()`, reads the catalog and this house's
calendar in parallel through the same cached loaders the routes use, and
renders `BookingWidget` with them as `initial`. The prerendered page carries
the skeleton; the boundary streams in with the priced calendar; the widget
makes no request until the guest picks dates. If that read fails, `initial`
is omitted and the widget fetches on the client and shows its own error
states, so the server read is an optimisation, never a dependency.

The same boundary reads the page's `searchParams`. A house page accepts the
search's URL contract, `/stays/<slug>?checkin&checkout&adults&children&infants&pets`
(Hospitable's own parameter names, which its embed reads itself in
`hospitable` mode), parsed leniently on the server (`parsePrefill`: a bad or
past value is dropped, never an error) and checked against the calendar in
the widget (`resolveSelection`: a check-in the calendar refuses clears both
dates, a check-out the stay cannot reach is dropped on its own). A stay that
holds is quoted at once, with the guests clamped to the house as usual.

Inside the widget: `Calendar` is an ARIA grid with a roving tabindex, one
month on narrow containers and two from `@xl`; every day knows whether it
can be a check-in (available, not closed to arrival, not past) and, once a
check-in is chosen, whether it is a reachable check-out (minimum stay from
the check-in day's `minStay`, no booked night crossed, within `MAX_NIGHTS`,
not closed to departure). Each day shows the direct nightly preview,
`round(base × (1 + direct markup))`. `useQuote` posts to `/api/quote` 400 ms
after the last change, cancels stale requests, and never shows a quote
against dates it was not asked for. `PricePanel` shows Hospitable's
breakdown and total (the only numbers the guest pays), the comparison line
with its disclosure, and the `GuestForm`. `StickySummary` is a permanent
footer pinned to the bottom of whatever scrolls (the page on a phone, the
booking column itself on wide screens, which is `sticky` and scrolls inside
`max-h-[calc(100vh-4rem)]`) with the running total, the struck-through
Airbnb-equivalent total when there is a saving, and the one Reserve button.

Reserve validates the form, re-quotes with `guestDetails` so Hospitable's
checkout is pre-filled, and if the total differs from the one on screen
replaces it and asks for one more click ("Reserve again"). `UNAVAILABLE`
on that final quote clears the stay and refreshes the calendar. The
redirect uses `window.location.assign` in the same tab and only to
`https://booking.hospitable.com` (`isTrustedCheckoutUrl`). The widget emits
`widget_loaded`, `dates_selected`, `quote_shown`, `comparison_shown`, and
`reserve_clicked` as bubbling `CustomEvent`s without guest details;
`BookingAnalytics` forwards them to Vercel Web Analytics as
`booking_<event>`, along with the search bar's `search_submitted`.

### Airbnb comparison

Airbnb shows `floor(base × (1 + Airbnb markup))` per night in whole dollars
(verified against the real host calendar on three dates). The saving is
that nightly total minus Hospitable's `sub_total`; cleaning fee and taxes
are the same on both channels, so the struck-through footer figure is the
quoted total plus the saving. The line is shown only when the saving is
positive and `COMPARISON_ENABLED` is not `false`; it never states an Airbnb
price as fact, and it links to the listing. Only Dan Jean Unit A (South
Austin) has markups set in Hospitable today, so it is the only house the
comparison is right for (see [`plan.md`](plan.md)).

### Search

The site's own search replaces Hospitable's embedded bar and results page in
`native` mode only: the availability route and the house-page prefill
(above), the home-page bar and the `/search` results (below). `SearchWidget`
is the switch; in `stub` and `hospitable` modes it renders the stub or the
embed as before and never reads the URL. It shipped in three checkpoints
(#46, #49, #50; the feature doc `search.md` that specified them was folded
into this section when the last one shipped).

**Decisions.**

- **URL contract.** `/search?checkin=YYYY-MM-DD&checkout=YYYY-MM-DD&adults=2&children=0&infants=0&pets=0`,
  and the same parameters on `/stays/<slug>`. They are Hospitable's own
  parameter names, so links keep working in `hospitable` mode, where the
  loader reads them from the page URL. Dates are ISO in `America/Chicago`
  (`BOOKING_TIME_ZONE`). Missing guest counts default to two adults and none
  of the rest. A page ignores an unknown or invalid value; the route answers
  `INVALID` with field errors.
- **One set of rules.** A house is free for a stay when `canCheckIn` holds
  and `checkOutVerdict` is `ok` under the same `StayLimits` the quote route
  uses, plus `adults + children ≤ maxGuests` and `pets === 0 || petsAllowed`.
  `lib/booking/search.ts` imports these from `rules.ts`; nothing
  re-implements them, so search and the calendar cannot disagree.
- **Estimates, not prices.** A result's figure is the calendar's direct
  preview folded over the nights (`round(base × (1 + direct markup))` per
  night, nights only, before cleaning fee and taxes), always labelled as an
  estimate. No quote is created by a search; the quote on the house page is
  the only number presented as the price, and the Airbnb comparison stays
  there too.
- **Server-rendered results.** `/search` reads the URL and renders results
  on the server inside `Suspense` after `await connection()`, the
  `BookingPanel` pattern; the route exists for in-page updates and tests,
  not for the first paint.
- **Rate limit.** The availability route reads cached calendars only and
  never reaches Hospitable more than the calendar route would, so it shares
  `lib/rateLimit.ts` with a looser budget than `/api/quote` (60 a minute per
  client) and is `no-store`.
- **Hospitable's search is never called.** There is no search endpoint in
  the Public API v2; availability comes from the three cached calendars.

Open questions, left at their defaults unless a host decides otherwise:
results show calendar estimates and the house page quotes (rather than a
real quote per free house on every search: three POSTs, each a quote record
in Hospitable, slower, exact); no "next available dates" suggestion when a
house is not free; the no-dates `/search` is not linked from the site nav
(it stays reachable from the hero and `noindex`).

**The bar.** In `native` mode `SearchWidget` renders `SearchBar`
(`components/search/`) for the hero instead of the embed, wrapped in
`BookingAnalytics`, in the prerendered HTML. The bar needs today's date in
the booking zone (the floor of its picker and the `min` of its inputs),
which is request-time data under Cache Components; it is read through
`cachedToday` (`lib/booking/today.ts`, `"use cache"` with the `hours`
profile, part of the static shell and revalidated in the background) rather
than `connection()`, because a streamed Suspense boundary is only revealed
by a script and the form has to work without JavaScript. The home page stays
static; the floor can trail by up to an hour after midnight in Austin, and
`/search` and the house pages judge the dates again. It is a real `<form role="search"
method="get" action="/search">` in the URL contract's parameter names, so
it works before hydration and without JavaScript (`<input type="date">`
fields, a `<details>` of number inputs for the guests); hydrated, the same
form keeps the values in hidden inputs behind three fields that open the
widget's own `Calendar` (no prices, every night open: `showPrices={false}`
over `openDays`, with only today-forward and `MAX_NIGHTS` left to enforce)
and `GuestPicker` (`alwaysOpen`) in a non-modal dialog, and submits with a
client-side navigation to the identical URL (`searchHref`). It emits a
bubbling `search_submitted` event with the six parameters, forwarded to
Vercel as `booking_search_submitted`. `Hero.tsx` is unchanged.

**The results page.** `app/search/page.tsx` is the same frame in every mode
(heading, lede, `noindex`, the "Or go straight to a house" nav) around
`<SearchWidget variant="results" searchParams={searchParams} />`; the
promise is awaited only in `native` mode, so the other two builds keep
`/search` fully static. In `native` mode the widget renders two Suspense
boundaries, because both halves read the URL, which is request-time data
under Cache Components:

- the bar, prefilled by `parsePrefill` after `connection()` (whatever in
  the URL is valid; the rest is dropped), with the hero's empty bar from
  `cachedToday` as the fallback, so the form is in the prerendered HTML;
- `SearchResults`, an async Server Component: `connection()`, then
  `parseSearchPage` and `searchAvailability` called directly, the same
  cached calendars and rules as the route, with `ResultsSkeleton` as the
  fallback. No request leaves the browser for the first paint, and none
  goes to Hospitable's hosts at all.

A whole, future stay within `MAX_NIGHTS` gets a headline ("2 of 3 houses
are free for Fri, Mar 12 → Mon, Mar 15 · 3 nights") and one `ResultCard`
per house Hospitable lists, free houses first: hero photo, name, "N bed ·
N bath · up to N guests", then either "from $Y / night" and "about $X for N
nights, before fees and taxes" with the primary button "See the price and
book" (the whole stay to `/stays/<slug>`, which quotes it on arrival), or
one line saying why not (`refusalText`: booked nights, the minimum stay,
"Sleeps up to 4", no pets, …) with a ghost button "See the calendar" (the
guests only). A line under the headline says the figures are estimates and
the quote on the house page is the price. Anything less than a whole stay
is "no dates": an invitation over the three houses from content as plain
cards, the bar keeping what was valid (a stay over `MAX_NIGHTS` says so).
If nothing could be checked (every calendar failed, the property list
could not be read, no token) the page says so and lists the houses with no
claim.

A new search from the bar is `router.push` to the same route inside a
transition. React would keep the old results on screen until the new ones
are ready, so the form carries `data-pending` for as long as that takes and
the page swaps the results for the skeleton on it in CSS
(`group-has-data-pending`). The page re-renders in place rather than
remounting, so `SearchBar` adopts new defaults from the server when the URL
changes under it, which is what restores the bar on back and forward (the
results come back from the router's cache). Without JavaScript the streamed
results are never revealed; the skeleton carries a `noscript` line pointing
at the house links below it.

## SEO

`lib/seo.ts` builds every absolute URL from `getSiteUrl()` (which reads
`NEXT_PUBLIC_SITE_URL`, treats empty as unset, and falls back to
`http://localhost:3000`). It also holds the Open Graph defaults and the
`VacationRental` (per house) and `Organization` (home) JSON-LD that
`components/seo/JsonLd.tsx` renders with `<` escaped. Stay pages list their
OG images explicitly (generated card, then hero photo). Share cards use
`ImageResponse` with the vendored Newsreader TTFs read at module scope
(`lib/og-font.ts`); a network fetch does not work under Cache Components.
The ★ on the card is inline SVG because Newsreader has no star glyph.

## Content Security Policy

`lib/csp.ts` defines the policy; `next.config.ts` sends it on every path as
`Content-Security-Policy-Report-Only`. It allows the Hospitable loader,
search library, and iframes, Vercel Analytics, and TikTok's player iframe.
`script-src` keeps `'unsafe-inline'` because Next's static pages and
next-themes' pre-paint script are inline and a nonce would force dynamic
rendering. Switching to enforcing is a go-live item in [`plan.md`](plan.md).

## Third-party embeds

`components/embeds/TikTokEmbed.tsx` is click to play. Each clip starts as a
poster: the photo and credit of the area pick named by the clip's `poster`
(checked in `content/index.ts`), the handle, and a play link to the clip.
Only pressing play mounts TikTok's player iframe
(`tiktok.com/player/v1/<id>`), so the home page sends TikTok nothing on load
and visitors rarely hit its rate limit. `lib/tiktok-player.ts` reads the
player's `postMessage` events: `onPlayerReady` removes the poster (and
unmutes); `onPlayerError`, or no ready message within 10 seconds (what a
rate-limited load looks like), removes the iframe and shows "Watch on
TikTok" instead of TikTok's own error screen. Blocked autoplay (error 3002)
counts as ready.
Rule for any embed: the element a third-party script mutates must be a React
leaf, or React throws on unmount.
