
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
      return { success: false, message: "Select a user and a role." };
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
      return { success: false, message: "The selected user could not be found." };
    }

    if (roleError || !role) {
      return { success: false, message: "The selected role could not be found." };
    }

    if (role.name === "super_admin") {
      return {
        success: false,
        message: "Super Admin assignments cannot be changed here.",
      };
    }

    if (!profile.school_id) {
      return {
        success: false,
        message: "This user has no assigned school.",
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
          "The role could not be assigned. Verify the user's school and role permissions.",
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

export async function removeUserRole(
  profileId: string,
  roleId: string
): Promise<RoleActionResult> {
  try {
    await verifySuperAdmin();

    if (!profileId || !roleId) {
      return { success: false, message: "Invalid user or role selection." };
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
      return { success: false, message: "The selected user could not be found." };
    }

    if (roleError || !role) {
      return { success: false, message: "The selected role could not be found." };
    }

    if (role.name === "super_admin") {
      return {
        success: false,
        message: "The Super Admin role is protected and cannot be removed here.",
      };
    }

    const { data: assignment, error: assignmentError } = await admin
      .from("user_roles")
      .select("id, school_id")
      .eq("user_id", profileId)
      .eq("role_id", roleId)
      .maybeSingle();

    if (assignmentError || !assignment) {
      return {
        success: false,
        message: "This role assignment could not be found.",
      };
    }

    if (role.name === "school_admin") {
      const { count, error: countError } = await admin
        .from("user_roles")
        .select("id", { count: "exact", head: true })
        .eq("role_id", roleId)
        .eq("school_id", assignment.school_id);

      if (countError) {
        return {
          success: false,
          message: "Unable to verify the school's administrator coverage.",
        };
      }

      if ((count ?? 0) <= 1) {
        return {
          success: false,
          message:
            "This is the school's last School Admin. Assign another School Admin before removing this role.",
        };
      }
    }

    const { error: deleteError } = await admin
      .from("user_roles")
      .delete()
      .eq("user_id", profileId)
      .eq("role_id", roleId)
      .eq("school_id", assignment.school_id);

    if (deleteError) {
      console.error("Role removal error:", deleteError);

      return {
        success: false,
        message: "The role could not be removed.",
      };
    }

    revalidatePath("/dashboard/users-roles");
    revalidatePath("/dashboard");

    return {
      success: true,
      message: `${role.name.replaceAll("_", " ")} removed successfully.`,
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
