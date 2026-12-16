# Coding World

A Coding World learning platform built with Next.js App Router, TypeScript, Tailwind CSS, Framer Motion, GSAP, and Lucide.

## Run locally

```powershell
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Validate before deployment with:

```powershell
npm run lint
npm run typecheck
npm run build
```

## Replaceable assets and configuration

- Replace `public/images/founder-placeholder.svg` with Satyam's approved portrait, then update `founderImage` in `src/lib/site.ts`. The current illustration is explicitly a placeholder, not a photograph.
- The header and sign-in dialog use `public/images/logo.webp`; the favicon is `public/images/favicon.png`.
- The public contact email is `support.codingworld@gmail.com` and can be overridden with `NEXT_PUBLIC_CONTACT_EMAIL`.
- Authentication uses a first-party MongoDB API with hashed passwords, opaque database sessions, and email OTP. Configure `MONGODB_URI` for MongoDB Atlas or another replica set, `MONGODB_DB`, `AUTH_SECRET` (at least 32 random characters), and Gmail SMTP values in `.env.local`. Environment files are ignored by Git. Never commit credentials.
- The admin workspace is available at `/admin/login`. Configure `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and a separate random `ADMIN_SESSION_SECRET` (at least 32 characters) in `.env.local`; there is no built-in admin password. Course, lecture, learner, order, and enrollment data is stored in MongoDB. Admins can group lectures into named course modules, edit course details, archive/reactivate courses, and edit or remove lectures. Existing ungrouped lectures are shown in a legacy “Course content” module. Archiving preserves learner access and purchase history; removing/replacing lecture media only changes the course record and leaves Bunny files in storage. Configure `BUNNY_STREAM_LIBRARY_ID` and `BUNNY_STREAM_API_KEY` for lecture videos, and `BUNNY_STORAGE_ZONE`, `BUNNY_STORAGE_API_KEY`, `BUNNY_STORAGE_HOST`, and `BUNNY_STORAGE_CDN_URL` for uploaded resources and thumbnails. Video files use short-lived, server-signed Bunny TUS uploads directly from the browser, so the Stream API key is not exposed and large video bodies do not pass through the app server. Upload progress is shown for videos, thumbnails, and resources. `BUNNY_STORAGE_ZONE` must be the zone name, `BUNNY_STORAGE_API_KEY` the Storage Zone password (not the account or Stream API key), and the host must match the zone's region. Resource files are limited to 25 MB each; course and lecture thumbnails support JPG, PNG, or WebP up to 5 MB.
- The public course catalog is at `/courses`; learner registration and email verification are required before checkout. Successful purchases grant access to `/my-learning` and the enrolled course player. Set `PAYMENT_CONFIG_ENCRYPTION_KEY` to a cryptographically random 32-byte value encoded as 64 hex characters before adding gateway credentials in Admin → Payments. In the payment settings, configure Razorpay, Stripe, or PayPal test credentials first and register the displayed `/api/payments/webhooks/{provider}` endpoint with the provider. Enable `payment.captured` for Razorpay, `checkout.session.completed` and `checkout.session.async_payment_succeeded` for Stripe, and `PAYMENT.CAPTURE.COMPLETED` for PayPal. Verify sandbox checkouts and webhook delivery end-to-end before switching to live mode. Provider merchant eligibility, tax, refund, privacy, and consumer-law requirements must be confirmed for your operating region before launch.
- Update the editable resource entries in `src/lib/notes.ts` when genuine notes or downloads are available.
- Update the beginner-to-advanced learning sequences and per-roadmap SEO copy in `src/lib/roadmaps.ts`.
- Verified Coding World social profiles are configured in `src/lib/site.ts` and featured on the homepage and footer.
- The generated social sharing image is in `src/app/opengraph-image.tsx`.

Email verification codes expire after 10 minutes, are stored as keyed hashes, and are rate-limited. Accounts cannot sign in until their email is verified. The contact form is a client-side validation demo only. It does not send or store submissions.
