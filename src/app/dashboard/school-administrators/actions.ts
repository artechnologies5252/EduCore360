"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export type AdministratorResult = {
  success: boolean;
  message: string;
};

export type AdministratorStatus = "active" | "inactive" | "suspended";

async function verifySuperAdmin(): Promise<{
  authorized: boolean;
  message: string;
  userId?: string;
}> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      authorized: false,
      message: "Your session has expired. Please sign in again.",
    };
  }

  const { data: isSuperAdmin, error } =
    await supabase.rpc("is_super_admin");

  if (error || isSuperAdmin !== true) {
    return {
      authorized: false,
      message: "You are not authorized to perform this action.",
    };
  }

  return {
    authorized: true,
    message: "",
    userId: user.id,
  };
}

export async function createSchoolAdministrator(
  formData: FormData
): Promise<AdministratorResult> {
  try {
    const authorization = await verifySuperAdmin();

    if (!authorization.authorized) {
      return {
        success: false,
        message: authorization.message,
      };
    }

    const firstName = String(formData.get("first_name") || "").trim();
    const lastName = String(formData.get("last_name") || "").trim();
    const middleName = String(formData.get("middle_name") || "").trim();
    const email = String(formData.get("email") || "")
      .trim()
      .toLowerCase();
    const phone = String(formData.get("phone") || "").trim();
    const password = String(formData.get("password") || "");
    const schoolId = String(formData.get("school_id") || "").trim();

    if (!firstName || !lastName || !email || !password || !schoolId) {
      return {
        success: false,
        message: "Please complete all required fields.",
      };
    }

    if (firstName.length > 100 || lastName.length > 100) {
      return {
        success: false,
        message: "First name or last name is too long.",
      };
    }

    if (middleName.length > 100 || phone.length > 30) {
      return {
        success: false,
        message: "Middle name or phone number is too long.",
      };
    }

    if (email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return {
        success: false,
        message: "Please enter a valid email address.",
      };
    }

    if (password.length < 12 || password.length > 72) {
      return {
        success: false,
        message: "Password must contain between 12 and 72 characters.",
      };
    }

    const admin = createAdminClient();

    const { data: school, error: schoolError } = await admin
      .from("schools")
      .select("id, name, status")
      .eq("id", schoolId)
      .maybeSingle();

    if (schoolError || !school || school.status !== "active") {
      return {
        success: false,
        message: "The selected school does not exist or is not active.",
      };
    }

    const { data: role, error: roleError } = await admin
      .from("roles")
      .select("id")
      .eq("name", "school_admin")
      .maybeSingle();

    if (roleError || !role) {
      return {
        success: false,
        message: "The School Administrator role could not be found.",
      };
    }

    const { data: authData, error: authCreateError } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          first_name: firstName,
          last_name: lastName,
        },
      });

    if (authCreateError || !authData.user) {
      return {
        success: false,
        message:
          "Account creation failed. Check whether this email is already registered.",
      };
    }

    const authUserId = authData.user.id;

    const { data: profile, error: profileError } = await admin
      .from("user_profiles")
      .insert({
        auth_user_id: authUserId,
        school_id: school.id,
        first_name: firstName,
        last_name: lastName,
        middle_name: middleName || null,
        phone: phone || null,
        status: "active",
      })
      .select("id")
      .single();

    if (profileError || !profile) {
      const { error: cleanupError } =
        await admin.auth.admin.deleteUser(authUserId);

      if (cleanupError) {
        console.error("AUTH ACCOUNT CLEANUP FAILED:", cleanupError);
      }

      console.error("ADMINISTRATOR PROFILE CREATION FAILED:", profileError);

      return {
        success: false,
        message: "The administrator profile could not be created.",
      };
    }

    const { error: assignmentError } = await admin
      .from("user_roles")
      .insert({
        user_id: profile.id,
        role_id: role.id,
        school_id: school.id,
      });

    if (assignmentError) {
      const { error: cleanupError } =
        await admin.auth.admin.deleteUser(authUserId);

      if (cleanupError) {
        console.error("AUTH ACCOUNT CLEANUP FAILED:", cleanupError);
      }

      console.error("ADMINISTRATOR ROLE ASSIGNMENT FAILED:", assignmentError);

      return {
        success: false,
        message:
          "The administrator role could not be assigned. Please check the database configuration.",
      };
    }

    revalidatePath("/dashboard/school-administrators");
    revalidatePath("/dashboard");

    return {
      success: true,
      message: `${firstName} ${lastName} has been registered as an administrator for ${school.name}.`,
    };
  } catch (error) {
    console.error("SCHOOL ADMINISTRATOR CREATION ERROR:", error);

    return {
      success: false,
      message: "An unexpected error occurred. Please try again.",
    };
  }
}

