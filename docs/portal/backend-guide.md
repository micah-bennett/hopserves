# Backend guide (for the person running HOP, not an engineer)

Step-by-step instructions for the things you do in the Vercel and Neon dashboards. An agent
should point you here rather than explain it in chat. Phase 6 of the rebuild finishes this guide
for the four Portal apps. Until then, only the landing site section applies.

## What runs where

- **One Neon database** holds everything: contact-form inquiries and, once built, all Portal
  accounts, requests and jobs.
- **Six Vercel projects** come from the same GitHub repo and the same `main` branch. Each one
  builds a different folder:

  | Vercel project | Folder ("Root Directory") | What it is |
  |---|---|---|
  | `theconcierge` | `apps/site` | Public landing site |
  | `hop-client` | `apps/staff` | HOP Client |
  | `hop-console` | `apps/console` | Concierge Console (created in Phase 6) |
  | `hop-rep` | `apps/rep` | Concierge Rep App (created in Phase 6) |
  | `hop-facility` | `apps/facility` | Facility View (created in Phase 6) |
  | `concierge_account` | `apps/concierge` | Concierge Portal for individual customers (added in v2.1, 2026-11) |

- The old `theconcierge-staff` project (ConciergeHub, on the `staff-portal` branch) is being
  retired. Leave it alone until Phase 6 says to delete it.

## ⚠️ Required right after the 2026-10 rebuild merges: point the landing site at its new folder

The landing site moved from the top of the repo into `apps/site`. Until you do this, the next
deploy of `theconcierge` will fail.

1. Vercel → `theconcierge` project → **Settings → Build and Deployment**.
2. **Root Directory**: click Edit, choose `apps/site`, and Save. Leave "Include files outside the
   root directory" **on**.
3. **Framework Preset** stays **Vite**. Build command and output directory stay on their defaults
   (`npm run build`, `dist`).
4. **Settings → Environment Variables**. Keep `DATABASE_URL`, `RESEND_API_KEY` and
   `NOTIFY_EMAIL`, and add these four (Production + Preview), even before the apps exist:
   - `VITE_STAFF_URL`
   - `VITE_CONSOLE_URL`
   - `VITE_REP_URL`
   - `VITE_FACILITY_URL`

   Leave a value blank and that card on `/portal` shows "Coming soon". Fill them in once the
   apps are live.
5. Env vars only for the removed old system can be deleted once you're happy:
   - `SESSION_HASH_SECRET` on this project (the Portal apps get their own)
   - `GOOGLE_*` OAuth values
   - `ANTHROPIC_API_KEY`
6. **Deployments → Redeploy** the latest `main` deployment. Then open `/`, `/portal` and
   `/contact`, and send a test message through the contact form.

## ⚠️ v2.1 (2026-11): Concierge Portal, Healthcare / Organizations / Concierge, instant requests

Do these **in this order**. Step 1 must happen before the code reaches `main`, because the new code
writes a new database column; without it, new requests and the Facility View would fail.

1. ✅ Done 2026-11-01. **Update the database** (see "Database updates" below): `npm run db:migrate`. It adds the
   `customer` account type, the `portal_customer_profiles` table and a `channel` column on
   requests. Safe to run twice; nothing is deleted.
2. **Merge the code to `main`** (all projects redeploy).
3. **Create the sixth Vercel project** for the Concierge Portal: Vercel → Add New → Project →
   import the same repo → name it `concierge_account` → **Root Directory** `apps/concierge` (leave
   "Include files outside the root directory" on) → Framework **Next.js**. Before the first
   deploy, add its settings: `DATABASE_URL`, `SESSION_HASH_SECRET` (the same value as the other
   apps), `RESEND_API_KEY`, and `APP_URL` = its own address (for example
   `https://concierge.hopserves.com`). Deploy.
