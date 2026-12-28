
import { redirect } from "next/navigation";

import {
  getUserContext,
  type UserContext,
} from "@/lib/auth/get-user-context";

export async function requireUserContext(): Promise<UserContext> {
  const context = await getUserContext();

  if (!context) {
    redirect("/login");
  }

  return context;
}

export function hasAnyRole(
  context: UserContext,
  allowedRoles: string[]
): boolean {
  if (context.isSuperAdmin) {
    return true;
  }

  return allowedRoles.some((role) =>
    context.roleNames.includes(role.toLowerCase())
  );
}

export function hasSchoolRole(
  context: UserContext,
  schoolId: string,
  allowedRoles: string[]
): boolean {
  if (context.isSuperAdmin) {
    return true;
  }

  if (!context.schoolId || context.schoolId !== schoolId) {
    return false;
  }

  return context.roleAssignments.some(
    (assignment) =>
      assignment.schoolId === schoolId &&
      allowedRoles
        .map((role) => role.toLowerCase())
        .includes(assignment.roleName)
  );
}

export async function requireAnyRole(
  allowedRoles: string[]
): Promise<UserContext> {
  const context = await requireUserContext();

  if (!hasAnyRole(context, allowedRoles)) {
    redirect("/dashboard");
  }

  return context;
}

export async function requireSchoolRole(
  schoolId: string,
  allowedRoles: string[]
): Promise<UserContext> {
  const context = await requireUserContext();

  if (!hasSchoolRole(context, schoolId, allowedRoles)) {
    redirect("/dashboard");
  }

  return context;
}

/**
 * Authorization for routes inside an individual school's workspace.
 * Platform Super Admin accounts have no school_id and must not enter
 * a school workspace without a future explicit school-context mechanism.
 */
export async function requireSchoolWorkspaceRole(
  allowedRoles: string[]
): Promise<UserContext> {
  const context = await requireUserContext();

  if (
    context.isSuperAdmin ||
    !context.schoolId ||
    !allowedRoles.some((role) =>
      context.roleNames.includes(role.toLowerCase())
    )
  ) {
    redirect("/dashboard");
  }

  return context;
}
