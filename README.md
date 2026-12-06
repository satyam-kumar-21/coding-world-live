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
- Authentication uses a first-party MongoDB API with hashed passwords, opaque database sessions, and email OTP. Configure `MONGODB_URI` for MongoDB Atlas or another replica set, `MONGODB_DB`, `AUTH_SECRET` (at least 32 random characters), and Gmail SMTP values in `.env.local`. Environment files are ignored by Git. Use a newly rotated Gmail app password for `SMTP_APP_PASSWORD`; never commit credentials.
- Update the editable resource entries in `src/lib/notes.ts` when genuine notes or downloads are available.
- Update the beginner-to-advanced learning sequences and per-roadmap SEO copy in `src/lib/roadmaps.ts`.
- Verified Coding World social profiles are configured in `src/lib/site.ts` and featured on the homepage and footer.
- The generated social sharing image is in `src/app/opengraph-image.tsx`.

Email verification codes expire after 10 minutes, are stored as keyed hashes, and are rate-limited. Accounts cannot sign in until their email is verified. The contact form is a client-side validation demo only. It does not send or store submissions. Course categories and notes are marked as planned rather than available.
