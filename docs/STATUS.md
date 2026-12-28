# Warband — Status

The hand-off note between sessions. Read it at the start of a session; update
it at the end of one (or whenever a slice changes state). Keep it short:
what's true *now* and what to do next. History lives in git.

_Last updated: 2026-12-28_

## Now

- **Released:** v1 is on `main` and live at https://warband.vercel.app
  (2026-11-16, #13). All slices 0–10 are done.
- **Production database:** the old app's schema was backed up
  (`~/Documents/warband-prod-backup-2026-11-16.json`: 2 clubs, 15 tables,
  0 users, 0 bookings), dropped, and replaced by the v1 migrations. Warband's
  name, location and 9 tables were carried over; the Legacy club was not.
  Production `ADMIN_EMAILS` is set.
- **Branches:** `main` = production. New work branches from `main`;
  `v1` is finished.
- **Next step:** admins sign in on production, check club settings and
  tables, and activate the first days. Then triage Requests and the "Next
  version ideas" in `PRODUCT.md`.
- **Design refresh:** merged to `main` (#15): new helmet mark, app icon,
  all 8 steps in [`DESIGN.md`](./DESIGN.md), plus a designed `/admin`
  home and a visible Sign out on the dark bar. Then #17: the app is
  dark only, with a charcoal palette instead
  of brown (fixes the light flash), plus outlined "Booked" timeline
  segments, unique mask ids and a11y nits. Next: check it on production;
  the app icon and social card still use the old look.
- **Slice 11, month calendar** (2026-12-05): in progress on
  `slice-11-month-calendar`. The club is moving off its Google Sheet
  (tables × dates, whole-day names); the admin asked for a month view.
  Design agreed in `PRODUCT.md` → "Day view (Home)" and `PLAN.md` →
  "After v1".
- **Ukrainian UI** (2026-12-05): all on-screen text is now Ukrainian,
  on `slice-11-month-calendar`. No i18n library: text is in
  place. Dates via `formatDate` (uk-UA), plurals via
  `shared/lib/plural`, antd `uk_UA` locale, `<html lang="uk">`. Terms in
  `GLOSSARY.md` → "Ukrainian UI terms" (walk-in = Гість, Full = bold 9/9,
  Expired = Протерміновано, polite «ви»). Not yet checked by signing in
  as a member or admin in a browser. The app icon and social card PNG still
  show the English tagline.
- **Speed** (2026-12-05): merged to `main` (#18): loading skeleton, day view in two
  query rounds, tagged caches for settings/club days/tables (see
  `ARCHITECTURE.md` → "Caching"). Visitor home 0.40 s → 0.15 s against a
  local production build. Not yet checked signed in as admin (admin
  actions must refresh the cached data at once). Day switching: `DayLink`
  prefetches a day on hover/focus/touch and shows a pending pulse (dims the
  day panel); `staleTimes` 30 s keeps visited days. Not yet checked in a
  browser. Next ideas: antd bundle
  (~600 kB first load on `/`), the async header blocking first paint.
- **Delete replaces Cancel** (2026-12-05): merged (#19; was `admin-remove-booking`, from
  `perf-loading-caching`). Видалити with a confirmation modal
  deletes for good: members their own open bookings before start, admins
  any booking any time (also how they decline). `CANCELLED` stays for old
  rows only. Not yet checked in a browser. Admins can't reach bookings the
  admin day view hides (cancelled ones on inactive days, bookings on
  inactive tables). Same branch: admins' own-booking days are highlighted
  like members' (the pending badge now sits above the fold), and the admin
  Add modal has a Для іншого / Для себе switcher. Not checked in a browser.
- **Slice 12, multi-table booking** (2026-12-20): merged to `main` (#21). Decisions in
  [`adr/0003-multi-table-booking.md`](./adr/0003-multi-table-booking.md).
  Day view: select table cards, bottom panel (Забронювати / Підтвердити /
  Видалити), admins' pencil opens a table's edit modal; admins may overlap
  (Перетин часу, counted in Needs attention). `npm run check` passes; the
  multi-table lock SQL was checked against the dev database (rolled back).
  Not yet checked signed in, as a member or an admin, in a browser.
- **Everyone sees bookings + «Всі бронювання»** (2026-12-20): merged to
  `main` (#22, #23). Everyone sees who booked (usernames,
  walk-in names with «Гість») and the status; visitors only can't book. Sign-in hint on bookable days, `/` is
  `noindex`; the header's first link «Всі бронювання» goes to `/` for every
  role. Decisions in [`adr/0004-visitors-see-bookers.md`](./adr/0004-visitors-see-bookers.md).
  `npm run check` passes. Not yet checked in a browser.
- **Booking window 62 days** (2026-12-28, was 30): on
  `booking-window-62-days`, PR open. Decisions in
  [`adr/0005-booking-window-62-days.md`](./adr/0005-booking-window-62-days.md).
  Check that Vercel doesn't set `BOOKING_WINDOW_DAYS`: it would override
  the new default. The same goes for each `.env.local`.
- **Branches:** slices 11 (#20) and 12 (#21), speed (#18), Delete
  replaces Cancel (#19) and everyone sees bookings (#22, #23) are merged
  into `main`. `booking-window-62-days` is open.
- **Releasing a schema change:** Vercel doesn't run migrations. Run
  `prisma migrate deploy` against the production database before (or
  right as) the code that needs it reaches `main`.

## Slices

Full scope per slice: [`PLAN.md`](./PLAN.md).

| #  | Slice                       | State       |
| -- | --------------------------- | ----------- |
| 0  | Foundation                  | Done        |
| 1  | Admin tables                | Done        |
| 2  | Admin settings & about      | Done        |
| 3  | Booking rules               | Done        |
| 4  | Profiles & members          | Done        |
| 5  | Day view & club days        | Done        |
| 6  | Member booking              | Done        |
| 7  | My bookings                 | Done        |
| 8  | Admin review                | Done        |
| 9  | Admin booking & edit        | Done        |
| 10 | Conflicts                   | Done        |
| 11 | Month calendar              | Done        |
| 12 | Multi-table booking         | Done        |

## Loose ends

- **Whole-project review** (2026-12-05, at `70f6caa`): findings in
  [`REVIEW-2026-12-05.md`](./REVIEW-2026-12-05.md), not yet triaged.
  Worst spec gap: re-activating a day skips the narrowing confirmation.
  Quick wins: stale "Cancel" wording (comments, `PLAN.md` slices 6–8) and
  stale loose ends below.
- **Blocking in queries:** `blockingWhere(now)` in
  `entities/booking/repository.ts` is the Prisma twin of `isBlocking`;
  every query for blocking bookings uses it.
- **Every booking write** goes through `lockAndLoad` in
  `entities/booking/repository.ts` (locks the tables' rows in id order,
  loads the days and blocking bookings). New writes that move a booking
  must use it.
- **Admin booker list** is loaded whole into the admin day view
  (`listBookerOptions`); fine for one club, switch to a search action if
  members grow into the thousands.
- **⚠ On inactive day:** slice 7 shows it in My bookings; the day view
  doesn't yet show members their bookings on inactive days (slice 10).
- **Bookings on inactive tables** don't show on the day view (active or
  inactive day); they still count in Needs attention. Decide in v2 whether
  deactivating a table should warn like deactivating a day.
- **Docs trimmed 2026-11-16:** member edit, Clear, archive page, accounts
  created in advance, whole-day storage, the hours flag, `Booking.date` and
  `createdById` moved to v2 or dropped. Slice 11 (Archive) is gone.
- **Old Google API key:** the previous version committed one in
  `src/app/constants.ts`. Confirm it was rotated in Google Cloud.
- **Dependency alerts (2026-11-16):** Dependabot alerts fixed (vitest 4,
  postcss override for Next 15 in `package.json`). Left: `deepmerge-ts`
  in the Prisma CLI (high, CLI-only), fixed by Prisma 7. Drop the postcss
  override when moving to Next 16. npm 10.9.2 crashes on vitest 4's
  peers (`edgesOut`); use `npx npm@11 install` for dependency changes.
- **Old Neon `dev` data** still has v1 test bookings; reset it whenever
  convenient.
- **Restart `npm run dev` after every migration.** `shared/lib/prisma.ts`
  keeps one client on `globalThis`, so a running server keeps the old
  schema and signed-in pages fail until restarted.

## Requests

Bugs and wishes from the club admin, copied in from chat. Triage each into a
slice, a "Next version ideas" entry in `PRODUCT.md`, or drop it.

- **Month view** (2026-12-05, from the admin): see the month at a glance,
  as in the sheet. → Slice 11 (month calendar + busy count, not the
  sheet's grid).
- **Switch from the Google Sheet:** plan the cutover (freeze the sheet,
  re-enter future bookings, members sign in first). Not started.

## Working a slice

1. Read this file, then the slice's row in `PLAN.md`.
   Read `PRODUCT.md` / `DOMAIN.md` sections only as the slice needs them.
2. Branch `slice-<N>-<slug>` from `main` (`v1` for slices 0–10); mark
   the slice In progress above.
3. Build schema → logic (test-first for rules) → UI.
4. Done when `npm run check` passes, it works on the Vercel preview, and
   the PR (`Slice <N>: <summary>`) is merged into `main`.
5. Update docs if a decision changed; update **Now**, **Slices** and
   **Loose ends** here.
