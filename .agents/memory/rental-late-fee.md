---
name: rental late-fee freezing
description: How accrued late fees behave across the rental lifecycle.
---
- Late fee = max(0, floor((now-due)/day) - GRACE) * RATE * totalAmount, capped at replacementValue (when >0). due date = booking.endDate.
- **Rule:** once status === "returned", the fee STOPS accruing and is computed as of returnedAt (not live now). Finalized on owner confirm-return into bookings.lateFee.
- **Why:** the renter is no longer in possession, so the lister-side (listings serializer activeBooking summary) and renter-side (bookings serializer) must show the same frozen number — they previously diverged (lister kept accruing).
- **How to apply:** Any serializer computing activeBooking/booking lateFee must pass now = returnedAt when status is "returned".
