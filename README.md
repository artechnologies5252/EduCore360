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

## Student management module — implementation update

The student module now includes:

- School-scoped student directory, search and status filtering.
- Student registration and editing, with database-compatible lowercase gender values (`male`, `female`, `other`).
- All database-supported student statuses: `active`, `inactive`, `graduated`, `transferred`, and `withdrawn`.
- Dedicated student profile pages at `/dashboard/students/[id]`.
- Academic-session enrolment with optional term and class arm selection.
- Guardian registration or selection, followed by a student–guardian link with relationship, primary-guardian and notification settings.

The implementation follows the supplied database constraints: admission numbers are unique per school; each student may have one enrolment per academic session; and a guardian may be linked only once to a given student. The UI checks these cases for clearer feedback, while PostgreSQL constraints remain authoritative.

No database tables, columns, constraints, foreign keys, or RLS policies are changed by this implementation. Queries and writes include the current school ID, and Supabase RLS remains the security boundary. The UI exposes management actions only to accounts whose loaded role names are `super_admin`, `school_admin`, or `principal`; the database policies must still authorize each operation.

### Student module files changed

- `src/components/students/students-workspace.tsx` — directory, registration, editing and status management.
- `src/components/students/student-profile-workspace.tsx` — profile, enrolments and guardian linking.
- `src/app/dashboard/students/page.tsx` — directory route and role-aware management controls.
- `src/app/dashboard/students/[id]/page.tsx` — individual profile route.

### Recommended verification before production

1. Sign in as a school administrator and register a test student.
2. Confirm that gender is stored in lowercase and that each of the five student statuses is accepted.
3. Try reusing an admission number in the same school (it should be rejected), then in a different school (the database constraint permits it).
4. Enrol the test student in a session and confirm a second enrolment in that same session is rejected.
5. Link an existing guardian, then try linking that same guardian again (the duplicate link should be rejected).
6. Create and link a new guardian.
7. Sign in with a read-only role and confirm the directory/profile can be viewed while management controls are hidden; verify RLS denies unauthorized writes.
8. Test with separate school accounts to confirm tenant isolation.

This source archive was syntax-checked for the updated TypeScript/TSX files. A full Next.js build was not completed in this environment because project dependencies could not be installed here. Run `npm install` and `npm run build` in your development environment before deployment.
