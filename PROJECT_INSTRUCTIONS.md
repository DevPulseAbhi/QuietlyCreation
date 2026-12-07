# QUIETLY CREATION
## Master Project Instructions — Production Business Web Application

## 1. PROJECT IDENTITY

**Project Name:** Quietly Creation

**Project Type:** Full-Stack Independent Beauty Professional Website & Home-Visit Booking Platform.

**Primary Objective:**

Build a complete, production-ready commercial website for the independent beauty professional behind Quietly Creation.

This is NOT a portfolio website, developer portfolio, landing-page-only project or static UI prototype.

It is a real business platform where:
- Customers discover nail services.
- Customers browse actual nail designs.
- Customers create accounts and log in.
- Customers book appointments.
- Customers make real online payments.
- Customers track their bookings.
- Customers submit reviews.
- The business owner manages appointments, services, customers, payments, reviews and photographs through a secure admin dashboard.

Every major feature must be connected to the backend and database.

No fake functionality, decorative-only buttons, simulated payment success or hardcoded dashboard statistics.

## Current business-model decision (supersedes conflicting instructions below)

Quietly Creation is operated by Srishti Deshwal as an independent home-visit
beauty service. There is no physical studio, salon seating, walk-in service, or
studio appointment workflow. Customers submit a preferred visit date and time;
the request remains pending until Srishti confirms it. Service durations and
availability must not be invented. Administrators configure service areas,
working hours, unavailable dates, and any service duration. Initially, offline
payments may be recorded as UPI or Cash only; Razorpay and online payment
confirmation are not active until a trusted server-side integration is built.

---

# 2. PRODUCT ARCHITECTURE

The application must have three primary systems.

### A. Public Customer Website

Accessible to everyone.

Includes:
- Homepage.
- Services and pricing.
- Nail art gallery.
- About the artist.
- Reviews and testimonials.
- Contact information.
- Appointment booking.
- Customer registration and login.

### B. Customer Account System

Available to authenticated customers.

Includes:
- Customer dashboard.
- Profile management.
- Booking history.
- Upcoming appointments.
- Booking details.
- Payment history.
- Review submission.
- Cancellation requests.
- Booking status tracking.

### C. Secure Admin Dashboard

Accessible exclusively to authorized administrators.

Includes:
- Business analytics.
- Booking management.
- Calendar and availability management.
- Service management.
- Gallery management.
- Customer management.
- Payment records.
- Review moderation.
- Business settings.
- Notification management.

These systems must share the same backend and database.

---

# 3. BRAND IDENTITY AND VISUAL DIRECTION

Brand Name: Quietly Creation.

Brand Personality:
- Warm.
- Soft.
- Elegant.
- Feminine.
- Peaceful.
- Creative.
- Sophisticated.
- Premium.

Design Philosophy:

Create an immersive luxury beauty experience.

The website should feel like entering a boutique nail studio with warm lighting, beautiful interiors and a peaceful atmosphere.

Avoid:
- Generic salon templates.
- Loud Barbie-pink aesthetics.
- Excessive gradients.
- Excessive glassmorphism.
- Overloaded 3D effects.
- Unnecessary animations.
- Cluttered layouts.

### Colour Palette

| Colour | Hex |
|---|---|
| Warm Ivory | #F7F0E8 |
| Soft Beige | #E8D5C5 |
| Dusty Rose | #D7B5A5 |
| Muted Rose | #A87968 |
| Espresso Brown | #59443C |
| Soft White | #FFFDFC |

Typography:
- Cormorant Garamond or Playfair Display for headings.
- Manrope or Inter for body text.

Maintain consistent typography, spacing, shadows, buttons and component styles throughout the application.

---

# 4. HERO SECTION — CRITICAL DESIGN REQUIREMENT

The hero section is the most important visual component.

It must use a premium indoor nail studio photograph.

IMPORTANT:
The hero must display a beautiful indoor nail studio environment, featuring:
- Warm beige interiors.
- Elegant furniture.
- Soft sunlight.
- Neutral decor.
- Premium studio atmosphere.
- Warm and inviting lighting.

Do NOT use a close-up manicure photograph as the primary hero background.

Use:

`public/assets/hero/hero-main.jpg`

