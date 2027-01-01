
"use server";

import { revalidatePath } from "next/cache";
import { requireSchoolWorkspaceRole } from "@/lib/auth/require-user-context";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export type TeacherAccountResult = {
  success: boolean;
  message: string;
  teacherId?: string;
  loginId?: string;
  temporaryPassword?: string;
};

export type TeacherRegistrationInput = {
  first_name: string;
  last_name: string;
  middle_name?: string;
  email?: string;
  phone?: string;
  qualification?: string;
  specialization?: string;
  employment_date?: string;
  status: "active" | "inactive" | "suspended" | "retired";
};

const DEFAULT_TEACHER_PASSWORD = "t123456";

function makeInternalEmail(employeeNumber: string): string {
  const encoded = Buffer.from(employeeNumber, "utf8").toString("hex");
  return `teacher-${encoded}@login.educore360.invalid`;
}

async function removeCreatedTeacherAccount(
  admin: ReturnType<typeof createAdminClient>,
  profileId: string | null,
  authUserId: string | null,
  roleId: string | null,
  schoolId: string
) {
  if (profileId && roleId) {
    await admin
      .from("user_roles")
      .delete()
      .eq("user_id", profileId)
      .eq("role_id", roleId)
      .eq("school_id", schoolId);
  }

  if (profileId) {
    await admin
      .from("user_profiles")
      .delete()
      .eq("id", profileId);
  }

  if (authUserId) {
    await admin.auth.admin.deleteUser(authUserId);
  }
}

async function provisionTeacherAccount(
  teacher: {
    id: string;
    school_id: string;
    user_id: string | null;
    employee_number: string | null;
    first_name: string;
    last_name: string;
    middle_name: string | null;
    phone: string | null;
    status: string;
  },
  schoolId: string
): Promise<TeacherAccountResult> {
  const admin = createAdminClient();

  let createdAuthUserId: string | null = null;
  let createdProfileId: string | null = null;
  let teacherRoleId: string | null = null;

  try {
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
        message: "This teacher does not have an Employee Number.",
      };
    }

    if (!teacher.first_name?.trim() || !teacher.last_name?.trim()) {
      return {
        success: false,
        message: "The teacher's first and last names are required.",
      };
    }

    if (teacher.status !== "active") {
      return {
        success: false,
        message: "Only active teachers can receive login accounts.",
      };
    }

    const { data: teacherRole, error: roleError } = await admin
      .from("roles")
      .select("id")
      .eq("name", "teacher")
      .maybeSingle();

    if (roleError || !teacherRole) {
      console.error("Teacher role lookup error:", roleError);

      return {
        success: false,
        message: "The Teacher role could not be verified.",
      };
    }

    teacherRoleId = teacherRole.id;

    const internalEmail = makeInternalEmail(employeeNumber);

    const { data: authResult, error: authError } =
      await admin.auth.admin.createUser({
        email: internalEmail,
        password: DEFAULT_TEACHER_PASSWORD,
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

      await removeCreatedTeacherAccount(
        admin,
        null,
        createdAuthUserId,
        teacherRoleId,
        schoolId
      );

      createdAuthUserId = null;

      return {
        success: false,
        message:
          "The teacher profile could not be saved. Account creation was rolled back where possible.",
      };
    }

    createdProfileId = profile.id;

    const { error: assignmentError } = await admin
      .from("user_roles")
      .insert({
        user_id: createdProfileId,
        role_id: teacherRoleId,
        school_id: schoolId,
      });

    if (assignmentError) {
      console.error("Teacher role assignment error:", assignmentError);

      await removeCreatedTeacherAccount(
        admin,
        createdProfileId,
        createdAuthUserId,
        teacherRoleId,
        schoolId
      );

      createdProfileId = null;
      createdAuthUserId = null;

      return {
        success: false,
        message:
          "The Teacher role could not be assigned. Account creation was rolled back where possible.",
      };
    }

    // Link the teacher to the application profile ID.
    // teachers.user_id references user_profiles.id,
    // not auth.users.id.
    const { data: linkedTeacher, error: linkError } = await admin
      .from("teachers")
      .update({ user_id: createdProfileId })
      .eq("id", teacher.id)
      .eq("school_id", schoolId)
      .is("user_id", null)
      .select("id")
      .maybeSingle();

    if (linkError || !linkedTeacher) {
      console.error("Teacher account linking error:", linkError);

      await removeCreatedTeacherAccount(
        admin,
        createdProfileId,
        createdAuthUserId,
        teacherRoleId,
        schoolId
      );

      createdProfileId = null;
      createdAuthUserId = null;

      return {
        success: false,
        message:
          "The teacher account could not be linked. Account creation was rolled back where possible.",
      };
    }

    return {
      success: true,
      message: `${teacher.first_name} ${teacher.last_name}'s login account was created and linked successfully.`,
      teacherId: teacher.id,
      loginId: employeeNumber,
      temporaryPassword: DEFAULT_TEACHER_PASSWORD,
    };
  } catch (error) {
    console.error("Teacher account provisioning error:", error);

    await removeCreatedTeacherAccount(
      admin,
      createdProfileId,
      createdAuthUserId,
      teacherRoleId,
      schoolId
    );

    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "An unexpected error occurred while provisioning the teacher account.",
    };
  }
}