export async function updateSchoolAdministratorStatus(
  profileId: string,
  newStatus: AdministratorStatus
): Promise<AdministratorResult> {
  try {
    const authorization = await verifySuperAdmin();

    if (!authorization.authorized || !authorization.userId) {
      return {
        success: false,
        message: authorization.message,
      };
    }

    if (!profileId || profileId.length > 100) {
      return {
        success: false,
        message: "Invalid administrator account.",
      };
    }

    if (!["active", "inactive", "suspended"].includes(newStatus)) {
      return {
        success: false,
        message: "Invalid administrator status.",
      };
    }

    const admin = createAdminClient();

    const { data: role, error: roleError } = await admin
      .from("roles")
      .select("id")
      .eq("name", "school_admin")
      .maybeSingle();

    if (roleError || !role) {
      return {
        success: false,
        message: "The School Administrator role could not be found.",
      };
    }

    const { data: profile, error: profileError } = await admin
      .from("user_profiles")
      .select("id, auth_user_id, first_name, last_name, status")
      .eq("id", profileId)
      .maybeSingle();

    if (profileError || !profile) {
      return {
        success: false,
        message: "Administrator account could not be found.",
      };
    }

    if (profile.auth_user_id === authorization.userId) {
      return {
        success: false,
        message: "You cannot change your own account status.",
      };
    }

    const { data: assignment, error: assignmentError } = await admin
      .from("user_roles")
      .select("id")
      .eq("user_id", profile.id)
      .eq("role_id", role.id)
      .maybeSingle();

    if (assignmentError || !assignment) {
      return {
        success: false,
        message: "This account is not assigned the School Administrator role.",
      };
    }

    if (profile.status === newStatus) {
      return {
        success: true,
        message: "The administrator already has this status.",
      };
    }

    // Block sign-in for inactive and suspended accounts.
    // Reactivation removes the Auth ban.
    const banDuration =
      newStatus === "active" ? "none" : "876000h";

    const { error: authUpdateError } =
      await admin.auth.admin.updateUserById(profile.auth_user_id, {
        ban_duration: banDuration,
      });

    if (authUpdateError) {
      console.error("ADMINISTRATOR AUTH STATUS UPDATE FAILED:", authUpdateError);

      return {
        success: false,
        message: "The administrator's authentication status could not be updated.",
      };
    }

    // Update the administrator profile status.
    const { error: statusError } = await admin
      .from("user_profiles")
      .update({
        status: newStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", profile.id);

    if (statusError) {
      console.error("ADMINISTRATOR PROFILE STATUS UPDATE FAILED:", statusError);

      // Attempt to restore the previous authentication state.
      const previousBanDuration =
        profile.status === "active" ? "none" : "876000h";

      const { error: rollbackError } =
        await admin.auth.admin.updateUserById(profile.auth_user_id, {
          ban_duration: previousBanDuration,
        });

      if (rollbackError) {
        console.error("ADMINISTRATOR AUTH ROLLBACK FAILED:", rollbackError);
      }

      return {
        success: false,
        message: "The administrator status could not be saved.",
      };
    }

    revalidatePath("/dashboard/school-administrators");
    revalidatePath("/dashboard");

    return {
      success: true,
      message: `${profile.first_name} ${profile.last_name} is now ${newStatus}.`,
    };
  } catch (error) {
    console.error("ADMINISTRATOR STATUS UPDATE ERROR:", error);

    return {
      success: false,
      message: "An unexpected error occurred. Please try again.",
    };
  }
}
