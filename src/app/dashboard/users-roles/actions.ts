
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export type RoleActionResult = {
  success: boolean;
  message: string;
};

async function verifySuperAdmin() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  const { data: isSuperAdmin, error } =
    await supabase.rpc("is_super_admin");

  if (error || !isSuperAdmin) {
    throw new Error("You are not authorized to manage user roles.");
  }
}

export async function assignUserRole(
  profileId: string,
  roleId: string
): Promise<RoleActionResult> {
  try {
    await verifySuperAdmin();

    if (!profileId || !roleId) {
      return {
        success: false,
        message: "Select a user and a role.",
      };
    }

    const admin = createAdminClient();

    const [{ data: profile, error: profileError }, { data: role, error: roleError }] =
      await Promise.all([
        admin
          .from("user_profiles")
          .select("id, school_id")
          .eq("id", profileId)
          .maybeSingle(),

        admin
          .from("roles")
          .select("id, name")
          .eq("id", roleId)
          .maybeSingle(),
      ]);

    if (profileError || !profile) {
      return {
        success: false,
        message: "The selected user could not be found.",
      };
    }

    if (roleError || !role) {
      return {
        success: false,
        message: "The selected role could not be found.",
      };
    }

    // Super Admin is a protected platform-level role.
    if (role.name === "super_admin") {
      return {
        success: false,
        message: "Super Admin assignments cannot be changed here.",
      };
    }

    // School-based roles require an existing school assignment.
    if (!profile.school_id) {
      return {
        success: false,
        message:
          "This user has no assigned school. Assign a school before adding a school-based role.",
      };
    }

    const { data: existing, error: existingError } = await admin
      .from("user_roles")
      .select("id")
      .eq("user_id", profileId)
      .eq("role_id", roleId)
      .maybeSingle();

    if (existingError) {
      return {
        success: false,
        message: "Unable to verify existing role assignments.",
      };
    }

    if (existing) {
      return {
        success: false,
        message: "This user already has that role.",
      };
    }

    const { error: insertError } = await admin
      .from("user_roles")
      .insert({
        user_id: profileId,
        role_id: roleId,
        school_id: profile.school_id,
      });

    if (insertError) {
      console.error("Role assignment error:", insertError);

      return {
        success: false,
        message:
          "The role could not be assigned. Please verify the user's school and role permissions.",
      };
    }

    revalidatePath("/dashboard/users-roles");
    revalidatePath("/dashboard");

    return {
      success: true,
      message: `${role.name.replaceAll("_", " ")} assigned successfully.`,
    };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "An unexpected error occurred.",
    };
  }
}
