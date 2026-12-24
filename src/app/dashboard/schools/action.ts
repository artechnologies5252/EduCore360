
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export type SchoolRegistrationResult = {
  success: boolean;
  message: string;
};

export async function registerSchool(
  formData: FormData
): Promise<SchoolRegistrationResult> {
  try {
    // 1. Verify the authenticated user.
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return {
        success: false,
        message: "Your session has expired. Please sign in again.",
      };
    }

    // 2. Verify super administrator privileges.
    const { data: isSuperAdmin, error: roleError } =
      await supabase.rpc("is_super_admin");

    if (roleError || isSuperAdmin !== true) {
      return {
        success: false,
        message: "You are not authorized to register schools.",
      };
    }

    // 3. Validate submitted information.
    const name = String(formData.get("name") || "").trim();
    const code = String(formData.get("code") || "")
      .trim()
      .toUpperCase();
    const email = String(formData.get("email") || "").trim();
    const phone = String(formData.get("phone") || "").trim();
    const address = String(formData.get("address") || "").trim();

    if (!name || !code) {
      return {
        success: false,
        message: "School name and school code are required.",
      };
    }

    if (name.length > 200 || code.length > 50) {
      return {
        success: false,
        message: "School name or code exceeds the permitted length.",
      };
    }

    if (email && email.length > 255) {
      return {
        success: false,
        message: "Email address is too long.",
      };
    }

    if (phone.length > 30) {
      return {
        success: false,
        message: "Phone number is too long.",
      };
    }

    // 4. Insert using the server-only admin client.
    const admin = createAdminClient();

    const { error: insertError } = await admin
      .from("schools")
      .insert({
        name,
        code,
        email: email || null,
        phone: phone || null,
        address: address || null,
        status: "active",
      });

    if (insertError) {
      if (insertError.code === "23505") {
        return {
          success: false,
          message: "This school code is already registered.",
        };
      }

      return {
        success: false,
        message: "School registration failed. Please try again.",
      };
    }

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/schools");

    return {
      success: true,
      message: "School registered successfully.",
    };
  } catch {
    return {
      success: false,
      message: "An unexpected error occurred. Please try again.",
    };
  }
}