4. **Tell the site where it is**: add `VITE_CONCIERGE_URL` = that address to the site
   (`hop_services`). (`CONCIERGE_URL` on the other apps is no longer needed since each app has its
   own accounts; leaving it set does no harm.)
   Redeploy each one. Until `VITE_CONCIERGE_URL` is set, the site shows the Concierge Portal as
   "Coming soon"; the no-account instant request form at `/request` works either way.
5. **Check that customer data stays separate** (read-only, safe on the live database):
   ```bash
   DATABASE_URL="postgres://…" npm run hop:check-separation
   ```
   Every line should say PASS. Run it again any time, for example before a hospital review.

Instant requests from the public site land in the Concierge Console queue as "Instant request" and
also email `NOTIFY_EMAIL` on the site project (info@hopserves.com when it's not set). Payment: the forms never take a full card number.
They take the method, the cardholder name and the last 4 digits, and the team calls to take
payment. A real card checkout (for example Stripe) is not set up yet.

## Database updates

From the repo folder on your computer, with the database address set:

```bash
export DATABASE_URL="postgres://…"   # Neon → your project → Connection string
npm run db:migrate
```

It's always safe to run twice: it only adds things, and it never deletes tables or data.

**Status:** applied to the live database on 2026-10-17 (it added the `portal_` tables and
`hop_inquiries`; the old tables were not touched).

**v2.1 status:** applied to the live database on 2026-11-01 (role `customer`,
`portal_customer_profiles`, `portal_requests.channel`; all 109 existing requests became
`organization`, 275 accounts untouched). `npm run hop:check-separation` passed right after.

## v2.2 (2026-11): emailed sign-in codes

Every sign-in and every new sign-up now asks for a 6-digit code that HOP emails to the account.
1. ✅ Done 2026-11-25. **Database update**: `npm run db:migrate` (adds `portal_login_codes` and
   `portal_users.email_verified_at`; nothing deleted).
2. **Email must work, or nobody can sign in.** Every Portal app needs `RESEND_API_KEY`, and in
   resend.com → Domains, `hopserves.com` must show **Verified**. If emails stop, people see
   "We couldn't send your sign-in code" and can't get in.
3. The `@demo.hop` demo accounts can't receive email, so they can no longer sign in. Test with
   real addresses instead.

## v2.3 (2026-11): private proof photos and signatures

Rep photos and signatures are now stored inside the database and only shown to people signed in
who are allowed to see that job. There are no public links any more.
1. ✅ Done 2026-11-25. **Database update**: `npm run db:migrate` (adds `portal_proof_files`).
2. If `hop-rep` has a `BLOB_READ_WRITE_TOKEN` setting, delete it; nothing uses it now.

## v2.4 (2026-11): how long people stay signed in

Sign-ins now last 12 hours, and closing the browser signs you out. On HOP Client, the Concierge
Portal and the Rep App people can tick "Keep me signed in on this device" for 30 days. Console and
Facility View never stay signed in that long, and sign out after 30 minutes without use.
1. ✅ Done 2026-11-25. **Database update, before the new code goes live**: `npm run db:migrate` (adds
   `portal_sessions.last_seen_at` and `portal_login_codes.remember`; nothing deleted). If the
   code deploys first, nobody can sign in until the update runs.
2. Nothing else to set. Anyone already signed in to Console or Facility View is signed out after 30
   minutes without use; everyone else keeps their current session until it runs out.

## v2.5 (2026-12): wellness privacy, finished weeks only

Facility View and the HOP Client unit pulse now show only finished Monday to Sunday weeks, and each
week is saved once and never recalculated. Before, the numbers updated live, so a manager watching
them could work out one person's answer from how they moved when that person checked in.
1. ✅ Done 2026-12-27. **Database update**: `npm run db:migrate` (adds `portal_wellness_weeks`; nothing deleted). Until
   it runs, everything still works and still shows finished weeks only, but the weeks aren't saved,
   so a later sharing opt-out can still change a past week's number.
2. **Retention** `[CONFIRM the period with counsel]`: check-ins older than 13 months can be deleted
   with `npm run hop:purge-old-wellness` (with `DATABASE_URL` set). On its own it only shows what it
   would delete. To delete, add `CONFIRM_PURGE_WELLNESS=1`. That deletion is permanent. Run it once a
   month, or ask for it to be automated once the period is agreed.

## Where notifications go (2026-11)

Every HOP notification goes to **info@hopserves.com**: the public site's contact form and instant
requests, and (new) an email for every request made in HOP Client, the Concierge Portal, the Rep
App's safety button, Facility View unit support and reward redemptions. Replies to HOP's emails
land there too. Sign-in codes and password resets come from no-reply and can't be answered.

Every customer request email's subject starts with **HOP REQUESTS** (for example
`HOP REQUESTS · New Concierge Portal request · Jane Doe`, or `HOP REQUESTS · Urgent · …`), so a
Gmail filter on `subject:"HOP REQUESTS"` catches all of them. Contact-form messages keep their own
subject (`New HOP Inquiry — …`).
1. In Vercel → `hop_services` (the public site) → Settings → Environment Variables: if
   `NOTIFY_EMAIL` is there with another address, change it to `info@hopserves.com` or delete it,
   then redeploy. A value there wins over the built-in address.
