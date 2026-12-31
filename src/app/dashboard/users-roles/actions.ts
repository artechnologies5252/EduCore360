"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export type RoleActionResult = {
  success: boolean;
  message: string;
};

export type AccountStatus = "active" | "inactive" | "suspended";

async function verifySuperAdmin(): Promise<string> {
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
    throw new Error("You are not authorized to manage platform users.");
  }

  return user.id;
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

    const [
      { data: profile, error: profileError },
      { data: role, error: roleError },
    ] = await Promise.all([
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
      return {
        success: false,
        message: "Invalid user or role selection.",
      };
    }

    const admin = createAdminClient();

    const [
      { data: profile, error: profileError },
      { data: role, error: roleError },
    ] = await Promise.all([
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

    // Protect the user's final assigned role.
    const { count: userRoleCount, error: userRoleCountError } = await admin
      .from("user_roles")
      .select("id", { count: "exact", head: true })
      .eq("user_id", profileId);

    if (userRoleCountError) {
      return {
        success: false,
        message: "Unable to verify the user's role assignments.",
      };
    }

    if ((userRoleCount ?? 0) <= 1) {
      return {
        success: false,
        message:
          "This is the user's only assigned role. Assign another role before removing it.",
      };
    }

    // Protect the school's last School Admin.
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

export async function updateUserAccountStatus(
  profileId: string,
  newStatus: AccountStatus
): Promise<RoleActionResult> {
  try {
    const currentAuthUserId = await verifySuperAdmin();

    if (!profileId) {
      return {
        success: false,
        message: "A valid user must be selected.",
      };
    }

    if (!["active", "inactive", "suspended"].includes(newStatus)) {
      return {
        success: false,
        message: "Invalid account status selected.",
      };
    }

    const admin = createAdminClient();

    const { data: profile, error: profileError } = await admin
      .from("user_profiles")
      .select("id, auth_user_id, school_id, status")
      .eq("id", profileId)
      .maybeSingle();

    if (profileError || !profile) {
      return {
        success: false,
        message: "The selected user could not be found.",
      };
    }

    // Prevent the current Super Admin from disabling their own account.
    if (
      profile.auth_user_id === currentAuthUserId &&
      newStatus !== "active"
    ) {
      return {
        success: false,
        message: "You cannot deactivate or suspend your own account.",
      };
    }

    // Find all roles assigned to this account.
    const { data: assignments, error: assignmentsError } = await admin
      .from("user_roles")
      .select("role_id")
      .eq("user_id", profileId);

    if (assignmentsError) {
      return {
        success: false,
        message: "Unable to verify this user's account permissions.",
      };
    }

    const roleIds = (assignments || []).map((item) => item.role_id);

    if (roleIds.length > 0) {
      const { data: assignedRoles, error: rolesError } = await admin
        .from("roles")
        .select("id, name")
        .in("id", roleIds);

      if (rolesError) {
        return {
          success: false,
          message: "Unable to verify this user's assigned roles.",
        };
      }

      // Super Admin accounts cannot be modified here.
      if (assignedRoles?.some((role) => role.name === "super_admin")) {
        return {
          success: false,
          message:
            "Super Admin accounts are protected and cannot be modified here.",
        };
      }
    }

    if (profile.status === newStatus) {
      return {
        success: true,
        message: `This account is already ${newStatus}.`,
      };
    }

    // Active accounts are unbanned; inactive and suspended accounts are banned.
    const newBanDuration =
      newStatus === "active" ? "none" : "876000h";

    const previousBanDuration =
      profile.status === "active" ? "none" : "876000h";

    const { error: authUpdateError } =
      await admin.auth.admin.updateUserById(profile.auth_user_id, {
        ban_duration: newBanDuration,
      });

    if (authUpdateError) {
      console.error("Authentication status update error:", authUpdateError);

      return {
        success: false,
        message:
          "Authentication access could not be updated. The account status was not changed.",
      };
    }

    const { error: databaseUpdateError } = await admin
      .from("user_profiles")
      .update({
        status: newStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", profileId);

    if (databaseUpdateError) {
      console.error("Profile status update error:", databaseUpdateError);

      // Restore the previous authentication access if the profile update fails.
      const { error: rollbackError } =
        await admin.auth.admin.updateUserById(profile.auth_user_id, {
          ban_duration: previousBanDuration,
        });

      if (rollbackError) {
        console.error("Authentication rollback error:", rollbackError);
      }

      return {
        success: false,
        message:
          "The profile status could not be updated. Authentication access was restored where possible.",
      };
    }

    revalidatePath("/dashboard/users-roles");
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/school-administrators");

    return {
      success: true,
      message: `Account ${newStatus} successfully.`,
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

export type CreateSchoolUserInput = {
  firstName: string;
  lastName: string;
  middleName?: string;
  email: string;
  phone?: string;
  schoolId: string;
  roleId: string;
  temporaryPassword: string;
};

export async function createSchoolUserAccount(
  input: CreateSchoolUserInput
): Promise<RoleActionResult> {
  let createdAuthUserId: string | null = null;
  let createdProfileId: string | null = null;

  try {
    await verifySuperAdmin();

    const firstName = input.firstName?.trim();
    const lastName = input.lastName?.trim();
    const email = input.email?.trim().toLowerCase();
    const schoolId = input.schoolId?.trim();
    const roleId = input.roleId?.trim();
    const password = input.temporaryPassword;

    if (
      !firstName ||
      !lastName ||
      !email ||
      !schoolId ||
      !roleId ||
      !password
    ) {
      return {
        success: false,
        message: "Complete all required account details.",
      };
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return {
        success: false,
        message: "Enter a valid email address.",
      };
    }

    if (password.length < 12) {
      return {
        success: false,
        message:
          "The temporary password must contain at least 12 characters.",
      };
    }

    if (password.length > 72) {
      return {
        success: false,
        message: "The password must not exceed 72 characters.",
      };
    }

    const admin = createAdminClient();

    // Confirm that the selected school exists.
    const { data: school, error: schoolError } = await admin
      .from("schools")
      .select("id")
      .eq("id", schoolId)
      .maybeSingle();

    if (schoolError || !school) {
      return {
        success: false,
        message: "The selected school could not be found.",
      };
    }

    // Confirm that the selected role exists.
    const { data: role, error: roleError } = await admin
      .from("roles")
      .select("id, name")
      .eq("id", roleId)
      .maybeSingle();

    if (roleError || !role) {
      return {
        success: false,
        message: "The selected role could not be found.",
      };
    }

    if (role.name === "super_admin") {
      return {
        success: false,
        message:
          "Super Admin accounts cannot be created through school user management.",
      };
    }

    // Teacher, student and parent accounts must be linked to
    // their existing institutional records. Do not create
    // unlinked accounts for these roles through this action.
    if (["teacher", "student", "parent"].includes(role.name)) {
      return {
        success: false,
        message:
          "Use the linked institutional account creation workflow for teachers, students and parents.",
      };
    }

    // Create the Supabase Auth account.
    const { data: authResult, error: authError } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          first_name: firstName,
          last_name: lastName,
        },
      });

    if (authError || !authResult.user) {
      console.error("Auth account creation error:", authError);

      return {
        success: false,
        message:
          authError?.message ||
          "The login account could not be created.",
      };
    }

    createdAuthUserId = authResult.user.id;

    // Create the application profile and link it to Auth.
    const { data: profile, error: profileError } = await admin
      .from("user_profiles")
      .insert({
        auth_user_id: createdAuthUserId,
        first_name: firstName,
        last_name: lastName,
        middle_name: input.middleName?.trim() || null,
        phone: input.phone?.trim() || null,
        school_id: schoolId,
        status: "active",
      })
      .select("id")
      .single();

    if (profileError || !profile) {
      console.error("User profile creation error:", profileError);

      // Remove the Auth account if profile creation fails.
      const { error: rollbackError } =
        await admin.auth.admin.deleteUser(createdAuthUserId);

      if (rollbackError) {
        console.error("Auth rollback error:", rollbackError);
      }

      createdAuthUserId = null;

      return {
        success: false,
        message:
          "The account login was created, but its user profile could not be saved. The login creation was rolled back where possible.",
      };
    }

    createdProfileId = profile.id;

    // user_roles.user_id references user_profiles.id,
    // not the Supabase Auth UUID.
    const { error: assignmentError } = await admin
      .from("user_roles")
      .insert({
        user_id: createdProfileId,
        role_id: roleId,
        school_id: schoolId,
      });

    if (assignmentError) {
      console.error("Initial role assignment error:", assignmentError);

      // Roll back the profile and Auth account if role
      // assignment fails, avoiding an unusable partial account.
      const { error: profileRollbackError } = await admin
        .from("user_profiles")
        .delete()
        .eq("id", createdProfileId);

      if (profileRollbackError) {
        console.error(
          "Profile rollback error:",
          profileRollbackError
        );
      }

      const { error: authRollbackError } =
        await admin.auth.admin.deleteUser(createdAuthUserId);

      if (authRollbackError) {
        console.error("Auth rollback error:", authRollbackError);
      }

      createdProfileId = null;
      createdAuthUserId = null;

      return {
        success: false,
        message:
          "The user role could not be assigned. Account creation was rolled back where possible.",
      };
    }

    revalidatePath("/dashboard/users-roles");
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/school-administrators");

    return {
      success: true,
      message: `${firstName} ${lastName}'s account was created successfully with the ${role.name.replaceAll("_", " ")} role.`,
    };
  } catch (error) {
    console.error("Create school user error:", error);

    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "An unexpected error occurred while creating the account.",
    };
  }
}
