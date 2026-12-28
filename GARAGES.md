# Garages

One product, one shape of data. A household with two cars and a delivery company with 80 vans are both a **garage**: vehicles, their history, and the people who can see them. The code never asks which kind it is. A garage with more vehicles, sites or people simply shows more.

It's stored under `fleets/`, the collection's original name. Renaming it would have meant moving live data for nothing.

## Data

```
fleets/{garageId}                  name, ownerUid, sites [{id, name}], plan?, vehicleIds [active vehicles]
  members/{uid}                    role: owner | manager | tech (shown as "Member"), email, displayName
  invites/{email}                  role, invitedBy
  vehicles/{vehicleId}             the vehicle, its schedule, status, serviceSummary, intervalSummary, lastVisit
    maintenanceLogs/{logId}        one service; services logged together share a visitId
users/{uid}/fleetMemberships/{garageId}    how the app finds a user's garages
users/{uid}/vehicles/{vehicleId}/rideSessions/…    utvtron's ride history (still here)
users/{uid}/vehicles/…             the old household location: read-only once moved
```

- A person's **own garage** has the id of their uid. Garages made with "New garage" get a random id.
- **`vehicleIds`** is what the plan limit counts. Rules can't count documents, so adding, archiving or restoring a vehicle updates this list in the same batch.

## Scaling rules

- **A list never reads logs.** Every vehicle carries its latest log per service (`serviceSummary`, and `intervalSummary` for services tracked by name) and its last visit. They are written in the same batch as a log and rebuilt from that vehicle's logs on edit or delete. Seven vehicles or seven hundred cost one listener.
- Full history loads only on a vehicle's own page (`useVehicleLogs`).
- `src/utils/due.ts` is the only place that works out what's due, so cards, table, Due page and vehicle page agree.
- Long lists draw a page at a time (`VehicleTable`, `ShowMore`).

## Moving a household garage

`src/lib/firebase/moveGarage.ts`, run once by `GarageProvider` at the first sign-in after the change:

1. Create `fleets/{uid}` and the membership pointer, marked `moving`. From then on the rules make the old copy read-only.
2. Copy each vehicle's logs, check the count, then write the vehicle with its summary. Ids don't change. Vehicles already copied are skipped, so an interruption picks up where it stopped.
3. Check every vehicle arrived, then clear `moving`.

Nothing is deleted. Old photos stay where they were in Storage; the logs keep their links.

**utvtron** shares this data. It looks for the pointer `users/{uid}/fleetMemberships/{uid}`: finished means use `fleets/{uid}/vehicles`, otherwise the old path. Deploy utvtron first.

## Who can do what

Enforced by `firestore.rules` and `storage.rules`, tested in `rules-tests/`.

| | Member | Manager | Owner |
|---|---|---|---|
| See vehicles and history, log work, change status | ✓ | ✓ | ✓ |
| Fix or delete a log | own, same day | ✓ | ✓ |
| Add, edit, archive, delete vehicles; schedules; name and sites | | ✓ | ✓ |
| Invite and remove people | members | members | ✓ |

Invites are keyed by email. The link (`/join?g=…`) only works for someone signed in with that verified address.

## Plans

A garage holds 10 active vehicles free (`FREE_VEHICLE_LIMIT` in `src/utils/plan.ts`, and `vehicleLimit` in `firestore.rules`: change both). To raise it for a customer, set `plan: { status: "active", vanLimit, paidThrough }` on the garage in the Firebase console; clients can't write `plan`. There is no checkout. If a plan lapses nothing is hidden or removed; vehicles just can't be added. A household that already had more than 10 keeps them all.

## Not built

- The weekly "what's due" email (needs the Blaze plan, a scheduled function and an email provider). Until then "Add to calendar" hands the dates to the phone's calendar (`src/utils/calendar.ts`); it's a copy, so it doesn't move when work is logged.
- Billing. Terms are a draft in `docs/TERMS-DRAFT.md`.
- Transferring ownership.