2. The Portal apps read `NOTIFY_EMAIL` too and use info@hopserves.com unless it is set there.

## Demo accounts (removed from the live database 2026-11-29)

On 2026-10-17 the operator chose to put the demo data in the live database instead of a separate
Neon branch. Nothing live reads the `portal_` tables yet, so this is safe for now. The demo is one
sample hospital ("Hudson Valley Medical Center"), eight accounts ending in `@demo.hop`, four
sample jobs and two sample requests. All the demo accounts share one password (`DEMO_PASSWORD`).

**Before real staff sign up**, delete it. This removes only the demo hospital, the `@demo.hop`
accounts and anything they created:

```bash
CONFIRM_REMOVE_DEMO=1 DATABASE_URL="postgres://…" npm run hop:remove-demo
```

To put a fresh copy back (for example, to reset after a walkthrough), run the remove command, then:

```bash
ALLOW_DEMO_SEED=1 DEMO_PASSWORD="…10+ characters…" DATABASE_URL="postgres://…" npm run hop:seed-demo
```

## Launch day (2026-11): clear all test data and add the real organizations

Separate accounts per app: from 2026-11 the same email can have its own Concierge Portal account,
HOP Client account and team account, each with its own password. The database update for this is
in `db/schema.sql`; apply it with `npm run db:migrate` as usual.

**1. Make a backup first.** In the Neon console, open the project, go to **Branches → Create
branch** and name it `before-launch`. If anything goes wrong, that branch still has everything.

**2. Look before deleting.** This only reads and prints what would go:

```bash
DATABASE_URL="postgres://…" npm run hop:reset-for-launch
```

It keeps the real Concierge Console accounts and deletes every other account (the demo ones,
including `console@demo.hop`, and every test sign-up), every request, job, message, rating,
check-in and facility. Website contact-form messages are kept unless you add `INCLUDE_INQUIRIES=1`.
Add `KEEP_FACILITIES=1` to keep the organizations and their units.

**3. Delete it** (one transaction, all or nothing):

```bash
CONFIRM_RESET_FOR_LAUNCH=1 DATABASE_URL="postgres://…" npm run hop:reset-for-launch
```

**4. Add each real organization.** HOP Client sign-up needs at least one to pick from, and no screen
adds them yet. Units are separated by semicolons; running it again adds missing units only:

```bash
FACILITY_NAME="Example Hospital" FACILITY_CITY="Poughkeepsie, NY" \
UNITS="Emergency Department; ICU" DATABASE_URL="postgres://…" npm run hop:add-facility
```

**5. Check:** `DATABASE_URL="postgres://…" npm run hop:check-separation`.

## The HOP Portal phone app (2026-12): what a person has to do

The app itself is built (`apps/mobile`; how it works: `docs/portal/mobile-app.md`). Getting it
into the App Store and Google Play needs these, in this order. Only a person can do them.

