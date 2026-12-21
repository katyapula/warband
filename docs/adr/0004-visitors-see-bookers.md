# Everyone sees who booked and the status; visitors only can't book; the header links to the day view as «Всі бронювання»

_Decided 2026-12-20. Built 2026-12-20 on `visitor-view-and-nav`._

Everyone (visitors, members, admins) sees the same bookings on the day view: who booked (the member's username, or the walk-in's name with «Гість») and the status (Очікує / Підтверджено). A visitor differs from a member only in not being able to book until they sign in. The header gets a **Всі бронювання** link to `/` for every role.

## Decisions

1. **Who booked, for everyone.** Usernames for member bookings; for walk-in bookings the name the admin typed, tagged «Гість». Admins should type a name they're happy to show. The walk-in's contact stays admin-only.
2. **Status for everyone.** Очікує / Підтверджено is not a secret. Visitors and members still see blocking bookings only (cancelled and expired ones stay admin-only).
3. **Note and admin comment stay private** to the booker and admins (not part of the request; kept as before). A visitor's view has no «Ви» tag (no booking is theirs).
4. **No selection for visitors.** Table cards can't be selected and there is no bottom panel. On an active day they could book (today to the end of the window, with tables), a short line «Увійдіть, щоб забронювати стіл.» links to `/signin`, returning to that day.
5. **Home is `noindex`.** Names are now public to anyone with the link; `robots: noindex, follow` on `/` keeps them out of search results.
6. **«Всі бронювання» → `/`**, first link in the bar and the phone menu, shown to visitors, members and admins. It is the current page only on `/` itself (any `?date=`), not on every path.

## Considered options

- **Keep names for members only** (previous rule) — rejected: the club wants visitors to see who plays when, as on its old Google Sheet.
- **Walk-ins as «Заброньовано» for non-admins** (first draft of this ADR) — rejected: everyone should see the same bookings.
- **Status to the booker and admins only** (previous rule) — rejected: whether a booking is approved is not a secret.
- **Visitor taps a card → sign-in prompt** — rejected: a single hint line is enough and keeps cards inert for visitors.