/**
 * Registers a new teacher and automatically creates the teacher's
 * Supabase Auth account, profile, role assignment and teacher link.
 */
export async function registerTeacherWithLoginAccount(
  input: TeacherRegistrationInput
): Promise<TeacherAccountResult> {
  let createdTeacherId: string | null = null;

  try {
    const context = await requireSchoolWorkspaceRole([
      "school_admin",
      "principal",
    ]);

    const schoolId = context.schoolId;

    if (!schoolId) {
      return {
        success: false,
        message: "Your school account could not be verified.",
      };
    }

    const firstName = input.first_name?.trim();
    const lastName = input.last_name?.trim();

    if (!firstName || !lastName) {
      return {
        success: false,
        message: "First name and last name are required.",
      };
    }

    if (input.status !== "active") {
      return {
        success: false,
        message:
          "New teacher login accounts are created automatically for active teachers. Select Active as the teacher status to continue.",
      };
    }

    // Use the authenticated client for teacher insertion.
    // This preserves auth.uid() for the employee-number trigger
    // and allows the existing teachers RLS policy to authorize
    // the School Admin or Principal.
    const supabase = await createClient();

    const now = new Date().toISOString();

    const { data: teacher, error: insertError } = await supabase
      .from("teachers")
      .insert({
        school_id: schoolId,
        user_id: null,
        first_name: firstName,
        last_name: lastName,
        middle_name: input.middle_name?.trim() || null,
        email: input.email?.trim() || null,
        phone: input.phone?.trim() || null,
        qualification: input.qualification?.trim() || null,
        specialization: input.specialization?.trim() || null,
        employment_date: input.employment_date || null,
        status: input.status,
        created_at: now,
        updated_at: now,
      })
      .select(
        "id, school_id, user_id, employee_number, first_name, last_name, middle_name, phone, status"
      )
      .single();

    if (insertError || !teacher) {
      console.error("Teacher registration error:", insertError);

      return {
        success: false,
        message:
          insertError?.code === "23505"
            ? "An Employee Number conflict occurred. Please try again."
            : `Unable to register teacher: ${
                insertError?.message ||
                "The teacher record could not be saved."
              }`,
      };
    }

    createdTeacherId = teacher.id;

    if (!teacher.employee_number?.trim()) {
      const admin = createAdminClient();

      await admin
        .from("teachers")
        .delete()
        .eq("id", teacher.id)
        .eq("school_id", schoolId);

      createdTeacherId = null;

      return {
        success: false,
        message:
          "The teacher record did not receive an Employee Number. Registration was rolled back.",
      };
    }

    // Use service-role client for account provisioning only.
    const accountResult = await provisionTeacherAccount(
      teacher,
      schoolId
    );

    if (!accountResult.success) {
      const admin = createAdminClient();

      const { error: rollbackError } = await admin
        .from("teachers")
        .delete()
        .eq("id", teacher.id)
        .eq("school_id", schoolId);

      if (rollbackError) {
        console.error(
          "Teacher registration rollback error:",
          rollbackError
        );
      }

      createdTeacherId = null;

      return {
        success: false,
        message:
          `Teacher registration was not completed because account setup failed. ${accountResult.message}`,
      };
    }

    revalidatePath("/dashboard/teachers");
    revalidatePath("/dashboard/users-roles");
    revalidatePath("/dashboard");

    return {
      ...accountResult,
      teacherId: teacher.id,
      message:
        `Teacher registered successfully. ${accountResult.message}`,
    };
  } catch (error) {
    console.error("Teacher registration action error:", error);

    if (createdTeacherId) {
      try {
        const admin = createAdminClient();

        await admin
          .from("teachers")
          .delete()
          .eq("id", createdTeacherId);
      } catch (rollbackError) {
        console.error(
          "Teacher record rollback error:",
          rollbackError
        );
      }
    }

    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "An unexpected error occurred during teacher registration.",
    };
  }
}

/**
 * Creates a login account for an existing teacher record.
 * This remains available for older teacher records that do not
 * yet have a linked account.
 */
export async function createTeacherLoginAccount(
  teacherId: string
): Promise<TeacherAccountResult> {
  try {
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

    const { data: teacher, error: teacherError } = await admin
      .from("teachers")
      .select(
        "id, school_id, user_id, employee_number, first_name, last_name, middle_name, phone, status"
      )
      .eq("id", teacherId)
      .maybeSingle();

    if (teacherError) {
      console.error("Teacher lookup error:", teacherError);

      return {
        success: false,
        message: `Unable to retrieve the teacher record: ${teacherError.message}`,
      };
    }

    if (!teacher) {
      return {
        success: false,
        message: "No teacher record was found for the selected teacher.",
      };
    }

    if (teacher.school_id !== schoolId) {
      return {
        success: false,
        message: "This teacher does not belong to your school.",
      };
    }

    const result = await provisionTeacherAccount(teacher, schoolId);

    if (result.success) {
      revalidatePath("/dashboard/teachers");
      revalidatePath("/dashboard/users-roles");
      revalidatePath("/dashboard");
    }

    return result;
  } catch (error) {
    console.error("Existing teacher account creation error:", error);

    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "An unexpected error occurred while creating the teacher account.",
    };
  }
}
