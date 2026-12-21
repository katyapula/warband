# Warband

Warband is the booking app for a single wargaming club: members reserve gaming tables, admins approve bookings and run the club's schedule.

## People

**Visitor**:
Someone using the app without signing in. Sees bookings as a member does, but must sign in to book.
_Avoid_: Guest, anonymous user

**Member**:
Anyone with an account, admins included. An account is identified by its email and is created on the first Google sign-in.
_Avoid_: User, customer, player

**Admin**:
A member with the admin role: activates days, reviews and edits bookings, books for others, and manages members, tables and club settings.
_Avoid_: Owner, moderator, staff

**Username**:
A member's unique public name, the only profile field other members see.
_Avoid_: Nickname, handle, display name

## Club

**Club**:
The single wargaming club the app serves.
_Avoid_: Venue, location, store

**Active day**:
A date an admin has opened for booking, with its own working hours.
_Avoid_: Open day, session, event

**Inactive day**:
A date the club is not open for booking — every date until an admin activates it, or one an admin deactivated.
_Avoid_: Closed date, holiday, day off

**Working hours**:
The start and end time of an active day; they end by midnight at the latest. Prefilled from the club's default working hours.
_Avoid_: Opening hours, schedule

**Table**:
A physical gaming table that members can book.
_Avoid_: Board, slot, spot

**Inactive table**:
A table withdrawn from booking that keeps its booking history.
_Avoid_: Deleted table, archived table

## Bookings

**Booking**:
A reservation of one table for a time range on a single date, made by a member for themselves or by an admin for themselves, a member or a walk-in.
_Avoid_: Reservation, order, slot

**Walk-in**:
A person without an account whom an admin books a table for, identified only by the name and optional contact the admin types.
_Avoid_: Guest, non-member, customer

**Walk-in booking**:
A booking an admin creates for a walk-in; it belongs to no member and is approved from the start.
_Avoid_: Manual booking, phone booking, admin booking

**Whole day**:
A shortcut in the booking modal that fills in the day's working hours. The result is an ordinary booking, not a separate kind.
_Avoid_: Full-day, all-day, whole-day booking

**Booking window**:
How far ahead a booking may start and a day may be activated.
_Avoid_: Horizon, lead time

**Pending**:
A booking awaiting an admin's decision — every new member booking.

**Approved**:
A booking an admin has accepted.
_Avoid_: Confirmed, accepted

**Cancelled**:
A booking withdrawn before 2026-12-05, when Cancel was replaced by Delete. Nothing sets it now; old rows still show it.
_Avoid_: Deleted, removed, rejected, declined

**Delete** (a booking):
Remove a booking for good, after a confirmation modal; nothing is kept. Members: their own pending/approved booking before it starts. Admins: any booking, any time (also how a pending booking is declined).
_Avoid_: Cancel, remove, reject

**Expired**:
A pending booking whose start time passed without an admin decision.
_Avoid_: Stale, timed out

**Completed**:
An approved booking whose end time has passed.
_Avoid_: Finished, done, past booking

**Blocking booking**:
An approved booking, or a pending one that hasn't expired; it prevents members' overlapping bookings on the same table.

**Overlap** (flag):
A blocking booking that overlaps another blocking booking on the same table. Only admins can create one; it is saved and flagged, never refused (ADR 0003).
_Avoid_: Conflict, double booking, clash

**Admin comment**:
A note an admin attaches to a booking (reason for editing, or a conflict), visible to the booker and admins.
_Avoid_: Reason, status note

**Needs attention**:
Bookings an admin must act on: pending bookings, blocking bookings on inactive days, and overlapping bookings, each counted once.
_Avoid_: Queue, inbox

## Views

**Day view**:
The home page: the month calendar (or day strip) to pick a day, and the selected day's tables and bookings.
_Avoid_: Grid, availability page

**Month calendar**:
The month of dates (weeks from Monday) used to pick a day on the day view: beside it on wide screens, behind the Month button on narrow ones. Navigation only.
_Avoid_: Date picker, month view, grid

**Day strip**:
The week-at-a-time row of dates on narrow screens. Admins can also move it back into past days, read-only.
_Avoid_: Date picker, calendar bar

**Selection**:
The table cards a signed-in member or admin has tapped on the day view. The **selection panel** at the bottom acts on all of them: book them for the same time, approve, delete.
_Avoid_: Cart, basket, bulk mode

**Edit modal** (of a table):
What the pencil next to a table card opens (admins): every booking of that table on the day, edited and saved together.
_Avoid_: Booking list, table details

**Busy count**:
The mark on an active day: active tables with at least one booking out of active tables ("5/9"); **Full** when all have one ("9/9", in bold; no word on screen). Counts pending and approved bookings; on past days, every booking that wasn't cancelled.
_Avoid_: Occupancy, load

## Ukrainian UI terms

The app's UI is Ukrainian; code and docs stay English. Use these words on screen.

| Term | On screen |
| --- | --- |
| Visitor | відвідувач |
| Member | учасник (page: Учасники) |
| Admin | адміністратор |
| Username | ім’я користувача |
| Club | клуб |
| Active day / Inactive day | активний день / неактивний день |
| Working hours | робочі години |
| Table / Inactive table | стіл / неактивний стіл |
| Booking | бронювання |
| Walk-in / Walk-in booking | гість / бронювання для гостя |
| Whole day | Увесь день |
| Booking window | вікно бронювання |
| Pending / Approved / Cancelled / Expired / Completed | Очікує / Підтверджено / Скасовано / Протерміновано / Завершено |
| Delete (a booking) | Видалити |
| Overlap | Перетин часу |
| Selection panel: book / approve / delete / delete own | Забронювати / Підтвердити / Видалити / Видалити мої бронювання |
| Blocking booking | (not shown on screen) |
| Admin comment | коментар адміністратора |
| Needs attention | Потребує уваги |
| Month calendar / Day strip | календар / стрічка днів |
| Day view (nav link to Home) | Всі бронювання |
| Busy count, **Full** | 5/9, **9/9** (bold) |

"Гість" is the on-screen word for a walk-in even though English avoids
"Guest": in Ukrainian it is the natural word and doesn't clash with
відвідувач (Visitor).
