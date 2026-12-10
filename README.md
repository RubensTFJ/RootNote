# RootNote

RootNote is a shared, deeply nested todo app for iOS, Android, and the web. It uses one Expo Router/TypeScript application and Supabase for authentication, Postgres authorization, Realtime, and account deletion.

## What is implemented

- Recursive task navigation with stable `/task/[taskId]` routes
- Responsive side-by-side or stacked task/comment panes
- Independently scrolling panes and an accessible touch, pointer, and keyboard divider
- Task completion, optimistic preview task creation, comments, comment editing, and author/owner controls
- Shared-with-me, global search, invitation, settings, sign-in, sign-up, and password-reset routes
- Editor/Contributor client permission helpers
- Platform-specific Supabase auth persistence (origin-scoped browser storage; chunked Keychain/Keystore-backed SecureStore on native)
- TanStack Query keys, Realtime invalidation, typed feature data modules, and RPC wrappers
- Postgres schema, closure table, role-aware RPCs, optimistic versions, RLS, invitation hashing/expiry, overlap checks, and Realtime publication
- Authenticated account-deletion Edge Function
- Jest unit tests, Playwright web flows, a Maestro native flow, and pgTAP schema checks

The app starts in a fully interactive preview workspace when Supabase environment variables are absent. With a configured Supabase project it uses real accounts, row-level-secured task data, invitations, and Realtime refresh automatically. Set `EXPO_PUBLIC_ROOTNOTE_PREVIEW_MODE=true` only when you intentionally want the demo workspace.

## Requirements

- Node 20.19.4+ or Node 22.13+
- npm
- Supabase CLI and Docker for local database work
- EAS CLI for native store builds

The repository is pinned to Expo SDK 56 because it is the newest stable SDK compatible with Node 20. Expo SDK 57 and 58 require Node 22.

## Run the preview

```bash
npm install
npm run web
```

Open the displayed URL. The default route is `/task/root`; `/task/launch` contains the richest seeded collaboration example.

Native development:

```bash
npm run ios
npm run android
```

## Connect Supabase

1. Copy `.env.example` to `.env` and set the project URL and publishable key.
2. Authenticate the CLI, link the project, and apply the backend:

```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
npx supabase config push
npx supabase functions deploy delete-account
```

3. Keep `rootnote://**` in the Auth redirect allowlist. Add the exact HTTPS URL when the web app gets a production domain.
4. Require verified email, leaked-password protection, and suitable Auth rate limits in the Supabase dashboard. The checked-in config sets a 12-character minimum password.
5. Keep `SUPABASE_SERVICE_ROLE_KEY` only in the Edge Function environment; never copy it into Expo variables.
6. Generate fresh database types after every migration and replace `src/lib/supabase/database.types.ts`.

## Android APK

The `preview` EAS profile produces an installable APK. Upload `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to the EAS `preview` environment, then build:

```bash
npx eas-cli login
npx eas-cli env:create --environment preview --name EXPO_PUBLIC_SUPABASE_URL
npx eas-cli env:create --environment preview --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
npx eas-cli build --platform android --profile preview
```

Download the APK from the build URL and open it on the Android device. The device may ask permission to install apps from the browser or file manager used to open it.

Never place a service-role key, database password, or invitation hash in an Expo environment variable.

## Checks

```bash
npm run typecheck
npm test
npm run lint
npm run export:web
npm run test:e2e:web
supabase test db
```

Playwright browsers must be installed separately with `npx playwright install` when the environment does not already provide them.

## Structure

- `src/app` — Expo Router screens
- `src/features` — auth, task, comment, search, sharing, and permission modules
- `src/components` — shared accessible UI and responsive shell
- `src/lib/supabase` — clients, generated-type baseline, and Realtime integration
- `supabase/migrations` — schema, closure maintenance, RPCs, grants, and RLS
- `supabase/functions/delete-account` — privileged self-deletion function
- `e2e/web` and `e2e/native` — Playwright and Maestro flows
- `docs/privacy-policy.md` — production privacy-policy draft with placeholders to replace

## Production checklist

Before a store or public release, complete the full multi-account authorization matrix against an empty Supabase project, replace placeholder domains and privacy contacts, configure Universal/App Links, add production EAS project identifiers and signing, run physical-device accessibility checks, and verify every auth/invitation callback on the exact allowed origins.
