# Warband — Product Spec (v1)

## Purpose

Warband is the booking app for a single wargaming club. Admins activate the club
day by day and set each day's working hours. Members sign in and book a
physical gaming table for a time range on an active day; admins approve
bookings, book for members and walk-ins, and manage members, tables and club
details.

## Users

| Role    | Who                       | Can do                                                                 |
| ------- | ------------------------- | ---------------------------------------------------------------------- |
| Visitor | Not signed in             | See club info and bookings on active days as members do: who booked and the status ([ADR 0004](./adr/0004-visitors-see-bookers.md)); can't book until signed in |
| Member  | Signed in with Google     | Everything a visitor can + create and delete own bookings; edit own profile |
| Admin   | Member with the admin role | Everything a member can + activate/deactivate days, approve/edit/delete any booking, book for anyone, manage members, tables and club settings, browse past days |

## Scope (v1)

### Club settings

- One club. `/admin/settings` holds the club's name, location, description
  and the **default working hours** used when a day is activated
  (12:00–20:00 unless changed).
- Booking window, time step and minimum duration are app config, not
  settings (see `DOMAIN.md`).

### Club days

- Every date is **inactive** until an admin activates it. Activating a day sets its
  working hours, prefilled from the defaults and editable. Hours end by
  midnight at the latest.
- Admins can activate, change the hours of, or deactivate any day from today up to
  the end of the booking window. Past days can't be changed.
- Changing hours or deactivating a day never changes bookings:
  - Narrowing a day's hours shows a confirmation listing the bookings that
    fall outside the new hours. They stay as they are; the admin decides
    whether to edit or delete them.
  - Bookings on a day that was deactivated are flagged **⚠ On inactive
    day** (shown to admins and the booker) and counted in **Needs
    attention** until an admin deletes or moves each one.

### Day view (Home)

- Home is the day view, at `/?date=YYYY-MM-DD`; the header's first link,
  **Всі бронювання**, leads there for every role. Days are picked from a
  **month calendar** (weeks start on Monday; navigation only). Dates run
  from today to the end of the booking window; dates outside it are
  greyed out and can't be picked. Admins can also go back into past days
  and months, read-only.
- **Wide screens (≥ 992px):** the month calendar sits on the left, the
  selected day on the right. ‹ › move a month (keeping the day of the
  month, clamped to the viewable range).
- **Narrow screens:** a one-week **day strip** with ‹ › arrows (a week at
  a time) and a **Month** button that expands the month calendar;
  picking a day collapses it back to the week.
- Marks on each day (calendar and strip alike):
  - Active day: the **busy count**, "5/9" = active tables with at least
    one pending or approved booking, out of active tables ("0/9" on an
    open, empty day). When every active table has one: **Full**, "9/9" in
    bold (no word; dropped «Зайнято» 2026-12-20), apart without relying on
    colour. Inactive days are muted, no count.
  - Past days (admins): the count includes every booking that wasn't
    cancelled, so admins see how busy the day was.
  - Days with the viewer's own bookings (members and admins) are
    highlighted: green tint and border plus a folded corner (a shape, not
    colour alone). Admins also see a pending-count badge and ⚠ on inactive days that still have
    bookings.
- Without `date`, members and visitors land on the first active day from
  today; admins land on today. If no day is active, show today with a "no
  days open for booking yet" message. The calendar opens on that day's
  month.
- A compact club header (name, location) sits above the calendar; the
  description lives on `/about`.
- The day lists the active tables, each with its bookings in time order
  (no per-table timeline bar). Table cards carry no buttons
  ([ADR 0003](./adr/0003-multi-table-booking.md)): signed-in members and
  admins **select** cards by tapping them (tap again to deselect; a ✓ and
  an outline mark the selected ones), and a **panel at the bottom** of the
  page acts on every selected table. Switching the day clears the
  selection. Panel buttons are always enabled; the server says what
  happened ("Підтверджено 2 бронювання", "Немає бронювань…"). What each
  role sees and can do:

