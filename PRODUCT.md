# Product

<!-- impeccable:product-schema 1 -->

## Platform

web (also packaged as an Android APK with Capacitor)

## Users and jobs

- **Admin (exactly one):** the wholesale supplier. Early morning at the sabzi mandi, phone in one hand, buying while bargaining; later in the shop, billing salesmen and printing the rate list.
- **Salesmen (many):** customers of the admin with their own shops. They send a list of sabzi they need, then check invoices, due dates and balance. They never see mandi costs or percentages.

## What it does

- Orders from salesmen become one buying list; purchases feed the daily rate list and invoices.
- Invoices carry a due date (default days from settings) and per-kg / per-gaddi rates whatever unit was bought.
- Recent mandi prices (7 days) support bargaining.
- Khata balance = opening balance + sent invoices - payments.

## Constraints

- Offline first: every screen works with no internet and syncs later. Saving is never blocked by the network.
- Mandi cost, percentages and profit never reach a salesman's phone, a receipt, a print or a share image.
- Urdu and English, one at a time, real right-to-left layout in Urdu.
- Main phones are small Android devices. Touch targets at least 44 px, WCAG AA contrast.
- Terms: sabzi, mandi, khata, dhari (5 kg), mann (40 kg), bori (weight varies), gaddi.
- Existing app icon and the receipt's forest green / sage look are kept brand assets.
