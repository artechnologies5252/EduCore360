
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import UsersRolesClient from "./users-roles-client";

export type UserRoleRecord = {
  id: string;
  name: string;
  description: string | null;
};

export type SchoolRecord = {
  id: string;
  name: string;
  code: string | null;
};

export type UserRecord = {
  id: string;
  auth_user_id: string;
  first_name: string;
  last_name: string;
  middle_name: string | null;
  email: string;
  phone: string | null;
  school_id: string | null;
  school_name: string;
  status: string;
  roles: string[];
  created_at: string;
};

export default async function UsersRolesPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: isSuperAdmin } = await supabase.rpc("is_super_admin");

  if (!isSuperAdmin) redirect("/dashboard");

  const admin = createAdminClient();

  const [
    profilesResult,
    rolesResult,
    assignmentsResult,
    schoolsResult,
  ] = await Promise.all([
    admin
      .from("user_profiles")
      .select(
        "id, auth_user_id, first_name, last_name, middle_name, phone, school_id, status, created_at"
      )
      .order("created_at", { ascending: false }),

    admin
      .from("roles")
      .select("id, name, description")
      .order("name"),

    admin
      .from("user_roles")
      .select("user_id, role_id, school_id"),

    admin
      .from("schools")
      .select("id, name, code")
      .order("name"),
  ]);

  if (profilesResult.error) {
    throw new Error("Unable to load platform users.");
  }

  if (rolesResult.error || assignmentsResult.error || schoolsResult.error) {
    throw new Error("Unable to load user roles and school information.");
  }

  const authUsers: {
    id: string;
    email?: string;
  }[] = [];

  let page = 1;
  const perPage = 1000;

  while (true) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage,
    });

    if (error) {
      throw new Error("Unable to retrieve user email addresses.");
    }

    authUsers.push(
      ...data.users.map((authUser) => ({
        id: authUser.id,
        email: authUser.email,
      }))
    );

    if (data.users.length < perPage) break;
    page++;
  }

  const emailMap = new Map(
    authUsers.map((authUser) => [
      authUser.id,
      authUser.email || "",
    ])
  );

  const roleMap = new Map(
    rolesResult.data.map((role) => [role.id, role.name])
  );

  const schoolMap = new Map(
    schoolsResult.data.map((school) => [school.id, school.name])
  );

  const assignmentsMap = new Map<string, string[]>();

  for (const assignment of assignmentsResult.data) {
    const roleName = roleMap.get(assignment.role_id);

    if (!roleName) continue;

    const existing = assignmentsMap.get(assignment.user_id) || [];

    existing.push(roleName);

    assignmentsMap.set(assignment.user_id, existing);
  }

  const users: UserRecord[] = profilesResult.data.map((profile) => ({
    id: profile.id,
    auth_user_id: profile.auth_user_id,
    first_name: profile.first_name,
    last_name: profile.last_name,
    middle_name: profile.middle_name,
    email: emailMap.get(profile.auth_user_id) || "",
    phone: profile.phone,
    school_id: profile.school_id,
    school_name: profile.school_id
      ? schoolMap.get(profile.school_id) || "Unknown School"
      : "Platform Level",
    status: profile.status,
    roles: assignmentsMap.get(profile.id) || [],
    created_at: profile.created_at,
  }));

  const schools: SchoolRecord[] = schoolsResult.data.map((school) => ({
    id: school.id,
    name: school.name,
    code: school.code,
  }));

  return (
    <UsersRolesClient
      users={users}
      availableRoles={rolesResult.data}
      totalSchools={schools.length}
      schools={schools}
    />
  );
}