**Visitor**
- Active day: the same bookings members see: who booked (username, or the
  walk-in's name with «Гість») and the status (Очікує / Підтверджено). No
  selection, no buttons. On days members can
  book, a line «Увійдіть, щоб забронювати стіл.» links to sign-in.
- Inactive day: "Sorry, Warband is chilling today, see you next time".

**Member**
- Active day: tables with who booked (username, or walk-in name with
  «Гість») and each booking's Pending/Approved tag. Own bookings carry
  «Ви» and, if set, the note and admin comment.
- Selection on active days from today to the end of the window. Panel:
  **Забронювати** (booking modal for the selected tables) and **Видалити
  мої бронювання** (their own pending/approved bookings on those tables that
  haven't started, after a confirmation). To change a booking, a member
  deletes it and books again; My bookings also deletes one at a time.
- Inactive day: the "chilling" message, plus the member's own bookings on
  that day (if the day was deactivated after they booked); no selection.

**Admin**
- Day header: **Activate** with default hours (editable) on an inactive
  day; **Edit hours** and **Deactivate** on an active day.
- Selection on any day. Panel: **Забронювати** (only possible on active days
  from today to the end of the window), **Підтвердити** (every pending, not
  expired booking on the selected tables), **Видалити** (danger: every
  booking on the selected tables that day, any state, after a
  confirmation; also how an admin declines pending bookings).
- A **pencil** button to the right of each card (always there) opens the
  table's **edit modal**: every booking of that table on the day, one after
  another, each with the booker's card (member profile, or walk-in name
  and contact) and its form (table, date, time, note, admin comment), plus
  **Видалити** to mark that one booking for deletion. One **Зберегти**
  saves all of it, all or none; **Скасувати** drops the changes. Bookings
  that can't be edited any more (started, expired, completed, cancelled)
  only take the admin comment. «Бронювань немає» when the table is empty.
- Flagged bookings show ⚠ On inactive day or **Перетин часу**.
- An inactive day that still has bookings shows its tables and bookings to
  admins so they can deal with them.
- Past days: no booking; the edit modal only takes admin comments; the
  panel can still delete.

### Booking

- A booking is for one table on one date, with a start and end time
  within the day's working hours. The modal has a **Whole day** button
  that fills in the day's opening and closing time; the result is an
  ordinary booking.
- **Several tables at once** ([ADR 0003](./adr/0003-multi-table-booking.md)):
  Забронювати books every selected table for the same date and time, all
  or none. It makes one ordinary booking per table; afterwards they are
  independent (no group). The modal offers any time within the day's
  hours; if a table fails a check, nothing is booked and the message names
  that table ("Стіл 3: цей стіл уже заброньовано…"). No cap on tables.
- Rules (for creating, and for edits that change table, date or time):
  - Day is active.
  - Start and end lie within the day's current hours.
  - 30-minute steps, minimum 1 hour (configurable).
  - Within the booking window (today → +62 days, about two months), for everyone.
  - Table is active.
  - Members: no overlap with any blocking booking on the same table (first
    come, first served). Admins may overlap: the booking is saved and both
    bookings show **Перетин часу** (to admins and the bookers) until an
    admin moves or deletes one.
- Optional free-text note (e.g. game system, number of players).
- Members' own bookings start as `PENDING`. Bookings created by an admin —
  for themselves, a member or a walk-in — start as `APPROVED`.
- No per-member limit on upcoming bookings in v1.

### Booking modal (admin Забронювати)

- For the selected tables on the day shown (no table or date field).
- Starts with a switcher: **Для іншого** (default; the Booker field
  below) or **Для себе** (no Booker field; the booking is the admin's own,
  approved at once). Editing happens in the table's edit modal (pencil).
- **Booker** field with autocomplete over members (username, full name).
  Picking a member links the booking to them.
- Typing a name that isn't a member makes a **walk-in booking** (name +
  optional contact).
- Start/end time (or **Whole day**); note.
- Members' modal has no Booker field: they always book for themselves.

### Booking lifecycle

```
PENDING ──approve──▶ APPROVED
   │                    │
   └──delete──▶ (gone) ◀──delete──┘
```

- There is no Cancel (dropped 2026-12-05): **Delete** removes a booking
  for good, with a confirmation modal. Nothing is kept, so a deleted
  booking also disappears from the booker's My bookings.
- Members can delete their own `PENDING`/`APPROVED` bookings until they
  start. Members can't edit bookings.
