# Quietly Creation

Quietly Creation is an independent home-visit beauty service led by Srishti
Deshwal. It does not operate a physical studio or accept walk-in appointments.

## Phase 1

The foundation includes:

- React, TypeScript and Vite
- Tailwind CSS warm luxury design tokens
- Public, customer and admin route areas
- Shared layout, container, button and section-heading components
- Responsive navigation and footer
- Framing for smooth scrolling and reduced-motion preferences
- Local service and gallery imagery

## Local development

```powers
npm install
npm run check
npm test
npm run dev
```

`npm run dev` starts the frontend and local `/api/bookings/*` handlers. For
Docker, create `.env.docker` (ignored by Git) with `FIREBASE_PROJECT_ID` and
`FIREBASE_SERVICE_ACCOUNT_JSON` for the same project as `.env.local`, then run
`docker compose up --build`. The API uses Firebase Admin directly, so the
service account must be a private server-side variable and must never use a
`VITE_` prefix. Firebase Authentication, Firestore, and the API do not require
Blaze or Cloud Functions. Optional Storage uploads remain subject to Firebase's
separate plan requirements.

## Customer account UI

Email/password and Google sign-in, password reset, customer profile access, and
the protected customer dashboard use Firebase Authentication and Cloud Firestore
when configured. Without Firebase configuration, account actions explain that
the service is unavailable; `/account/preview` shows the dashboard layout
without personal or booking data. Customer records are not persisted locally.

## Firebase setup

1. Create a Firebase project and register a Web app.
2. Enable **Email/Password** and **Google** under Authentication → Sign-in method.
3. Add `localhost` and the production site domain under Authentication → Settings → Authorized domains.
4. Create a Cloud Firestore database.
5. Copy `.env.example` to `.env.local` and fill in the six `VITE_FIREBASE_*` Web app values. Do not put service-account credentials or private keys in Vite environment variables.
6. Cloud Storage setup is optional for booking requests. Reference-image and
   gallery uploads need a Storage bucket; Firebase requires the Blaze plan to
   initialize one. If enabling Storage, select `asia-south1` and confirm its
   bucket matches `VITE_FIREBASE_STORAGE_BUCKET`.
7. Deploy the Firestore rules to the same project used by the app and Vercel API:
   `firebase deploy --only firestore:rules --project quietly-creation`.
   The `.firebaserc` file also sets `quietly-creation` as the CLI default.

The rules allow customers to read only their own bookings and profiles. Direct
client changes to booking status, payment records, and availability locks are
denied. Vercel Serverless API routes verify Firebase ID tokens with the Firebase
Admin SDK, create pending requests using the current published Firestore
service price, perform admin-only lifecycle transitions, and record offline
payments. The Admin SDK bypasses Firestore rules, so the API's authentication,
authorization, validation, and transactions are the security boundary. Admin
operations require the server-assigned `admin: true` custom claim. Public
settings contain service areas and working hours; the business street address
is stored separately in `settings/private`.
Saving Business Settings migrates an older public `address` field to the
private document and removes it from public settings.

### Home-visit booking workflow

The customer form collects a preferred date/time, contact information, and
home-visit address. Requests remain pending until an administrator confirms
them; no payment is collected at request time. Customers can view their own
booking and payment status and submit a cancellation request, but cannot change
booking status or payment data.

The admin dashboard configures working hours, unavailable dates, and service
areas. Unconfigured or out-of-area preferences require manual review. A
confirmation transaction creates an availability lock and enforces a
120-minute minimum home-visit buffer, including across midnight. Services with
no configured duration conservatively reserve the whole day; no service
duration is fabricated. Offline payment recording supports UPI and Cash and
must match the server-stored booking price. Razorpay is not connected and no
online payment is simulated.

### Vercel booking API

The active booking, status, and offline-payment endpoints are Vercel Serverless
API routes under `api/bookings/`. They use Firebase Admin SDK with a dedicated
service account; this runs outside Firebase Cloud Functions and does not
require enabling Blaze for Firebase backend execution. The original Cloud
Functions source remains in `functions/` for reference during the migration,
but the frontend booking flow no longer calls it.

In Vercel project settings, set the project root to this repository and add:

- `FIREBASE_SERVICE_ACCOUNT_JSON` — required, sensitive; the service account
  JSON for the same Firebase project. Do not prefix it with `VITE_`.
- `FIREBASE_PROJECT_ID` — recommended; set to `quietly-creation` and ensure it
  matches the service account's `project_id`.
- The six public `VITE_FIREBASE_*` values from `.env.example`, so the frontend
  can connect to Firebase Authentication and Firestore.

Use a dedicated service account with only the permissions needed to verify
Firebase users and read/write Firestore (including `Cloud Datastore User` and
the Firebase Authentication permission required for revoked-token checks).
Store the JSON as a Sensitive Vercel environment variable for Production and
Preview as needed. Never commit the JSON key or expose it through a `VITE_`
variable.

