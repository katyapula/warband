# The booking window is 62 days

_Decided and built 2026-12-28 on `booking-window-62-days`._

Bookings can start, and days can be activated, up to 62 days from today (was 30), so that two full months are always reachable.

## Decisions

1. **62 days by default**, the longest two consecutive months. The default lives in code (`src/shared/config`); `BOOKING_WINDOW_DAYS` still overrides it.
2. **Still a rolling number of days**, the same for members and admins.
3. **Days are still activated one by one** (ADR 0002). A longer window only lets admins activate further ahead; bulk activation stays a next-version idea in `PRODUCT.md`.

## Considered options

- **Only set the environment variable in Vercel**: rejected, the rule would be invisible in the repo and differ between environments.
- **Calendar months** ("to the end of next month"): rejected, it needs new date logic and the reachable range would jump on the 1st.
