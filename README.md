# EduCore360 School Management System

A Next.js + TypeScript application foundation for EduCore360, using Supabase Auth and the existing Supabase database.

## Current contents

- Supabase browser and server clients using `@supabase/ssr`
- Authenticated dashboard route protection
- Email/password sign-in
- Responsive dashboard shell and navigation
- Initial route foundations for the major school-management modules
- Environment-variable template and Git ignore rules

**Important:** This is the first application foundation, not a finished production school system. The module pages are intentionally marked as foundations until their forms, queries, validation, permissions and workflows are implemented against the confirmed database schema.

## Requirements

- Node.js 20.9 or later
- npm
- Existing EduCore360 Supabase project

## Run locally

1. Extract the project.
2. Copy `.env.example` to `.env.local`.
3. Add the Supabase Project URL and anon/publishable key from the Supabase project settings.
4. Install dependencies:

   ```bash
   npm install
   ```

5. Start the development server:

   ```bash
   npm run dev
   ```

6. Open http://localhost:3000.

## Supabase setup notes

- This app uses Supabase email/password authentication.
- The signed-in Auth user's UUID is expected to match `user_profiles.id`, consistent with the database helper-function design.
- A corresponding `user_profiles` row and valid role assignment must exist before the account can use school data.
- Keep Row Level Security enabled.
- Do not add a Supabase `service_role` key to this app or any `NEXT_PUBLIC_` variable.
- Do not use real student data until authorization and privacy tests have passed.

## Existing GitHub repository

To add this starter to an existing repository, extract the ZIP and copy its contents into the repository's project root. Review existing files before replacing them. Preserve any existing `.git`, repository configuration, workflows and project-specific files. Then commit and push using your normal Git workflow.

## Development sequence

1. Confirm actual column definitions, constraints and relationships for each module.
2. Add generated Supabase database types.
3. Implement school setup and user/role provisioning.
4. Implement CRUD workflows with validation and least-privilege access.
5. Add automated tests for authentication, tenant isolation and role permissions.
6. Complete the remaining financial safeguards and audit logging.
7. Deploy a staging environment to Vercel and verify before production.

## Security

Never commit `.env.local`, passwords, access tokens, private keys, or service-role credentials. The `.env.example` file contains placeholders only.