1. **D-U-N-S number** for the company (free, at dnb.com, or through Apple's lookup tool). Apple
   and Google need it to register an organization. It can take 1–2 weeks, so start first.
2. **Apple Developer Program**, enrolled as an organization: $99/year, at developer.apple.com.
3. **Google Play Console**, organization account: $25 once, at play.google.com/console.
4. **A Mac with Xcode** (free, Mac App Store, large download) and **Android Studio** (free).
5. A **demo login for each portal on the chooser** for Apple's and Google's reviewers. Create
   these as normal accounts; don't use anyone's real account.
6. Before submitting, push notifications should be built (needs steps 2 and 3, plus a free
   Firebase project). Apple tends to reject apps that only show a website.

## Moving to the Hop Services Team and hopserves.com subdomains (2026-11)

Everything (the six HOP projects, `waymark-mobility`, and the domains `hopserves.com` and
`waymarkmobility.com`) moved (done 2026-11-24) from the personal **AY Projects** account
into the shared **Hop Services Team**. Waymark's code stays in its own repo; only the Vercel team
is shared. The team is a paid Pro plan after the trial, so a card must be on it before the trial
ends or deploys stop.

1. **Move each project.** AY Projects → project → Settings → General → Transfer Project → Hop
   Services Team. Env vars, deployments and attached domains go with it. If asked, let the team's
   Vercel GitHub app see `micah-bennett/hopserves`.
2. **Move leftover domains.** AY Projects → Domains → ⋯ next to each one → Move → Hop Services
   Team. The domains are "Third Party" (their DNS is at GoDaddy), so GoDaddy needs no change
   unless Vercel asks for a TXT verification record.
3. ✅ Done 2026-11-24. **Add the app subdomains.** In each app project → Settings → Domains → Add:
   `hop-client.hopserves.com` (hop-client), `hop-console.hopserves.com`,
   `concierge-rep-app.hopserves.com` (hop-rep), `hop-facility.hopserves.com`,
   `concierge.hopserves.com` (concierge_account), with matching DNS records at GoDaddy.
4. **Point the links at the new addresses.** Update `APP_URL`, `CLIENT_URL`, `CONSOLE_URL`,
   `REP_URL`, `FACILITY_URL` and `CONCIERGE_URL` in all five apps, and the `VITE_*_URL` values
   on `hop_services` (see the table below; delete any old `STAFF_URL` / `VITE_STAFF_URL`).
   Redeploy every project. The site's links are baked in when it builds, so until `hop_services`
   is redeployed its HOP Portal page keeps opening the old `*.vercel.app` addresses.
5. The old `*.vercel.app` addresses keep working, so nothing breaks while DNS catches up.
6. **Email sender.** Emails come from `requests@hopserves.com` (replies go to info@hopserves.com),
   except sign-in codes and password resets, which come from `no-reply@hopserves.com` with no reply address and say
   "This email is not monitored". Nothing extra to set up: any address on a verified domain works. In resend.com → Domains,
   `hopserves.com` must show **Verified** (add the DNS records Resend lists at GoDaddy), or every
   email (contact-form alerts, invites, password resets) fails to send.

## The Vercel projects (team: Hop Services Team)

| Project | Folder (Root Directory) | Live address |
|---|---|---|
| `hop_services` | `apps/site` | https://www.hopserves.com (the public site) |
| `hop-client` | `apps/staff` | https://hop-client.hopserves.com (HOP Client) |
| `hop-console` | `apps/console` | https://hop-console.hopserves.com |
| `hop-rep` | `apps/rep` | https://concierge-rep-app.hopserves.com |
| `hop-facility` | `apps/facility` | https://hop-facility.hopserves.com |
| `concierge_account` | `apps/concierge` | https://concierge.hopserves.com |

The old `*.vercel.app` addresses still work. Links like
`conciergeaccount-24ehwyxd1-hop-services-team.vercel.app` (project name, a code, then
`hop-services-team`) belong to one single deployment: they change on every deploy and sit behind
the team's Vercel sign-in, so others see a sign-in wall or a blank page. Never share them.

All six are connected to the GitHub repo. A push to `main` deploys to production, and a push to
any other branch makes a preview. If a site deploy ever shows "Ready" but the live site doesn't
change, an earlier rollback has paused auto-promotion: Deployments → the new one → ⋯ → Promote to
Production. Every push rebuilds all six.

**Settings each Portal app has** (Vercel → project → Settings → Environment Variables):
- `DATABASE_URL`: the Neon database.
- `SESSION_HASH_SECRET`: one random value, shared by the five apps.
- `APP_URL`: that app's own address.
- `CLIENT_URL` (HOP Client; the old name `STAFF_URL` still works), `CONSOLE_URL`, `REP_URL`,
  `FACILITY_URL`, `CONCIERGE_URL`: the five addresses above.
- `RESEND_API_KEY`: needed for invite and password-reset emails. **Add it by hand** (see below).

**HOP Client only:** `SOCIAL_LINKS` turns on the "Follow HOP" reward cards. Paste exactly this
shape, with only the accounts HOP has (each must start with https://):
`{"instagram":"https://…","facebook":"https://…","linkedin":"https://…","tiktok":"https://…"}`.
Leave it unset to show only the blog and share cards. Redeploy HOP Client after changing it.

**Rep App only:** `HOP_SUPPORT_PHONE` (for example `+18455550100`) shows a "Call the HOP line"
button on the rep's Safety screen.

**The site** also has `VITE_CLIENT_URL`, `VITE_CONSOLE_URL`, `VITE_REP_URL`,
`VITE_FACILITY_URL` and `VITE_CONCIERGE_URL`. These are the links on the HOP Portal and
Concierge pages.

### Adding the email key to the Portal apps (one time)
1. Vercel → `hop_services` → Settings → Environment Variables → `RESEND_API_KEY` → copy the value
   (or create a new key at resend.com → API Keys).
2. For each of `hop-client`, `hop-console`, `hop-rep`, `hop-facility` and `concierge_account`: Settings → Environment
   Variables → Add → Key `RESEND_API_KEY`, paste the value, tick Production and Preview → Save.
3. Redeploy each one: Deployments → the top one → ⋯ → Redeploy.

Until this is done, inviting someone from the Console Team screen and "Forgot password" won't work
on the live apps.

### Changing an app's address (custom domain)
Vercel → project → Settings → Domains → Add (for example `console.hopserves.com`). Then update
that address in all five apps' `*_URL` settings and the site's `VITE_*_URL`, and redeploy.

### Rolling back one app
Vercel → that project → Deployments → pick the last good one → ⋯ → Promote to Production. The
other apps aren't affected.

### Logs
Vercel → project → Logs (or Deployments → a deployment → Runtime Logs).

## Still to do
- v2.1 steps 2-5 above (database update, Concierge Portal project, `CONCIERGE_URL` /
  `VITE_CONCIERGE_URL`, separation check).
- ✅ First real Concierge Console account created 2026-11-25 (Abhinaya Yasa; its sign-in email
  moved to their personal Gmail on 2026-11-29). Micah's console invite was re-sent 2026-11-29. Every
  other team account is invited from its Team screen.
- ✅ Test data cleared 2026-11-29 ("Launch day" above; backup branch `before-launch` in Neon,
  auto-deletes 2026-12-29). Kept the two real console accounts. Added Vassar Brothers Medical
  Center and MidHudson Regional Hospital (Poughkeepsie, NY) with a starter set of seven units;
  confirm the real unit names with each hospital and add them with `hop:add-facility`.
- ✅ Neon database `neon-almond-lantern` moved from AY Projects to Hop Services Team (2026-11-29).
  It is still on Neon's Free plan: upgrade before real traffic.
- Retiring `theconcierge-staff` and the `staff-portal` branch (only with the operator's go-ahead;
  it can't be undone).