Create the hero background using CSS gradients.

Suggested gradient:
- Peach.
- Warm ivory.
- Blush pink.
- Soft beige.

Hero content:

Brand: Quietly Creation.

Headline:
"Where beauty meets your fingertips."

Supporting text:
"A little colour, a little creativity, and nails that feel uniquely yours."

Primary CTA:
Book an Appointment.

Secondary CTA:
Explore Our Creations.

### Hero Animations

Implement:
1. Cinematic page-load entrance.
2. Animated headline reveal.
3. Smooth image fade and scale.
4. Animated warm gradient.
5. Subtle floating decorative objects.
6. Selective 3D nail polish elements.
7. Scroll-triggered hero transformations.
8. Image scaling and parallax.
9. Smooth transition into the next section.

Use GSAP ScrollTrigger for scroll-driven animations.

Use Framer Motion for component-level interactions.

Use Three.js / React Three Fiber only where it adds genuine visual value.

Animations must be elegant and lightweight.

---

# 5. PUBLIC WEBSITE FEATURES

## Homepage

Include:
- Animated hero.
- Brand introduction.
- Featured nail designs.
- Popular services.
- Why choose Quietly Creation.
- Customer testimonials.
- Booking CTA.
- Instagram integration.
- Contact information.
- Professional footer.

The homepage must encourage customers to explore services and make appointments.

## Services & Pricing

Create a dynamic service catalogue.

Possible services:
- Nail Extensions.
- Gel Polish.
- Nail Art.
- French Manicure.
- Nail Refills.
- Custom Nail Designs.
- Nail Removal.

Every service must contain:
- Service ID.
- Name.
- Description.
- Price.
- Duration.
- Cover image.
- Category.
- Active/inactive status.

Services must be dynamically retrieved from Firestore.

The administrator must be able to add, edit, delete and update services.

Do not hardcode service pricing in the frontend.

## Nail Art Gallery

Create a premium interactive portfolio/gallery as a business discovery feature.

Features:
- Responsive image grid.
- Category filtering.
- Full-screen image viewer.
- Image descriptions.
- Featured designs.
- Optional price association.
- Instagram sharing.
- Smooth transitions.

All photographs must be manageable through the admin dashboard.

## About the Artist

Include:
- Artist introduction.
- Business story.
- Experience.
- Artistic approach.
- Studio photographs.

Keep the presentation business-oriented rather than developer-portfolio-oriented.

## Contact

Include:
- Business phone number.
- WhatsApp link.
- Instagram profile.
- Business location.
- Operating hours.
- Contact form.
- Google Maps integration when the business location is provided.

---

# 6. CUSTOMER AUTHENTICATION

Implement Firebase Authentication.

Features:
- Customer registration.
- Email and password login.
- Email verification.
- Password reset.
- Logout.
- Persistent authentication sessions.
- Profile management.
- Protected customer routes.

Google Sign-In may be implemented as an optional additional login method.

Customer profile:
- Full name.
- Email.
- Phone number.
- Profile image.
- Account creation date.

Roles:
- customer.
- admin.

IMPORTANT:
Admin authorization must never depend on a user-editable role field in the frontend.

Use securely assigned custom claims or another trusted server-side authorization mechanism.

---

# 7. APPOINTMENT BOOKING SYSTEM

This is one of the core business functionalities.

Build a complete appointment booking engine.

### Booking Workflow

1. Customer selects a service.
2. Customer views service details and pricing.
3. Customer selects a preferred date.
4. System retrieves available slots.
5. Customer selects an available slot.
6. Customer enters personal information.
7. Customer uploads an optional reference image.
8. Customer reviews the booking summary.
9. Customer proceeds to payment.
10. Backend verifies payment.
11. Booking is confirmed according to the configured business workflow.
12. Customer receives confirmation.

### Booking Data

Each booking should contain:
- Booking ID.
- Customer ID.
- Service ID.
- Service name snapshot.
- Price snapshot.
- Service duration snapshot.
- Appointment date.
- Start time.
- End time.
- Customer information.
- Reference image URL.
- Special instructions.
- Booking status.
- Payment status.
- Creation timestamp.

### Booking Statuses

