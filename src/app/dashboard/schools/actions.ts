
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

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

    // 2. Validate submitted information.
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

    // 3. Register through the authenticated database RPC.
    // The RPC verifies Super Admin privileges inside PostgreSQL.
    const { error: registrationError } = await supabase.rpc(
      "register_school_as_super_admin",
      {
        p_name: name,
        p_code: code,
        p_email: email || null,
        p_phone: phone || null,
        p_address: address || null,
      }
    );

    if (registrationError) {
      if (registrationError.code === "23505") {
        return {
          success: false,
          message: "This school code is already registered.",
        };
      }

      if (registrationError.code === "42501") {
        return {
          success: false,
          message: "You are not authorized to register schools.",
        };
      }

      if (registrationError.code === "22023") {
        return {
          success: false,
          message: registrationError.message,
        };
      }

      console.error(
        "School registration error:",
        registrationError
      );

      return {
        success: false,
        message: "School registration failed. Please try again.",
      };
    }

    // 4. Refresh school administration pages.
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/schools");

    return {
      success: true,
      message: "School registered successfully.",
    };
  } catch (error) {
    console.error("Unexpected school registration error:", error);

    return {
      success: false,
      message: "An unexpected error occurred. Please try again.",
    };
  }
}
