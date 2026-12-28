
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
  return allowedRoles.some((role) =>
    context.roleNames.includes(role)
  );
}
