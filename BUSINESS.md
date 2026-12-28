# Wrenchtron: product and business plan

**Status:** rewritten December 2026. Replaces the August 2026 plan (in git history).
**Where it stands:** no users beyond the owner, no revenue, no checkout.

## In one line

Know what's due on everything you own. Wrenchtron is the oil-change sticker on the windshield, for every service on every machine in the household.

## Who it's for

**A household that keeps several machines running:** a truck, a mower, a side-by-side, a snowblower. One person usually does the work, or makes sure it gets done. They remember the truck. They forget the mower.

When a choice helps this household and hurts someone else, the household wins.

**Fleets are welcome, not the target.** A garage with 80 vans works, because a fleet and a household are the same thing in the code (see `GARAGES.md`). The van guides stay up for people who search for them, with one link from the home page. We don't build fleet-only features or go looking for fleet customers until one asks and would pay.

## What it has to do well

1. **Say what's next.** Every vehicle has one sticker, and it's right.
2. **Be right with little effort.** A service log takes seconds, and the odometer can be updated without logging work. A miles-based sticker is only as good as its last reading.
3. **Speak up in time.** The sticker only works if it's seen.
4. **Keep the proof.** Photos, receipts and a history you can export and hand to a buyer.

If a feature doesn't help one of these, it waits.

## Price

**Today: free for up to 10 active vehicles.** No household feature is held back. More than 10 is arranged by email and set by hand; there's no checkout.

**Why not charge for the second vehicle,** as the old plan said? The product is about having several machines. A one-vehicle limit hides the thing we want people to try, and with no users there's nothing to protect yet. Learning whether people come back is worth more now than a few early subscriptions.

**What we might charge for later:** reminders that arrive on their own, by email or push. They're the most valuable part and the part that costs money to run. $34.99 a year is the working guess, carried over from the old plan and not tested. Adding vehicles, logging work and exporting your data stay free.

The catch: at 10 free vehicles almost no household will ever hit the limit. Until reminders are a paid feature, this is a free product.

## What to do next, in order

1. **Get five households using it** who aren't us. Ask people who own several machines, and watch them add the first two.
2. **See if they come back.** The test: at least three of the five log a second service, or update an odometer, 60 days in without being asked.
3. **Build reminders that arrive on their own.** "Add to calendar" is the stopgap: it's a copy of the dates, so it goes stale when work is logged. The real version is a weekly email, which needs Firebase's paid plan, a scheduled function and an email provider.
4. **Then try charging** for those reminders.
5. **Then consider ads.**

If step 2 fails, fix the product before doing 3, 4 or 5.

## Ads, when it's time

Not before people come back unprompted and someone has paid. The old plan's rules still hold:

- One promise, one page, one button. Aim at people with several machines, not "track your car".
- $1,500 cap on the first test.
- Decide the stopping point before spending. At $34.99 a year, paying more than about $20 to win a customer is hard to earn back; stop above $35.

Angles worth trying: "Truck, mower, side-by-side: what's late?", "You don't forget the truck. You forget the mower.", and "Sell it with a service history".

## What we aren't

- Fleet management software (Fleetio, Samsara)
- A fuel or mileage tracker (Drivvo, Fuelio)
- A hardware or sensor product
- Funded by ads inside the app, or by selling data

## utvtron

An experiment and blog material, not a product. It shares this data, so changes to the data need both apps. The hardware bundle stays archived (`../utvtron/docs/archive/BUNDLE.md`).

## Before taking money

- An LLC, and terms a lawyer has read (`docs/TERMS-DRAFT.md`)
- A checkout, and a way to cancel without emailing anyone
- A price on the home page

## Open questions

- Is a household one bill, or one per person? Leaning towards one per garage.
- Email or push first? Leaning towards email: it needs no permission prompt and works without installing the app.
