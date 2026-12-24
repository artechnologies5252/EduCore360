
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import AdministratorsClient from "./administrators-client";

export type SchoolOption = {
  id: string;
  name: string;
  code: string;
};

export type AdministratorRecord = {
  id: string;
  auth_user_id: string;
  first_name: string;
  last_name: string;
  middle_name: string | null;
  phone: string | null;
  email: string;
  school_id: string;
  school_name: string;
  status: string;
  created_at: string;
};

export default async function SchoolAdministratorsPage() {
  // Verify the signed-in user.
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Verify Super Administrator privileges.
  const { data: isSuperAdmin, error: roleCheckError } =
    await supabase.rpc("is_super_admin");

  if (roleCheckError || isSuperAdmin !== true) {
    redirect("/dashboard");
  }

  const admin = createAdminClient();

  // Retrieve the existing school_admin role.
  const { data: schoolAdminRole, error: roleError } = await admin
    .from("roles")
    .select("id")
    .eq("name", "school_admin")
    .maybeSingle();

  if (roleError || !schoolAdminRole) {
    console.error("SCHOOL ADMIN ROLE LOOKUP FAILED:", roleError);
    throw new Error("Unable to retrieve the School Administrator role.");
  }

  // Retrieve all school administrator role assignments.
  const { data: assignments, error: assignmentsError } = await admin
    .from("user_roles")
    .select("user_id, school_id")
    .eq("role_id", schoolAdminRole.id);

  if (assignmentsError) {
    console.error("ADMINISTRATOR ASSIGNMENTS QUERY FAILED:", assignmentsError);
    throw new Error("Unable to retrieve administrator assignments.");
  }

  const profileIds = [
    ...new Set((assignments || []).map((item) => item.user_id)),
  ];

  let administrators: AdministratorRecord[] = [];

  if (profileIds.length > 0) {
    // Retrieve administrator profiles.
    const { data: profiles, error: profilesError } = await admin
      .from("user_profiles")
      .select(
        "id, auth_user_id, first_name, last_name, middle_name, phone, school_id, status, created_at"
      )
      .in("id", profileIds)
      .order("created_at", { ascending: false });

    if (profilesError) {
      console.error("ADMINISTRATOR PROFILES QUERY FAILED:", profilesError);
      throw new Error("Unable to retrieve administrator profiles.");
    }

    const schoolIds = [
      ...new Set(
        (profiles || [])
          .map((profile) => profile.school_id)
          .filter((id): id is string => Boolean(id))
      ),
    ];

    const { data: schools, error: schoolsError } = await admin
      .from("schools")
      .select("id, name")
      .in("id", schoolIds);

    if (schoolsError) {
      console.error("ADMINISTRATOR SCHOOLS QUERY FAILED:", schoolsError);
      throw new Error("Unable to retrieve administrator schools.");
    }

    // Retrieve Auth email addresses.
    const { data: authUsers, error: authUsersError } =
      await admin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });

    if (authUsersError) {
      console.error("ADMINISTRATOR AUTH LOOKUP FAILED:", authUsersError);
      throw new Error("Unable to retrieve administrator email addresses.");
    }

    const schoolMap = new Map(
      (schools || []).map((school) => [school.id, school.name])
    );

    const emailMap = new Map(
      authUsers.users.map((authUser) => [
        authUser.id,
        authUser.email || "",
      ])
    );

    administrators = (profiles || []).map((profile) => ({
      id: profile.id,
      auth_user_id: profile.auth_user_id,
      first_name: profile.first_name,
      last_name: profile.last_name,
      middle_name: profile.middle_name,
      phone: profile.phone,
      email: emailMap.get(profile.auth_user_id) || "",
      school_id: profile.school_id,
      school_name: schoolMap.get(profile.school_id) || "Unknown school",
      status: profile.status,
      created_at: profile.created_at,
    }));
  }

  // Retrieve active schools for administrator registration.
  const { data: activeSchools, error: activeSchoolsError } = await admin
    .from("schools")
    .select("id, name, code")
    .eq("status", "active")
    .order("name", { ascending: true });

  if (activeSchoolsError) {
    console.error("ACTIVE SCHOOLS QUERY FAILED:", activeSchoolsError);
    throw new Error("Unable to retrieve active schools.");
  }

  const schoolOptions: SchoolOption[] = activeSchools || [];

  return (
    <AdministratorsClient
      administrators={administrators}
      schools={schoolOptions}
    />
  );
}

