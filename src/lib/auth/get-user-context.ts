
import { createClient } from "@/lib/supabase/server";

export type RoleAssignment = {
  roleId: string;
  roleName: string;
  schoolId: string | null;
};

export type UserContext = {
  userId: string;
  profileId: string;
  email: string | null;
  fullName: string | null;
  schoolId: string | null;
  roleNames: string[];
  roleAssignments: RoleAssignment[];
  isSuperAdmin: boolean;
};

export async function getUserContext(): Promise<UserContext | null> {
  const supabase = await createClient();

  // 1. Verify authenticated Supabase identity.
  const {
    data: authData,
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !authData.user) {
    return null;
  }

  const authUserId = authData.user.id;

  // 2. Retrieve the active application profile.
  const {
    data: profile,
    error: profileError,
  } = await supabase
    .from("user_profiles")
    .select(
      "id, school_id, first_name, middle_name, last_name, status"
    )
    .eq("auth_user_id", authUserId)
    .maybeSingle();

  if (
    profileError ||
    !profile ||
    profile.status !== "active"
  ) {
    return null;
  }

  const fullName = [
    profile.first_name,
    profile.middle_name,
    profile.last_name,
  ]
    .filter(Boolean)
    .join(" ")
    .trim();

  // 3. Retrieve all role assignments.
  const {
    data: assignments,
    error: assignmentsError,
  } = await supabase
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
        .filter((id): id is string => Boolean(id))
    ),
  ];

  if (roleIds.length === 0) {
    return null;
  }

  // 4. Resolve role names.
  const {
    data: roles,
    error: rolesError,
  } = await supabase
    .from("roles")
    .select("id, name")
    .in("id", roleIds);

  if (rolesError) {
    return null;
  }

  const roleMap = new Map(
    (roles ?? []).map((role) => [
      role.id,
      String(role.name).toLowerCase(),
    ])
  );

  // 5. Build role assignments while enforcing school scope.
  const roleAssignments: RoleAssignment[] = [];

  for (const assignment of assignments ?? []) {
    const roleName = roleMap.get(assignment.role_id);

    if (!roleName) {
      continue;
    }

    if (roleName === "super_admin") {
      if (assignment.school_id !== null) {
        continue;
      }

      roleAssignments.push({
        roleId: assignment.role_id,
        roleName,
        schoolId: null,
      });

      continue;
    }

    if (
      !profile.school_id ||
      assignment.school_id !== profile.school_id
    ) {
      continue;
    }

    roleAssignments.push({
      roleId: assignment.role_id,
      roleName,
      schoolId: assignment.school_id,
    });
  }

  const isSuperAdmin = roleAssignments.some(
    (assignment) => assignment.roleName === "super_admin"
  );

  if (isSuperAdmin && profile.school_id !== null) {
    return null;
  }

  if (!isSuperAdmin && !profile.school_id) {
    return null;
  }

  if (roleAssignments.length === 0) {
    return null;
  }

  const roleNames = [
    ...new Set(
      roleAssignments.map((assignment) => assignment.roleName)
    ),
  ];

  return {
    userId: authUserId,
    profileId: profile.id,
    email: authData.user.email ?? null,
    fullName: fullName || null,
    schoolId: profile.school_id ?? null,
    roleNames,
    roleAssignments,
    isSuperAdmin,
  };
}
