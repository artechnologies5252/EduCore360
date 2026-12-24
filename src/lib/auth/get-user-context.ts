import { createClient } from "@/lib/supabase/server";

export type UserContext = {
  userId: string;
  email: string | null;
  schoolId: string | null;
  roleNames: string[];
};

export async function getUserContext(): Promise<UserContext | null> {
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();

  if (authError || !authData.user) return null;

  const userId = authData.user.id;

  // These columns are confirmed in the existing EduCore360 database.
  const { data: profile } = await supabase
    .from("user_profiles")
    .select("id, school_id")
    .eq("id", userId)
    .maybeSingle();

  const { data: assignments } = await supabase
    .from("user_roles")
    .select("role_id")
    .eq("user_id", userId);

  const roleIds = [...new Set((assignments ?? []).map((item) => item.role_id).filter(Boolean))];
  let roleNames: string[] = [];

  if (roleIds.length) {
    const { data: roles } = await supabase
      .from("roles")
      .select("name")
      .in("id", roleIds);

    roleNames = (roles ?? []).map((role) => role.name).filter(Boolean);
  }

  return {
    userId,
    email: authData.user.email ?? null,
    schoolId: profile?.school_id ?? null,
    roleNames,
  };
}
