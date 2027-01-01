
"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { requireSchoolWorkspaceRole } from "@/lib/auth/require-user-context";
import { createAdminClient } from "@/lib/supabase/admin";

export type TeacherAccountResult = {
  success: boolean;
  message: string;
  loginId?: string;
  temporaryPassword?: string;
};

function makeInternalEmail(employeeNumber: string): string {
  // Hex encoding preserves the complete Employee Number and avoids
  // collisions caused by removing punctuation or special characters.
  const encoded = Buffer.from(employeeNumber, "utf8").toString("hex");
  return `teacher-${encoded}@login.educore360.invalid`;
}

export async function createTeacherLoginAccount(
  teacherId: string
): Promise<TeacherAccountResult> {
  let createdAuthUserId: string | null = null;
  let createdProfileId: string | null = null;

  try {
    // Only School Admins and Principals can create teacher accounts.
    const context = await requireSchoolWorkspaceRole([
      "school_admin",
      "principal",
    ]);

    if (!teacherId?.trim()) {
      return {
        success: false,
        message: "Select a valid teacher.",
      };
    }

    const schoolId = context.schoolId;

    if (!schoolId) {
      return {
        success: false,
        message: "Your school account could not be verified.",
      };
    }

    const admin = createAdminClient();

    // Retrieve the existing teacher. Never create a second teacher record.
    const { data: teacher, error: teacherError } = await admin
      .from("teachers")
      .select(
        "id, school_id, user_id, employee_number, first_name, last_name, middle_name, phone, status"
      )
      .eq("id", teacherId)
      .eq("school_id", schoolId)
      .maybeSingle();

    if (teacherError || !teacher) {
      return {
        success: false,
        message: "The teacher could not be found in your school.",
      };
    }

    if (teacher.user_id) {
      return {
        success: false,
        message: "This teacher already has a linked login account.",
      };
    }

    const employeeNumber = teacher.employee_number?.trim();

    if (!employeeNumber) {
      return {
        success: false,
        message:
          "This teacher does not have an Employee Number. Complete the teacher record first.",
      };
    }

    if (
      !teacher.first_name?.trim() ||
      !teacher.last_name?.trim()
    ) {
      return {
        success: false,
        message:
          "The teacher's first name and last name are required.",
      };
    }

    if (teacher.status !== "active") {
      return {
        success: false,
        message:
          "Only active teachers can receive login accounts.",
      };
    }

    // Find the existing teacher role. Never accept a role ID from the browser.
    const { data: teacherRole, error: roleError } = await admin
      .from("roles")
      .select("id, name")
      .eq("name", "teacher")
      .maybeSingle();

    if (roleError || !teacherRole) {
      return {
        success: false,
        message: "The Teacher role could not be found.",
      };
    }

    // Generate a strong, one-time temporary password.
    const temporaryPassword = randomBytes(18).toString("base64url");

    // Use a private internal Auth email. The teacher's actual login ID
    // remains their Employee Number.
    const internalEmail = makeInternalEmail(employeeNumber);

    const { data: authResult, error: authError } =
      await admin.auth.admin.createUser({
        email: internalEmail,
        password: temporaryPassword,
        email_confirm: true,
        user_metadata: {
          first_name: teacher.first_name.trim(),
          last_name: teacher.last_name.trim(),
          account_type: "teacher",
          institutional_login_id: employeeNumber,
        },
      });

    if (authError || !authResult.user) {
      console.error("Teacher Auth creation error:", authError);

      return {
        success: false,
        message:
          authError?.message ||
          "The teacher login account could not be created.",
      };
    }

    createdAuthUserId = authResult.user.id;

    // Create the application profile.
    const { data: profile, error: profileError } = await admin
      .from("user_profiles")
      .insert({
        auth_user_id: createdAuthUserId,
        first_name: teacher.first_name.trim(),
        last_name: teacher.last_name.trim(),
        middle_name: teacher.middle_name?.trim() || null,
        phone: teacher.phone?.trim() || null,
        school_id: schoolId,
        status: "active",
      })
      .select("id")
      .single();

    if (profileError || !profile) {
      console.error("Teacher profile creation error:", profileError);

      await admin.auth.admin.deleteUser(createdAuthUserId);
      createdAuthUserId = null;

      return {
        success: false,
        message:
          "The login was created, but the teacher profile could not be saved. Account creation was rolled back where possible.",
      };
    }

    createdProfileId = profile.id;

    // user_roles.user_id references user_profiles.id,
    // while teachers.user_id references the Supabase Auth UUID.
    const { error: assignmentError } = await admin
      .from("user_roles")
      .insert({
        user_id: createdProfileId,
        role_id: teacherRole.id,
        school_id: schoolId,
      });

    if (assignmentError) {
      console.error("Teacher role assignment error:", assignmentError);

      await admin
        .from("user_profiles")
        .delete()
        .eq("id", createdProfileId);

      await admin.auth.admin.deleteUser(createdAuthUserId);

      createdProfileId = null;
      createdAuthUserId = null;

      return {
        success: false,
        message:
          "The Teacher role could not be assigned. Account creation was rolled back where possible.",
      };
    }

    // Link the new Auth UUID to the existing teacher record.
    const { data: linkedTeacher, error: linkError } = await admin
      .from("teachers")
      .update({
        user_id: createdAuthUserId,
      })
      .eq("id", teacher.id)
      .eq("school_id", schoolId)
      .is("user_id", null)
      .select("id")
      .maybeSingle();

    if (linkError || !linkedTeacher) {
      console.error("Teacher account linking error:", linkError);

      await admin
        .from("user_roles")
        .delete()
        .eq("user_id", createdProfileId)
        .eq("role_id", teacherRole.id)
        .eq("school_id", schoolId);

      await admin
        .from("user_profiles")
        .delete()
        .eq("id", createdProfileId);

      await admin.auth.admin.deleteUser(createdAuthUserId);

      createdProfileId = null;
      createdAuthUserId = null;

      return {
        success: false,
        message:
          "The teacher account could not be linked. Account creation was rolled back where possible.",
      };
    }

    revalidatePath("/dashboard/teachers");
    revalidatePath("/dashboard/users-roles");
    revalidatePath("/dashboard");

    return {
      success: true,
      message: `${teacher.first_name} ${teacher.last_name}'s login account was created and linked successfully.`,
      loginId: employeeNumber,
      temporaryPassword,
    };
  } catch (error) {
    console.error("Teacher account creation error:", error);

    // Clean up any partially created records if an unexpected error occurs.
    if (createdProfileId) {
      const admin = createAdminClient();
      await admin
        .from("user_profiles")
        .delete()
        .eq("id", createdProfileId);
    }

    if (createdAuthUserId) {
      const admin = createAdminClient();
      await admin.auth.admin.deleteUser(createdAuthUserId);
    }

    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "An unexpected error occurred while creating the teacher account.",
    };
  }
}
