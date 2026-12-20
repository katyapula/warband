# Visitors see bookers' usernames; the header links to the day view as «Всі бронювання»

_Decided 2026-12-20. Built 2026-12-20 on `visitor-view-and-nav`._

A visitor (not signed in) now sees the day view exactly as a member sees other people's bookings: the booker's username on each booking, walk-ins as «Заброньовано». Only booking is reserved to members. The header gets a **Всі бронювання** link to `/` for every role.

## Decisions

1. **Same labels as members.** Visitors see usernames; walk-in bookings stay «Заброньовано». Status, note and admin comment stay with the booker and admins. A visitor's view has no «Ви» tag (no booking is theirs).
2. **No selection for visitors.** Table cards can't be selected and there is no bottom panel. On an active day they could book (today to the end of the window, with tables), a short line «Увійдіть, щоб забронювати стіл.» links to `/signin`, returning to that day.
3. **Home is `noindex`.** Usernames are now public to anyone with the link; `robots: noindex, follow` on `/` keeps them out of search results.
4. **«Всі бронювання» → `/`**, first link in the bar and the phone menu, shown to visitors, members and admins. It is the current page only on `/` itself (any `?date=`), not on every path.

## Considered options

- **Keep names for members only** (previous rule) — rejected: the club wants visitors to see who plays when, as on its old Google Sheet.
- **Visitor taps a card → sign-in prompt** — rejected: a single hint line is enough and keeps cards inert for visitors.
