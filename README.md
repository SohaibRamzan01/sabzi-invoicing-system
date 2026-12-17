# Sabzi Wholesale

A vegetable supplier and their shop customers can keep orders, mandi buying, bills, payments and khata together. The app works in English and Urdu on a phone or computer, and as an Android APK. Salesmen only see their own orders, bills and balance. Buying costs and profit stay with the owner.

## Daily use

**Owner:** Sign in while online once on each phone. Set your business name and WhatsApp number in Settings. Add your sabzi, shop customers and their opening balances. Create each salesman's username and password. Accept incoming orders, use the mandi list for buying, enter purchases, check rates, and make and send bills with a payment date. Record money when it arrives. Check Alerts and the saved-work list in Settings each day.

**Salesman:** Ask the owner for a username and password. Sign in once with internet so the phone can load your shop and sabzi list. Home shows your balance and next payment date. Choose New order, tap sabzi, adjust quantities and units, add a note and send. Your unfinished choices stay in this browser tab until you send. Repeat last order saves typing. You can change or cancel an order while it says Sent. Check bills and their payment dates, save or share a receipt, and read your khata in Account.

When internet is unavailable, changes stay on this phone and send later. Check the sync message before changing phones or signing out. A saved order has not necessarily reached the owner yet; use Tell on WhatsApp when needed. Read any refused changes in Settings or Account and ask the owner to help correct them.

## One-time online setup

You will need a computer, Node.js 22 or newer, the project files and a free Supabase account. A person who is comfortable running commands can help with this section.

1. In Supabase, create a **free project**. Keep its database password somewhere private. Wait for the project to finish starting.
2. Open a terminal in this project folder. Install the project's packages once with `npm ci`. Then run these commands, replacing `<ref>` with the project reference shown in the Supabase project settings (or its dashboard address):

   ```sh
   npx supabase login
   npx supabase link --project-ref <ref>
   npx supabase db push --remote
   npx supabase functions deploy manage-salesman
   npx supabase functions deploy owner-login
   ```

   Log in when prompted and enter the database password when asked. These commands create the tables, access rules and the function used to manage salesman logins, and let the owner sign in by username. Do not remove the function's sign-in checks.
3. In Supabase **Authentication**, turn off public sign ups (the option to allow new users to sign up). Only the owner should create salesman accounts through this app.
4. In **Authentication > Users**, create the owner's user with a real email and a strong password. Confirm the email when creating the user, or complete its confirmation before signing in.
5. Open `supabase/migrations/20261217000002_security.sql`. At the very end is the **First admin bootstrap** SQL. Copy the SQL below into Supabase **SQL Editor**, replace the email with the exact email you just used, and run it once:

   ```sql
   insert into public.profiles (id, role, username, display_name)
   select id, 'admin', 'admin', 'Admin'
   from auth.users where email = 'owner@example.com';
   ```

   Check that one owner profile was added. The app supports exactly one owner. Use the owner's email, or the username in that profile, with the password. Change either one later in **Settings > Change username or password**, at the top of Settings.
6. From the Supabase project settings, copy the **Project URL** and **publishable key**. Copy `.env.example` to `.env.local` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Restart the app after changing these values.
7. For APK builds, open the GitHub repository's **Settings > Secrets and variables > Actions > Variables** and you can add those same two names as repository variables to point the build at another Supabase project. Without them, the build uses this shop's project address and publishable key from the workflow file.
8. Open the app, sign in as owner with internet, enter the business details and add the salesmen. Give each salesman only their own login.

The publishable key is intended to be included in the app; the database access rules protect each account. **Never put a Supabase secret key or service-role key in a `VITE_` variable, the app, screenshots, messages or the repository.** Keep the database password, owner password, access tokens and secret keys private. The salesman-management function uses its server-side credentials; they do not belong in the web build.

Free Supabase projects can pause after inactivity. If the online service stops after a quiet period, check the Supabase dashboard and resume the project. Saved local work stays on the phone while it waits.

## Local development without Supabase

Use Node.js 22 or newer. Run `npm ci` once. Start two terminals in this folder:

```sh
npm run dev:server
```

```sh
npm run dev:local
```

The local server uses port 8787. Open the Vite address printed in the second terminal. The `devlocal` mode uses `.env.devlocal`; it should contain `VITE_DEV_REMOTE_URL=http://127.0.0.1:8787`. If that file is missing, create it with that line.

Demo logins printed by `scripts/dev-server.mjs`:

| Account | Username | Password |
| --- | --- | --- |
| Owner | admin | admin1234 |
| Salesman | ali | ali12345 |

These accounts are for local practice only. The local server keeps its data in memory and resets when restarted. Stop both terminals with Ctrl+C when finished. For your real Supabase project, use `.env.local` and `npm run dev` instead.

## Checks and web build

```sh
npx vitest run
npx oxlint src
npm run build
```

The tests check prices, units, ledger balances, translations, access rules and offline sync. Database tests use a local in-memory database, not your Supabase project. `npm run preview` opens the finished web build for checking.

## Android APK

Every push to `main` runs tests and lint, builds the web app for the shop's Supabase project, then builds and publishes `SabziWholesale.apk` in the GitHub release. You can also start **Build Android APK** from the repository's **Actions** page. If a check fails, no new APK is published. Each APK gets a higher version number, so phones install it as an update and keep their saved work.

### Signing key

Every APK is signed with the same release key, which is what lets phones update the app. The key is not in this repository. It is stored as four repository secrets under **Settings > Secrets and variables > Actions > Secrets**: `ANDROID_KEYSTORE_BASE64` (the `.jks` file in base64), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD`. Without them the build stops instead of publishing an APK that cannot update. Keep a private backup of the key file and its password outside GitHub: if the key is lost, installed apps can no longer be updated and must be uninstalled first.

For a local APK build, install Java 21 and the Android SDK, set the two environment values, then run:

```sh
npm run build
npx cap sync android
```

On Windows, run `android\gradlew.bat -p android assembleDebug`. On macOS/Linux, run `cd android` then `./gradlew assembleDebug`. The APK is in `android/app/build/outputs/apk/debug/app-debug.apk`.

## Keep a backup

Check that saved work has synced before clearing browser data, uninstalling the APK, changing phones or resetting a device. Unsent work exists only on that phone. If you sign out with waiting work, use the same account on the same phone to send it later. Keep regular database exports from Supabase in a private backup location, and check that you can restore them. Saved receipt images are useful copies for customers, but they do not replace a complete khata backup.
