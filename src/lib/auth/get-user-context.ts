
import { createClient } from "@/lib/supabase/server";

export type UserContext = {
  userId: string;
  email: string | null;
  schoolId: string | null;
  roleNames: string[];
};

export async function getUserContext(): Promise<UserContext | null> {
  const supabase = await createClient();

  const { data: authData, error: authError } =
    await supabase.auth.getUser();

  if (authError || !authData.user) {
    return null;
  }

  const authUserId = authData.user.id;

  const { data: profile, error: profileError } = await supabase
    .from("user_profiles")
    .select("id, school_id, status")
    .eq("auth_user_id", authUserId)
    .maybeSingle();

  if (profileError || !profile || profile.status !== "active") {
    return null;
  }

  const { data: assignments, error: assignmentsError } = await supabase
    .from("user_roles")
    .select("role_id, school_id")
    .eq("user_id", profile.id);

  if (assignmentsError) {
    return null;
  }

  const roleIds = [
    ...new Set(
      (assignments ?? [])
        .map((item) => item.role_id)
        .filter(Boolean)
    ),
  ];

  let roleNames: string[] = [];

  if (roleIds.length > 0) {
    const { data: roles, error: rolesError } = await supabase
      .from("roles")
      .select("id, name")
      .in("id", roleIds);

    if (rolesError) {
      return null;
    }

    const roleMap = new Map(
      (roles ?? []).map((role) => [role.id, role.name])
    );

    roleNames = [
      ...new Set(
        (assignments ?? [])
          .map((assignment) => {
            const name = roleMap.get(assignment.role_id);

            if (
              name === "super_admin" &&
              assignment.school_id !== null
            ) {
              return null;
            }

            return name ?? null;
          })
          .filter((name): name is string => Boolean(name))
      ),
    ];
  }

  return {
    userId: authUserId,
    email: authData.user.email ?? null,
    schoolId: profile.school_id ?? null,
    roleNames,
  };
}