Deploy the Firestore rules once:

```powershell
firebase deploy --only firestore:rules --project quietly-creation
```

Connect the repository in Vercel, set the Build Command to
`npm run vercel-build`, verify the environment variables, and deploy from the
project root. This checks the API and frontend without installing or deploying
the retained Cloud Functions package. To deploy with the Vercel CLI:

```powershell
npx vercel --prod
```

Before accepting customer requests, sign in as an authorized admin, open
`/admin`, seed any missing starter services from the existing typed catalog,
publish the services, configure working hours and service areas, then verify a
customer request appears as pending. Firebase Cloud Functions deployment is
not part of this Vercel workflow. Optional reference-image and gallery uploads
still require a provisioned Firebase Storage bucket.

Run local authorization and workflow checks with the Firebase emulators:

```powershell
npm run test:rules
npm run test:workflow
npm run test:api
```

### One-time admin claim provisioning

The `provision:admin` script uses Firebase Admin SDK with Google Application
Default Credentials and is pinned to the `quietly-creation` project. In
PowerShell, authenticate an authorized Google Cloud identity, set the target
Firebase Authentication UID, then run:

```powershell
gcloud auth application-default login
$env:ADMIN_UID = "target-firebase-auth-uid"
npm run provision:admin
```

The script fetches the user, preserves existing custom claims, sets
`admin: true`, and reads the user back to verify the claim. The ADC identity
must have permission to read and update Firebase Authentication users in this
project. Do not download or commit service-account keys, or put credentials in
Vite environment variables. Existing client ID tokens may need to be refreshed
or the user may need to sign in again before the claim appears in token claims.

### Service catalogue

The typed frontend catalog in `src/data/services.ts` supplies stable starter
IDs, names, descriptions, prices, and local images. It is the display fallback
when Firebase is not configured. With Firebase connected, customer pages list
only published Firestore services; booking API routes require the selected
service to be currently published and read its authoritative price and
duration. Clients submit a service ID, never a trusted price.

For that future migration, Firestore service documents use `categoryId`,
`categoryName`, `name`, `description`, `durationMinutes` (integer or `null`),
`price` (`{ amount: number, currency: string }` or `null`), `coverImageURL` (a
constrained `/assets/...` path, HTTP(S) URL, or `null`), `isPublished`,
`sortOrder`, `createdAt`, and `updatedAt`. The existing Firestore reader
validates these fields and surfaces malformed data and access failures.

The `/admin` dashboard provides overview, booking, service, gallery, customer,
and business-settings sections. Service management supports creating, editing,
publishing, unpublishing, deleting, and idempotently seeding the four known
catalog services; seeding never overwrites existing documents. Firestore and
Storage rules gate administrative reads and writes on the server-assigned
`admin: true` custom claim. Never set admin claims from the web client or use a
user-editable profile role for authorization. Deploy and review both rulesets
before enabling the dashboard against production data.

The four service cards use representative, locally hosted images:

- Nail Art: `public/assets/gallery/pexels-jaki-kari-jelevi-2156985586-35491156.jpg`
- Nail Extension: `public/assets/gallery/chelson-tamares-vtQHwU4F13s-unsplash.jpg`
- Mehandi: `public/assets/services/mehandi.jpg` (Pexels photo 30931266)
- Facial: `public/assets/services/facial.jpg` (Pexels photo 34930154)

The Pexels originals are [Intricate Henna Design on Hands](https://www.pexels.com/photo/intricate-henna-design-on-hands-30931266/)
by Bonaventure Fernandez and [Relaxing Facial Treatment in a Spa Setting](https://www.pexels.com/photo/relaxing-facial-treatment-in-a-spa-setting-34930154/)
by José Antonio Otegui Auzmendi. Images are illustrative, not Quietly Creation
customer results.

The initial Firestore seed uses the same stable IDs and exact values as the
customer catalog:

| Document ID | Name | Description | Price |
| --- | --- | --- | --- |
| `nail-art` | Nail Art | Creative nail art and personalized designs. | 1500 INR |
| `nail-extension` | Nail Extension | Elegant nail extensions to complement your style. | 1000 INR |
| `mehandi` | Mehandi | Beautiful traditional mehndi designs. | 100 INR |
| `facial` | Facial | A refreshing facial beauty treatment. | 1000 INR |

The server stores booking and payment history in `bookings` and `payments`.
Availability locks live in `availabilityLocks/{YYYY-MM-DD}` and are writable
only through the authenticated Vercel API. Booking request idempotency metadata is kept
in the rules-denied `bookingIdempotency` collection. The server stores
`servicePriceSnapshot` and `durationMinutesSnapshot` on each booking so future
service edits do not change existing requests. Legacy confirmed bookings
without a lock are treated conservatively during conflict checks.

Only the Razorpay key ID belongs in frontend environment variables; the
Razorpay secret must remain server-side.
