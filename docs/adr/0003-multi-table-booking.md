# Day view: select tables, act on them from a bottom panel; edit a table's bookings in one modal

_Decided 2026-12-20. Built 2026-12-20 on `slice-12-multi-table-booking` (slice 12 in `PLAN.md`)._

Members and admins select table cards on the day view and act on all selected tables at once from a panel fixed to the bottom of the page: book them all for the same time, approve their pending bookings, delete their bookings. Table cards lose every button. Admins edit bookings per table: a pencil next to the card opens one modal with all of that table's bookings, saved together.

Booking several tables creates one ordinary `Booking` row per table in a single transaction, all or none. After that the rows are independent: day view, busy counts, Needs attention and My bookings treat each one like any other booking. There is no schema change.

## Decisions

### Bookings

1. **Independent rows, no group.** No `groupId`; deleting or editing one table's booking leaves the others.
2. **All or none.** If any selected table fails a booking check, nothing is written and the message names each table that isn't available, e.g. «Стіл 3: цей час уже зайнято». For admins an overlap is not a failure (decision 24).
3. **Members and admins alike, no cap** on the number of tables.
4. **Same date and same times on every table.** Different times per table, or several dates, are out of scope.
5. **My bookings shows one row per table**, unchanged; its per-booking Видалити stays (members' only way to delete a single booking).

### Selecting tables

6. **Tapping a table card selects it** (highlighted); tapping again deselects. That is the only way to clear it: no «Зняти вибір» button, the club has few tables. Taps on links inside a card don't toggle it.
7. **Every table can be selected**, full or not. Availability isn't checked while choosing times: the booking modal offers the day's hours, and the server checks every selected table when the booker presses Забронювати (decision 2).
8. **Who and when.** Members: active days from today to the end of the window. Admins: any day. Visitors can't select; they get a sign-in hint ([ADR 0004](./0004-visitors-see-bookers.md)).
9. **Switching the day clears the selection.**
10. **Same interaction on desktop and phones.**

### Bottom panel (actions on the selected tables)

11. **Buttons by role.**
    - Member: **Забронювати** (book the selected tables), **Видалити мої бронювання** (their own pending/approved bookings on those tables that haven't started).
    - Admin: **Забронювати**, **Підтвердити** (every pending, not expired booking on those tables), **Видалити** (every booking on those tables that day, in any state, past ones included).
12. **Delete is a danger button with a confirmation** naming the selected tables, e.g. «Видалити всі бронювання на 3 столах?». Meant for fixing wrong bookings quickly.
13. **The panel shows the count of selected tables** («Обрано 3 столи», via the plural helper). **Every button of the role is always shown and enabled**, with no counts and no checks in the browser; the server decides and the result comes back as a message, e.g. «Немає бронювань, які можна підтвердити», «На минулі дні бронювати не можна». (Decided 2026-12-20: less logic in the panel.)
14. **Approve and delete are best-effort**: they do what's still allowed and report the rest, e.g. «Видалено 3 з 4, решта вже змінилась». (Booking stays all-or-none, decision 2.)
15. **No bulk actions anywhere else.** The edit modal has no bulk approve or delete.

### Table cards and the edit modal (admins)

16. **Table cards have no action buttons.** Booking rows on a card show time, booker, status, flags, note and admin comment only.
17. **A pencil button to the right of each table card, admins only, always visible and enabled**, on any day. Tapping it never toggles the selection.
18. **The pencil opens one modal for that table's bookings on that day**, one after another. Each entry is the booker's card (member card, as the username link opens today, or walk-in name and contact) followed by that booking's edit form (as today's Edit modal: date, table, times, note, admin comment). One **Зберегти** for all changes and **Скасувати** at the bottom.
19. **The booker's card moves into the edit modal**; usernames on table cards are plain text.
20. **Each entry in the edit modal has «Видалити»**, which marks that booking for deletion; it is deleted on Зберегти. This is how an admin removes one of several bookings on a table. There is no per-booking approve in the modal; Підтвердити in the panel approves all pending bookings of the selected tables.
21. **Зберегти saves even when an entry now overlaps another booking**; the overlapping bookings show a «Перетин часу» label (decision 24).
22. **Past, expired and completed bookings in the edit modal:** only the admin comment can be changed; the rest is read-only, as now.
23. **A table with no bookings that day:** the pencil still works and the modal says «Бронювань немає».

### Overlaps (decided 2026-12-20)

24. **Admins may overlap; members may not.** An admin's add or edit that overlaps another blocking booking on the same table is saved. A member's booking is refused, as now (first come, first served; members can't edit, so they couldn't fix an overlap they made). A member booking over a slot where admin bookings already overlap is refused like any other overlap.
25. **Overlap is a derived flag, «Перетин часу»**, computed at read time like ⚠ On inactive day (ADR 0001, ADR 0002): a blocking booking that overlaps another blocking booking on the same table. Both bookings carry it. Shown on the day view and My bookings, to admins and the booker. **The calendar and day strip only show one ⚠ hint icon per day for any issue** (inactive day with bookings, or an overlap), admins only; members see the flag on the day and in My bookings (decided 2026-12-20, after review).
26. **Overlapping bookings count in Needs attention**, each booking once (also when it is flagged On inactive day too).
27. **Every other booking check stays hard for everyone**: start not in the past, within the window, active day, within the day's hours, slot step, minimum length, active table.

## Considered options

- **Booking group (`groupId`)** — rejected for now: needs a migration and rules for "edit the group or one booking?" and "one of them has already started".
- **Book what's free, skip the rest** — rejected: the booker would have to check which tables they actually got.
- **Offer only times free on every selected table** (intersection of gaps) — rejected: simpler to let the booker pick any time in the day's hours and report unavailable tables on Забронювати.
- **Table multi-select inside the Add modal** — rejected in favour of selecting cards, which works better on phones.
- **Per-booking action buttons on cards, or a per-table modal with approve/delete** — rejected: cluttered cards; actions on tables go to the panel, editing to the pencil.

## Implementation notes

- `createBookings` locks every selected table in one `SELECT … WHERE id = ANY(…) ORDER BY id FOR UPDATE` (fixed order: no deadlock between overlapping requests), loads the `ClubDay` once and the blocking bookings of all tables in one query, runs the per-table `checkBooking` (rule 7 for members only, decision 24), then `createMany`. Single-table create and edit use the same lock helper with one table.
- Write errors carry the table, so messages read "<table>: <reason>".
- Bulk approve and delete take table ids and a date and act on the rows matching each role's rule (`canApprove`, `canDelete`) as one `updateMany` / `deleteMany`. They report how many bookings they changed («Видалено 3 бронювання»), not "3 of 4": the panel has no counts to compare with (decision 13).
- The edit modal's Save sends every changed and every deleted booking of the table in one request.
- Members' booking modal no longer needs per-table gaps: it offers the day's hours in `SLOT_STEP_MINUTES` steps.

## Consequences

- `DOMAIN.md` → Booking checks: rule 7 (no overlap) applies to members only; add the Overlap flag to "Derived statuses and flags" and to the Needs attention definition.
- `checkBooking` / `checkEdit` take the actor and skip rule 7 for admins; the table lock stays (members' checks still need it).
- The day view, calendar busy counts and Needs attention need the overlap flag from each day's blocking bookings (already loaded per table).

## Open questions

None.