- Pending Payment.
- Pending Approval.
- Confirmed.
- Completed.
- Cancelled.
- Rejected.

### Availability Management

Implement:
- Business operating hours.
- Service-specific duration.
- Available appointment slots.
- Break times.
- Holidays.
- Unavailable dates.
- Blocked time slots.
- Booking buffers.
- Rescheduling rules.

CRITICAL:

Prevent double booking.

Use server-side transactional logic to reserve appointment slots.

A client-side availability check alone is NOT sufficient.

Implement temporary slot holds with expiration where appropriate.

Expired holds must be released.

Concurrent booking attempts must not create overlapping appointments.

---

# 8. RAZORPAY PAYMENT INTEGRATION

Implement real Razorpay integration.

Supported methods:
- UPI.
- Debit cards.
- Credit cards.
- Net banking.
- Other Razorpay-supported payment methods.

Payment features:
- Advance payment.
- Full payment.
- Transaction history.
- Payment status tracking.
- Failed payment handling.
- Refund handling.
- Booking-wise payment records.

### Secure Payment Workflow

1. Customer initiates payment.
2. Backend validates the booking.
3. Cloud Function creates a Razorpay order.
4. Customer completes payment using Razorpay Checkout.
5. Frontend submits payment response.
6. Backend verifies Razorpay signature.
7. Backend verifies the transaction status.
8. Booking/payment records are updated.
9. Customer receives confirmation.

Implement Razorpay webhooks for reliable payment status reconciliation.

Never:
- Store Razorpay secret keys in frontend code.
- Trust frontend payment success alone.
- Mark bookings as paid without backend verification.
- Simulate successful transactions.

Store credentials using secure environment configuration.

---

# 9. CUSTOMER DASHBOARD

Create a polished customer account area.

Features:
- Welcome screen.
- Upcoming appointments.
- Booking history.
- Booking details.
- Booking status.
- Payment history.
- Customer profile.
- Review submission.
- Cancellation requests.

Customers must only be able to access their own records.

Enforce this restriction through Firestore security rules and backend authorization.

---

# 10. CUSTOMER REVIEWS AND FEEDBACK

Create a complete review management system.

Customer features:
- Submit star ratings.
- Write feedback.
- Upload optional photographs.
- View their submitted reviews.
- Edit or request removal according to business policy.

Review fields:
- Review ID.
- Customer ID.
- Booking ID.
- Rating.
- Review text.
- Image URLs.
- Submission date.
- Moderation status.
- Verification status.

Review statuses:
- Pending.
- Approved.
- Rejected.

Only approved reviews appear publicly.

Only eligible completed bookings should receive a verified booking indicator.

Provide a gentle post-appointment review invitation.

Never fabricate reviews or force positive ratings.

---

# 11. ADMIN DASHBOARD

Build a separate, secure and responsive admin application.

### Dashboard Overview

Display live database-driven statistics:
- Total bookings.
- Today's appointments.
- Upcoming appointments.
- Pending bookings.
- Completed bookings.
- Total customers.
- Revenue.
- Pending payments.
- Recent activity.

Never use hardcoded statistics.

### Booking Management

Admin can:
- View all bookings.
- Search bookings.
- Filter by date.
- Filter by status.
- Confirm appointments.
- Reject appointments.
- Reschedule appointments.
- Cancel appointments.
- Mark appointments completed.
- View booking details.

Provide calendar views:
- Daily.
- Weekly.
- Monthly.

### Gallery Management

Admin can:
- Upload photographs.
- Preview images.
- Edit descriptions.
- Delete images.
- Create categories.
- Reorder photographs.
- Feature selected designs.

Use Firebase Storage for image storage.

Store image metadata and URLs in Firestore.

### Service Management

Admin can:
- Create services.
- Edit services.
- Update prices.
- Change duration.
- Update descriptions.
- Upload cover images.
- Enable or disable services.

### Customer Management

Admin can:
- View customers.
- Search customers.
- View booking history.
- View customer contact details.

### Payment Management

Admin can:
- View transactions.
- View payment status.
- Filter transactions.
- View booking associations.
- Track refunds.

### Review Management

Admin can:
- View submitted reviews.
- Approve reviews.
- Reject reviews.
- Hide reviews.
- Moderate uploaded photographs.

