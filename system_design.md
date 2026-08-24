# Ticket Booking System - System Design Architecture Write-Up

## Executive Summary
This document outlines the system architecture for high-concurrency ticket booking platforms (such as MakeMyTrip or BookMyShow). The architecture guarantees seat lock atomicity during high-demand surges, manages automated seat hold TTL release, orchestrates waitlist auto-assignments upon cancellation, and delivers real-time seat visual grid updates across all active sessions.

---

## 1. Seat Hold TTL & Auto-Release Mechanism

In high-demand ticket sales (e.g., concert tours or blockbuster movies), inventory management requires placing temporary holds on seats while users complete payment.

### Implementation Architecture
1. **Hold Provisioning**:
   - When a user selects seats, a `HOLD` request updates the `ShowSeat` record's `status` to `HELD`, associates the `heldByUserId`, and calculates `holdExpiresAt = NOW() + HOLD_TTL_MINUTES` (configurable, default 10 minutes).
2. **Background TTL Worker**:
   - A dedicated light background process runs every 5 seconds checking for expired holds:
     ```sql
     SELECT * FROM ShowSeat WHERE status = 'HELD' AND holdExpiresAt < NOW();
     ```
   - For each expired seat, the system checks whether active waitlist subscriptions exist for that specific event and seat category.
   - If no waitlist entries exist, the seat status is updated back to `AVAILABLE`, clearing `heldByUserId` and `holdExpiresAt`.
   - The updated seat states are immediately pushed to all connected clients via Socket.io channels (`event_${eventId}`).

---

## 2. Concurrency Protection for Simultaneous Seat Selection

Simultaneous attempts by multiple users to select the same seat (race conditions) can lead to double-booking if not strictly guarded at the database transaction layer.

### Dual-Layer Concurrency Strategy
1. **Atomic Conditional SQL Updates**:
   - Seat holds execute through conditional database queries ensuring state progression is atomic:
     ```sql
     UPDATE ShowSeat 
     SET status = 'HELD', heldByUserId = :userId, holdExpiresAt = :expiresAt, version = version + 1
     WHERE id = :seatId 
       AND (status = 'AVAILABLE' OR (status = 'HELD' && holdExpiresAt < NOW()));
     ```
   - If the affected row count is `0`, the system rejects the request immediately with HTTP `409 Conflict`, notifying the user that another buyer grabbed the seat milliseconds prior.

2. **Isolated Database Transactions**:
   - Final booking confirmations execute within strict ACID transactions (`prisma.$transaction`).
   - The transaction verifies that the seat status is still `HELD` by the claiming user and that `holdExpiresAt` has not passed before transitioning the seat status to `BOOKED` and creating immutable `Booking` and `BookingSeat` records.

---

## 3. Waitlist Auto-Assignment & Time-Limited Offer Flow

When high-demand shows sell out, customers can subscribe to category-specific waitlists.

```
+------------------+         Booking Cancelled         +-------------------------+
| Confirmed Ticket | --------------------------------> | Seat Released / Held    |
+------------------+                                   +------------+------------+
                                                                    |
                                                       Auto-Offer to Next in Queue
                                                                    v
+------------------+      Offer Expired (5 min)        +-------------------------+
| Next in Waitlist | <-------------------------------- | Email Sent w/ Claim Link|
+------------------+                                   +-------------------------+
```

### Offer Workflow & Time Boundaries
1. **Cancellation Event Trigger**:
   - When a customer cancels a booking, the system inspects the waitlist queue for that event and seat category:
     ```sql
     SELECT * FROM Waitlist WHERE eventId = :eventId AND categoryId = :catId AND status = 'WAITING' ORDER BY queuePosition ASC LIMIT 1;
     ```
2. **Automated Offer Lock**:
   - If a waitlisted user is found, the seat is kept in `HELD` status for that user, and an offer TTL (`WAITLIST_OFFER_TTL_MINUTES`, default 5 minutes) is assigned.
   - The waitlist status changes to `OFFERED`.
3. **Notification & Expiry**:
   - An email is automatically dispatched via Nodemailer containing a unique time-limited claim link.
   - If the waitlisted user fails to claim the offer before expiry, the TTL worker marks the waitlist entry as `EXPIRED` and automatically rolls the offer over to the next person in line.

---

## 4. Seat Map Data Model & Real-Time Status Updates

### Data Model Hierarchy
- `Venue`: Physical location defining `totalRows` x `totalCols` dimensions.
- `SeatCategory`: Pricing tier (e.g., VIP, Premium, Standard) associated with visual hex colors.
- `VenueSeat`: Immutable physical seat coordinates (`rowLabel`, `colNumber`, `seatCode`).
- `ShowSeat`: Show-specific seat instance tracking dynamic status (`AVAILABLE`, `HELD`, `BOOKED`), `heldByUserId`, `holdExpiresAt`, and version counter.

### Real-Time WebSocket Synchronization
- Frontend clients connect to event-scoped Socket.io rooms (`socket.join('event_' + eventId)`).
- Any status change (`HELD`, `RELEASED`, `BOOKED`) immediately emits a broadcast payload:
  ```json
  {
    "eventId": "evt-123",
    "seats": [
      { "id": "seat-A4", "status": "HELD", "heldByUserId": "usr-456" }
    ]
  }
  ```
- All active browser tabs instantly re-render the affected seat grid node without full page reloads, delivering a responsive user experience like MakeMyTrip or BookMyShow.
