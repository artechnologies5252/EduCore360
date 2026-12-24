# EduCore360 – Phase 1 Enhancement Upload Guide

This is an **add-on package** for the existing EduCore360 Next.js repository. It does not replace the starter project.

## Files in this package

- `src/lib/auth/get-user-context.ts` – reads the signed-in user, school assignment, and assigned role names.
- `src/app/dashboard/account/page.tsx` – read-only account page.
- `src/app/dashboard/account/loading.tsx` – loading state.
- `src/app/dashboard/account/error.tsx` – recoverable error state.

## Upload

1. Extract the ZIP file.
2. Open the existing `EduCore360` GitHub repository.
3. Upload the extracted `src` and `docs` folders into the repository root.
4. Allow GitHub to merge folders and add these new files. Do not delete existing files.
5. Commit with message: `Add account context and account page`.

## Route

After deployment, the page is available at:

`/dashboard/account`

If your dashboard sidebar has a navigation list, add an Account link pointing to `/dashboard/account`.

## Important compatibility note

The code expects the existing Supabase server helper at `src/lib/supabase/server.ts` to export `createClient`, as in the supplied starter package. It uses only confirmed database columns and relationships:
- `user_profiles.id`, `user_profiles.school_id`
- `user_roles.user_id`, `user_roles.role_id`
- `roles.id`, `roles.name`

The page is intentionally read-only. It does not create users, assign roles, or modify school records.

## Before testing

Confirm your Vercel environment variables are configured:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Never expose a Supabase service-role key in browser code or commit secrets to GitHub.