### Business Settings

Admin can update:
- Business name.
- Contact details.
- Business hours.
- Holidays.
- Appointment availability.
- Booking advance amount.
- Cancellation policy.
- Social media links.

---

# 12. DATABASE ARCHITECTURE

Use Cloud Firestore.

Recommended collections:

### users
Customer and admin profiles.

### services
Service catalogue and pricing.

### bookings
Appointment records.

### payments
Payment transactions and statuses.

### reviews
Customer reviews.

### gallery
Nail art photographs and metadata.

### availability
Business hours, holidays and blocked slots.

### slotHolds
Temporary booking reservations.

### notifications
Customer and admin notifications.

### settings
Business configuration.

Use appropriate document IDs, timestamps, references and indexes.

Important database principles:
- Avoid unnecessary duplication.
- Store historical service and pricing snapshots in bookings.
- Use atomic transactions for booking operations.
- Enforce authorization at database level.
- Avoid exposing private customer data.
- Validate all write operations.

---

# 13. BACKEND ARCHITECTURE

Use Firebase Cloud Functions for sensitive business operations.

Backend responsibilities:
- Payment order creation.
- Payment verification.
- Razorpay webhook processing.
- Booking confirmation.
- Appointment slot reservation.
- Booking cancellation.
- Review eligibility checks.
- Admin authorization.
- Notification processing.
- Secure data validation.

Keep business logic out of React components.

Use modular functions and reusable service layers.

Implement meaningful error handling and logging.

---

# 14. NOTIFICATIONS

Implement appropriate notification workflows.

Customer notifications:
- Registration confirmation.
- Booking confirmation.
- Payment confirmation.
- Booking rescheduling.
- Booking cancellation.
- Appointment reminder.
- Review invitation.

Admin notifications:
- New booking.
- New payment.
- Booking cancellation request.
- New customer review.

Use email integration where configured.

Do not pretend notifications have been sent if the provider is not configured.

---

# 15. IMAGE AND ASSET MANAGEMENT

Use:

`public/assets/`

Structure:

public/assets/
- hero/
- gallery/
- services/
- backgrounds/
- branding/
- icons/

Hero photograph:
`public/assets/hero/hero-main.jpg`

The hero must use a warm indoor nail studio photograph.

Use CSS gradients for the animated hero background.

Use local image assets wherever available.

Optimize uploaded photographs before delivery.

Use lazy loading outside the initial viewport.

---

# 16. TECHNOLOGY STACK

Frontend:
- React.
- TypeScript.
- Vite.
- Tailwind CSS.

Animation:
- GSAP.
- GSAP ScrollTrigger.
- Framer Motion.
- Three.js / React Three Fiber.
- Lenis.

Authentication:
- Firebase Authentication.

Database:
- Cloud Firestore.

Image Storage:
- Firebase Storage.

Backend:
- Firebase Cloud Functions.

Payment:
- Razorpay.

Deployment:
- Vercel.
- Firebase.

Use a clean and scalable project architecture.

---

# 17. CODE ORGANIZATION

Use a modular folder structure.

Suggested architecture:

src/
- components/
  - common/
  - layout/
  - animations/
  - forms/
- pages/
  - public/
  - customer/
  - admin/
- features/
  - authentication/
  - booking/
  - services/
  - gallery/
  - payments/
  - reviews/
- services/
  - firebase/
  - booking/
  - payments/
  - notifications/
- hooks/
- contexts/
- types/
- utils/
- config/

functions/
- src/
  - auth/
  - bookings/
  - payments/
  - reviews/
  - notifications/

public/
- assets/

Keep components reusable and maintainable.

Separate UI, business logic, data access and backend operations.

---

# 18. SECURITY REQUIREMENTS

Security is mandatory.

Implement:
- Firestore security rules.
- Firebase Storage security rules.
- Protected routes.
- Server-side role verification.
- Secure payment verification.
- Input validation.
- File type and file size validation.
- Rate limiting where appropriate.
- Protection against unauthorized data access.
- Safe error messages.
- Environment variable management.

Customers must not be able to:
- Modify their role.
- Access another customer's bookings.
- Modify payment records.
- Approve their own reviews.
- Access admin routes or operations.