- Admins can approve `PENDING`, edit any `PENDING`/`APPROVED` booking
  until it starts, and delete any booking in any state at any time. There
  is no separate reject: an admin declines a pending booking by deleting
  it (the member isn't told why). Admin edits keep the status.
  The member of a booking can't be changed by an edit.
- `CANCELLED` remains only for bookings cancelled before 2026-12-05;
  nothing sets it now.
- Two statuses are derived from time, not set by anyone
  ([ADR 0001](./adr/0001-derived-completed-and-expired-statuses.md)):
  - **Expired**: still pending when its start time arrives. Stops blocking.
  - **Completed**: approved and its end time has passed.
- **Admin comment**: one free-text comment per booking, which admins can
  set at any time (when editing, explaining a
  conflict…). Visible to the booker and admins only. No change history.
- Completed, expired and cancelled bookings are read-only.

### Needs attention

- Admin nav item **Needs attention (N)**: N = the number of bookings, from
  today onward, that are pending (not expired), blocking on an inactive
  day, or overlapping (Перетин часу) (each booking counted once). Clicking it jumps to the next day that
  has one. There is no separate approval queue page.

### Members

- Accounts are identified by **email** only. The first Google sign-in
  creates the account; later sign-ins with the same email reuse it.
- Profile (`/profile`, own; admins can edit anyone's):

  | Field         | Required | Visible to              | Notes                                   |
  | ------------- | -------- | ----------------------- | --------------------------------------- |
  | Username      | Yes      | Everyone (visitors too) | Unique; prefilled from Google; shown on the day view |
  | Email         | Yes      | Member, admins          | Sign-in key; can't be changed           |
  | Full name     | No       | Member, admins          |                                         |
  | Phone         | No       | Member, admins          |                                         |
  | Telegram      | No       | Member, admins          |                                         |
  | Admin notes   | No       | Admins only             | Written by admins                       |

- Members don't see other members' profiles; only usernames on bookings.

### Admins and roles

- `/admin/members` lists members and admins (searchable). Admins can edit
  profiles (not email) and change a member's role to admin or back.
- Emails in `ADMIN_EMAILS` are always admins and can't be demoted (a
  recovery path). Nobody can demote themselves.
- No adding, deleting or blocking members in v1; people join by signing in.

### Past bookings

- Admins see past days by moving the calendar (or day strip) back; they're read-only
  apart from the admin comment. There is no separate archive page.
- Members see their own past bookings in My bookings.

### Tables

- Admin can create, edit and deactivate tables.
- A table has a name, optional description/size, and an active flag.
- Deactivated tables are hidden from the day view but keep their booking
  history.

### Notifications

- None in v1. Members see status on the day view and in My bookings.

### Language

- Ukrainian only (since 2026-12-05). Text is written in Ukrainian in place;
  no i18n library or translation keys. UI wording for each term is in
  `GLOSSARY.md` → "Ukrainian UI terms". Code, comments and docs stay in English.

## Pages

| Page             | Access  | Purpose                                                    |
| ---------------- | ------- | ---------------------------------------------------------- |
| Home (day view)  | All     | Month calendar (day strip on narrow screens) + tables and bookings for the selected day; role-specific actions |
| About            | All     | Club description and location                              |
| Sign-in          | All     | Google sign-in                                             |
| My bookings      | Member  | Own upcoming and past bookings with status and admin comment; delete |
| Profile          | Member  | Edit own profile                                           |
| Admin: members   | Admin   | List/search members, edit profiles, change roles           |
| Admin: tables    | Admin   | Create/edit/deactivate tables                              |
| Admin: settings  | Admin   | Club info, default working hours                           |

## Out of scope (v1)

- Multiple clubs.
- Email/password sign-in.
- Linking opponents to a booking / "looking for opponent".
- Booking change history.
- Working hours past midnight.
- Recurring/weekly opening schedules (days are activated one by one).
- Notifications (email, Telegram).
- Per-member booking limits.
- Adding, deleting or blocking members.
- Migration of data from the previous version (fresh database).
- Translations.

## Next version ideas

- **Regulars and member linking** — needs brainstorming: admins creating
  accounts by email before first sign-in ("Save this as a member" in the
  booking modal), autocomplete over past walk-ins, merging walk-ins into
  members, members who never sign in.
- **Member edit** of own bookings (back to Pending).
- **Clear a table** for a day in one action.
- **Archive page**: paginated, filterable list of past bookings.
- **"Outside working hours" flag** on bookings left outside narrowed hours.
- **Whole-day bookings** stored as the full date, independent of hours.
- **Free time per table** ("Free: 16:00–20:00") if members miss the
  removed timeline bar.
- **More profile fields** (date of birth, member notes); richer contact
  info for walk-ins and members.
- **Activating days in bulk** (e.g. "activate every Sat in December"),
  likely by selecting days in the month calendar.
- **Blocking / removing members.**
- **Notifications** — Telegram is the likely first channel.

## Open questions

_None at the moment._
