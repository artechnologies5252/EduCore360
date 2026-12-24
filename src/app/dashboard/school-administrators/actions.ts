
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export type AdministratorResult = {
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

    // Confirm that the selected school exists and is active.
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

    // Retrieve the existing school_admin role.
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

    // Create the authenticated account.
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
        message: "Account creation failed. Check whether this email is already registered.",
      };
    }

    const authUserId = authData.user.id;

    // Create the user profile with the selected school.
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
      // Delete the Auth account. Its foreign-key cascade
      // also cleans up any associated profile or role records.
      await admin.auth.admin.deleteUser(authUserId);

      console.error("ADMINISTRATOR PROFILE CREATION FAILED:", profileError);

      return {
        success: false,
        message: "The administrator profile could not be created.",
      };
    }

    // Assign the school_admin role to the new profile.
    const { error: assignmentError } = await admin
      .from("user_roles")
      .insert({
        user_id: profile.id,
        role_id: role.id,
        school_id: school.id,
      });

    if (assignmentError) {
      // Removing the Auth user cascades to its profile and role records.
      await admin.auth.admin.deleteUser(authUserId);

      console.error("ADMINISTRATOR ROLE ASSIGNMENT FAILED:", assignmentError);

      return {
        success: false,
        message: "The administrator role could not be assigned. No account was retained.",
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