Only authorized administrators can manage business data.

Never expose private credentials.

---

# 19. RESPONSIVE DESIGN AND PERFORMANCE

Support:
- Desktop.
- Laptop.
- Tablet.
- Mobile.

Requirements:
- Mobile-first layout.
- Touch-friendly navigation.
- Optimized photography.
- Responsive typography.
- No horizontal overflow.
- Accessible forms.
- Good loading performance.
- Reduced-motion support.

Avoid unnecessary animation rendering on mobile devices.

---

# 20. DEVELOPMENT AND IMPLEMENTATION RULES

Develop the project in phases.

### Phase 1 — Foundation
- Initialize project.
- Configure dependencies.
- Establish design system.
- Build reusable components.
- Configure routing.

### Phase 2 — Public Website
- Hero section.
- Homepage.
- Services.
- Gallery.
- About.
- Reviews.
- Contact.

### Phase 3 — Backend Foundation
- Firebase setup.
- Firestore configuration.
- Authentication.
- Security rules.
- Storage configuration.

### Phase 4 — Customer Account
- Registration.
- Login.
- Customer dashboard.
- Profile management.
- Booking history.

### Phase 5 — Booking Engine
- Availability management.
- Slot reservation.
- Double-booking prevention.
- Booking management.

### Phase 6 — Payment System
- Razorpay integration.
- Backend order creation.
- Signature verification.
- Webhooks.
- Payment records.

### Phase 7 — Reviews and Notifications
- Review submission.
- Moderation.
- Email notifications.
- Appointment reminders.

### Phase 8 — Admin Dashboard
- Analytics.
- Bookings.
- Services.
- Gallery.
- Customers.
- Payments.
- Reviews.
- Business settings.

### Phase 9 — Testing and Deployment
- Functional testing.
- Security testing.
- Responsive testing.
- Payment testing in sandbox mode.
- Performance optimization.
- Production deployment.

Do not skip testing between phases.

Do not move forward with broken critical functionality.

---

# 21. TESTING REQUIREMENTS

Verify the following before declaring the application complete:

- Registration and login work.
- Customer sessions persist correctly.
- Password reset works.
- Admin authorization works.
- Customers cannot access each other's data.
- Services load from Firestore.
- Booking availability works.
- Double booking is prevented.
- Slot holds expire correctly.
- Payment verification works.
- Razorpay webhook processing works.
- Failed payments do not mark bookings as paid.
- Gallery uploads work.
- Admin can manage bookings.
- Reviews are moderated correctly.
- Customer dashboard displays real data.
- Mobile layouts work.
- No critical console errors remain.

Use automated tests for important backend business logic.

---

# 22. DEVELOPMENT BEHAVIOUR FOR GITHUB COPILOT

Before writing code:

1. Read this entire instruction file.
2. Inspect the existing project structure.
3. Identify completed and missing functionality.
4. Propose an implementation plan.
5. Identify configuration requirements.
6. Start development phase by phase.

During development:

- Do not rewrite working components unnecessarily.
- Do not create duplicate services or components.
- Do not hardcode business data.
- Do not use fake APIs.
- Do not simulate database functionality.
- Do not create fake admin statistics.
- Do not expose secrets.
- Do not leave non-functional buttons.
- Do not silently replace missing images.
- Maintain TypeScript types.
- Document environment variables.
- Keep Firebase configuration separate.
- Use meaningful error and loading states.

When credentials are missing, implement the integration structure and document the exact configuration needed.

Do not claim that an integration is production-ready until it has been properly configured and tested.

---

# 23. FINAL PRODUCT OBJECTIVE

Quietly Creation must function as a complete online business platform.

A customer should be able to discover the business, explore nail designs, create an account, book a service, pay online, track appointments and share feedback.

The business owner should be able to manage the entire operation through a secure admin dashboard.

The website should combine:

- Luxury visual design.
- Real business functionality.
- Secure backend architecture.
- Reliable database operations.
- Convenient customer experience.
- Effective business management.

**Brand philosophy:**

"Quiet luxury. Thoughtful details. Beautiful creations."

**Most important instruction:**

Build a real commercial full-stack business application, not a portfolio, not a static landing page and not a UI-only demonstration.