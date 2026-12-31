
"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Users,
  Search,
  ShieldCheck,
  School,
  Mail,
  Phone,
  CalendarDays,
  X,
  Plus,
  Loader2,
  Trash2,
  UserCheck,
  UserX,
  Ban,
  UserPlus,
} from "lucide-react";

import type {
  UserRecord,
  UserRoleRecord,
  SchoolRecord,
} from "./page";

import {
  assignUserRole,
  removeUserRole,
  updateUserAccountStatus,
  createSchoolUserAccount,
  type AccountStatus,
  type CreateSchoolUserInput,
} from "./actions";

type Props = {
  users: UserRecord[];
  availableRoles: UserRoleRecord[];
  totalSchools: number;
  schools: SchoolRecord[];
};

const emptyCreateForm: CreateSchoolUserInput = {
  firstName: "",
  lastName: "",
  middleName: "",
  email: "",
  phone: "",
  schoolId: "",
  roleId: "",
  temporaryPassword: "",
};

export default function UsersRolesClient({
  users,
  availableRoles,
  totalSchools,
  schools,
}: Props) {
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedUser, setSelectedUser] = useState<UserRecord | null>(null);
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [assigning, setAssigning] = useState(false);
  const [removingRoleId, setRemovingRoleId] = useState("");

  const [roleMessage, setRoleMessage] = useState("");
  const [roleMessageSuccess, setRoleMessageSuccess] = useState(false);

  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [statusMessageSuccess, setStatusMessageSuccess] = useState(false);

  // CREATE USER STATE
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);
  const [createForm, setCreateForm] =
    useState<CreateSchoolUserInput>(emptyCreateForm);
  const [createMessage, setCreateMessage] = useState("");
  const [createMessageSuccess, setCreateMessageSuccess] = useState(false);

  const createAssignableRoles = availableRoles.filter(
    (role) =>
      !["super_admin", "teacher", "student", "parent"].includes(role.name)
  );

  const filteredUsers = useMemo(() => {
    const term = search.toLowerCase().trim();

    return users.filter((user) => {
      const matchesSearch =
        !term ||
        [
          user.first_name,
          user.last_name,
          user.middle_name || "",
          user.email,
          user.phone || "",
          user.school_name,
          user.roles.join(" "),
        ]
          .join(" ")
          .toLowerCase()
          .includes(term);

      const matchesStatus =
        statusFilter === "all" || user.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [users, search, statusFilter]);

  const activeCount = users.filter((u) => u.status === "active").length;
  const inactiveCount = users.filter((u) => u.status === "inactive").length;
  const suspendedCount = users.filter((u) => u.status === "suspended").length;

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

  const formatRole = (role: string) =>
    role.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());

  const assignedRoleIds = selectedUser
    ? availableRoles
        .filter((role) => selectedUser.roles.includes(role.name))
        .map((role) => role.id)
    : [];

  const assignableRoles = availableRoles.filter(
    (role) =>
      role.name !== "super_admin" &&
      !assignedRoleIds.includes(role.id)
  );

  const selectedIsSuperAdmin =
    selectedUser?.roles.includes("super_admin") ?? false;

  function openCreateModal() {
    setCreateForm({
      ...emptyCreateForm,
      schoolId: schools.length === 1 ? schools[0].id : "",
    });
    setCreateMessage("");
    setCreateMessageSuccess(false);
    setShowCreateModal(true);
  }

  function closeCreateModal() {
    if (creatingUser) return;

    setShowCreateModal(false);
    setCreateForm(emptyCreateForm);
    setCreateMessage("");
  }

  async function handleCreateUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (
      !createForm.firstName.trim() ||
      !createForm.lastName.trim() ||
      !createForm.email.trim() ||
      !createForm.schoolId ||
      !createForm.roleId ||
      !createForm.temporaryPassword
    ) {
      setCreateMessage("Please complete all required fields.");
      setCreateMessageSuccess(false);
      return;
    }

    if (createForm.temporaryPassword.length < 12) {
      setCreateMessage(
        "The temporary password must contain at least 12 characters."
      );
      setCreateMessageSuccess(false);
      return;
    }

    setCreatingUser(true);
    setCreateMessage("");

    try {
      const result = await createSchoolUserAccount({
        ...createForm,
        firstName: createForm.firstName.trim(),
        lastName: createForm.lastName.trim(),
        middleName: createForm.middleName?.trim() || "",
        email: createForm.email.trim(),
        phone: createForm.phone?.trim() || "",
      });

      setCreateMessage(result.message);
      setCreateMessageSuccess(result.success);

      if (result.success) {
        setCreateForm(emptyCreateForm);
        setShowCreateModal(false);
        router.refresh();
      }
    } catch {
      setCreateMessage(
        "An unexpected error occurred while creating the account."
      );
      setCreateMessageSuccess(false);
    } finally {
      setCreatingUser(false);
    }
  }

  async function handleAssignRole() {
    if (!selectedUser || !selectedRoleId) {
      setRoleMessage("Please select a role.");
      setRoleMessageSuccess(false);
      return;
    }

    setAssigning(true);
    setRoleMessage("");

    try {
      const result = await assignUserRole(
        selectedUser.id,
        selectedRoleId
      );

      setRoleMessage(result.message);
      setRoleMessageSuccess(result.success);

      if (result.success) {
        const assignedRole = availableRoles.find(
          (role) => role.id === selectedRoleId
        );

        if (assignedRole) {
          setSelectedUser((current) =>
            current
              ? {
                  ...current,
                  roles: [...current.roles, assignedRole.name],
                }
              : current
          );
        }

        setSelectedRoleId("");
        router.refresh();
      }
    } catch {
      setRoleMessage(
        "An unexpected error occurred while assigning the role."
      );
      setRoleMessageSuccess(false);
    } finally {
      setAssigning(false);
    }
  }

  async function handleRemoveRole(role: UserRoleRecord) {
    if (!selectedUser) return;

    if (selectedUser.roles.length <= 1) {
      setRoleMessage(
        "At least one role must remain assigned to this user."
      );
      setRoleMessageSuccess(false);
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to remove the ${formatRole(
        role.name
      )} role from this user?`
    );

    if (!confirmed) return;

    setRemovingRoleId(role.id);
    setRoleMessage("");

    try {
      const result = await removeUserRole(selectedUser.id, role.id);

      setRoleMessage(result.message);
      setRoleMessageSuccess(result.success);

      if (result.success) {
        setSelectedUser((current) =>
          current
            ? {
                ...current,
                roles: current.roles.filter(
                  (assignedRole) => assignedRole !== role.name
                ),
              }
            : current
        );

        router.refresh();
      }
    } catch {
      setRoleMessage(
        "An unexpected error occurred while removing the role."
      );
      setRoleMessageSuccess(false);
    } finally {
      setRemovingRoleId("");
    }
  }

  async function handleStatusChange(newStatus: AccountStatus) {
    if (!selectedUser) return;

    if (selectedIsSuperAdmin) {
      setStatusMessage(
        "Super Admin accounts cannot be modified here."
      );
      setStatusMessageSuccess(false);
      return;
    }

    const actionLabels: Record<AccountStatus, string> = {
      active: "activate",
      inactive: "deactivate",
      suspended: "suspend",
    };

    const confirmed = window.confirm(
      `Are you sure you want to ${actionLabels[newStatus]} ${selectedUser.first_name} ${selectedUser.last_name}'s account?`
    );

    if (!confirmed) return;

    setUpdatingStatus(true);
    setStatusMessage("");

    try {
      const result = await updateUserAccountStatus(
        selectedUser.id,
        newStatus
      );

      setStatusMessage(result.message);
      setStatusMessageSuccess(result.success);

      if (result.success) {
        setSelectedUser((current) =>
          current
            ? {
                ...current,
                status: newStatus,
              }
            : current
        );

        router.refresh();
      }
    } catch {
      setStatusMessage(
        "An unexpected error occurred while updating account status."
      );
      setStatusMessageSuccess(false);
    } finally {
      setUpdatingStatus(false);
    }
  }

  function closeDetails() {
    setSelectedUser(null);
    setSelectedRoleId("");
    setRoleMessage("");
    setRoleMessageSuccess(false);
    setStatusMessage("");
    setStatusMessageSuccess(false);
    setRemovingRoleId("");
    setUpdatingStatus(false);
  }

  return (
    <div className="space-y-8">
      {/* PAGE HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-emerald-600">
            <ShieldCheck size={16} />
            Platform Administration
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            Users &amp; Roles
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Manage platform users, assigned schools, access roles and account
            status.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          disabled={schools.length === 0 || createAssignableRoles.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <UserPlus size={18} />
          Create User
        </button>
      </div>

      {createMessage && !showCreateModal && (
        <div
          className={`rounded-xl p-4 text-sm ${
            createMessageSuccess
              ? "bg-emerald-50 text-emerald-700"
              : "bg-red-50 text-red-700"
          }`}
        >
          {createMessage}
        </div>
      )}

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <SummaryCard
          title="Total Users"
          value={users.length}
          icon={<Users size={20} />}
        />

        <SummaryCard
          title="Active"
          value={activeCount}
          icon={<ShieldCheck size={20} />}
        />

        <SummaryCard
          title="Inactive"
          value={inactiveCount}
          icon={<Users size={20} />}
        />

        <SummaryCard
          title="Suspended"
          value={suspendedCount}
          icon={<Ban size={20} />}
        />

        <SummaryCard
          title="Registered Schools"
          value={totalSchools}
          icon={<School size={20} />}
        />
      </div>

      {/* USER DIRECTORY */}
      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="border-b border-gray-100 p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="font-bold text-gray-900">User Directory</h2>
              <p className="mt-1 text-sm text-gray-500">
                All registered platform accounts and their assigned roles.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />

                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search users..."
                  className="form-input w-full pl-10 sm:w-72"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="form-input sm:w-40"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left">
            <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
              <tr>
                <th className="px-5 py-4 font-semibold">User</th>
                <th className="px-5 py-4 font-semibold">Contact</th>
                <th className="px-5 py-4 font-semibold">Assigned School</th>
                <th className="px-5 py-4 font-semibold">Roles</th>
                <th className="px-5 py-4 font-semibold">Status</th>
                <th className="px-5 py-4 font-semibold">Date Created</th>
                <th className="px-5 py-4 font-semibold">Action</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {filteredUsers.map((user) => (
                <tr key={user.id} className="transition hover:bg-gray-50">
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 font-bold text-emerald-700">
                        {user.first_name.charAt(0)}
                        {user.last_name.charAt(0)}
                      </div>

                      <div>
                        <p className="font-semibold text-gray-900">
                          {user.first_name} {user.middle_name || ""}{" "}
                          {user.last_name}
                        </p>

                        <p className="text-xs text-gray-500">
                          User ID: {user.id.slice(0, 8)}...
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="px-5 py-4">
                    <p className="flex items-center gap-2 text-sm text-gray-700">
                      <Mail size={14} className="text-gray-400" />
                      {user.email || "No email"}
                    </p>

                    <p className="mt-1 flex items-center gap-2 text-xs text-gray-500">
                      <Phone size={13} className="text-gray-400" />
                      {user.phone || "No phone"}
                    </p>
                  </td>

                  <td className="px-5 py-4">
                    <p className="flex items-center gap-2 text-sm text-gray-700">
                      <School size={15} className="text-gray-400" />
                      {user.school_name}
                    </p>
                  </td>

                  <td className="px-5 py-4">
                    <div className="flex max-w-[220px] flex-wrap gap-1.5">
                      {user.roles.length > 0 ? (
                        user.roles.map((role) => (
                          <span
                            key={role}
                            className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700"
                          >
                            {formatRole(role)}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-gray-400">
                          No role assigned
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="px-5 py-4">
                    <StatusBadge status={user.status} />
                  </td>

                  <td className="px-5 py-4">
                    <p className="flex items-center gap-2 whitespace-nowrap text-sm text-gray-600">
                      <CalendarDays size={14} className="text-gray-400" />
                      {formatDate(user.created_at)}
                    </p>
                  </td>

                  <td className="px-5 py-4">
                    <button
                      onClick={() => {
                        setSelectedUser(user);
                        setRoleMessage("");
                        setStatusMessage("");
                        setSelectedRoleId("");
                      }}
                      className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
                    >
                      View Details
                    </button>
                  </td>
                </tr>
              ))}

              {filteredUsers.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-16 text-center">
                    <Users
                      className="mx-auto mb-3 text-gray-300"
                      size={36}
                    />

                    <p className="font-semibold text-gray-700">
                      No users found
                    </p>

                    <p className="mt-1 text-sm text-gray-500">
                      Try changing your search or status filter.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t border-gray-100 px-5 py-4 text-sm text-gray-500">
          Showing {filteredUsers.length} of {users.length} users
        </div>
      </section>

      {/* CREATE USER MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/50 p-4">
          <div className="my-auto w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 p-5">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  Create School User Account
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                  Create a login account and assign it to a registered school.
                </p>
              </div>

              <button
                type="button"
                onClick={closeCreateModal}
                disabled={creatingUser}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 disabled:opacity-50"
                aria-label="Close create user form"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateUser}>
              <div className="max-h-[70vh] space-y-5 overflow-y-auto p-6">
                <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
                  This form is for manually created school accounts such as
                  School Admin, Principal, Vice Principal, Bursar, Librarian
                  and Staff. Teacher, Student and Parent accounts must be
                  created through their linked institutional workflows.
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">
                      First Name *
                    </label>

                    <input
                      required
                      value={createForm.firstName}
                      onChange={(e) =>
                        setCreateForm((current) => ({
                          ...current,
                          firstName: e.target.value,
                        }))
                      }
                      className="form-input w-full"
                      placeholder="First name"
                      disabled={creatingUser}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">
                      Last Name *
                    </label>

                    <input
                      required
                      value={createForm.lastName}
                      onChange={(e) =>
                        setCreateForm((current) => ({
                          ...current,
                          lastName: e.target.value,
                        }))
                      }
                      className="form-input w-full"
                      placeholder="Last name"
                      disabled={creatingUser}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">
                      Middle Name
                    </label>

                    <input
                      value={createForm.middleName || ""}
                      onChange={(e) =>
                        setCreateForm((current) => ({
                          ...current,
                          middleName: e.target.value,
                        }))
                      }
                      className="form-input w-full"
                      placeholder="Middle name (optional)"
                      disabled={creatingUser}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">
                      Phone Number
                    </label>

                    <input
                      type="tel"
                      value={createForm.phone || ""}
                      onChange={(e) =>
                        setCreateForm((current) => ({
                          ...current,
                          phone: e.target.value,
                        }))
                      }
                      className="form-input w-full"
                      placeholder="Phone number"
                      disabled={creatingUser}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">
                      Email Address *
                    </label>

                    <input
                      required
                      type="email"
                      value={createForm.email}
                      onChange={(e) =>
                        setCreateForm((current) => ({
                          ...current,
                          email: e.target.value,
                        }))
                      }
                      className="form-input w-full"
                      placeholder="user@example.com"
                      disabled={creatingUser}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">
                      Assigned School *
                    </label>

                    <select
                      required
                      value={createForm.schoolId}
                      onChange={(e) =>
                        setCreateForm((current) => ({
                          ...current,
                          schoolId: e.target.value,
                        }))
                      }
                      className="form-input w-full"
                      disabled={creatingUser}
                    >
                      <option value="">Select school</option>

                      {schools.map((school) => (
                        <option key={school.id} value={school.id}>
                          {school.name}
                          {school.code ? ` (${school.code})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">
                      Account Role *
                    </label>

                    <select
                      required
                      value={createForm.roleId}
                      onChange={(e) =>
                        setCreateForm((current) => ({
                          ...current,
                          roleId: e.target.value,
                        }))
                      }
                      className="form-input w-full"
                      disabled={creatingUser}
                    >
                      <option value="">Select role</option>

                      {createAssignableRoles.map((role) => (
                        <option key={role.id} value={role.id}>
                          {formatRole(role.name)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">
                      Temporary Password *
                    </label>

                    <input
                      required
                      type="password"
                      minLength={12}
                      maxLength={72}
                      autoComplete="new-password"
                      value={createForm.temporaryPassword}
                      onChange={(e) =>
                        setCreateForm((current) => ({
                          ...current,
                          temporaryPassword: e.target.value,
                        }))
                      }
                      className="form-input w-full"
                      placeholder="Enter a secure temporary password"
                      disabled={creatingUser}
                    />

                    <p className="mt-1.5 text-xs text-gray-500">
                      Use at least 12 characters. Share the temporary
                      password securely with the account holder.
                    </p>
                  </div>
                </div>

                {createMessage && (
                  <div
                    className={`rounded-lg p-3 text-sm ${
                      createMessageSuccess
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-red-50 text-red-700"
                    }`}
                  >
                    {createMessage}
                  </div>
                )}
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-gray-100 bg-gray-50 p-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeCreateModal}
                  disabled={creatingUser}
                  className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={creatingUser}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {creatingUser ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Creating Account...
                    </>
                  ) : (
                    <>
                      <UserPlus size={16} />
                      Create Account
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* USER DETAILS MODAL */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
          <div className="my-auto w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 p-5">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  User Details
                </h2>

                <p className="text-sm text-gray-500">
                  Account information and assigned access.
                </p>
              </div>

              <button
                onClick={closeDetails}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
                aria-label="Close user details"
              >
                <X size={20} />
              </button>
            </div>

            <div className="max-h-[75vh] space-y-5 overflow-y-auto p-6">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-lg font-bold text-emerald-700">
                  {selectedUser.first_name.charAt(0)}
                  {selectedUser.last_name.charAt(0)}
                </div>

                <div>
                  <h3 className="font-bold text-gray-900">
                    {selectedUser.first_name}{" "}
                    {selectedUser.middle_name || ""}{" "}
                    {selectedUser.last_name}
                  </h3>

                  <p className="text-sm text-gray-500">
                    {selectedUser.email}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Detail
                  label="Phone"
                  value={selectedUser.phone || "Not provided"}
                />

                <Detail
                  label="Assigned School"
                  value={selectedUser.school_name}
                />

                <Detail
                  label="Account Status"
                  value={selectedUser.status.toUpperCase()}
                />

                <Detail
                  label="Date Created"
                  value={formatDate(selectedUser.created_at)}
                />

                <Detail label="Profile ID" value={selectedUser.id} />

                <Detail
                  label="Authentication ID"
                  value={selectedUser.auth_user_id}
                />
              </div>

              {/* ACCOUNT STATUS MANAGEMENT */}
              <div className="rounded-xl border border-gray-200 p-4">
                <div className="mb-3">
                  <h3 className="font-semibold text-gray-900">
                    Account Status Management
                  </h3>

                  <p className="mt-1 text-xs text-gray-500">
                    Control this user's ability to access EduCore360.
                  </p>
                </div>

                {selectedIsSuperAdmin ? (
                  <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                    Super Admin accounts are protected. Account status
                    cannot be modified here.
                  </div>
                ) : (
                  <>
                    <div className="mb-3 flex flex-wrap gap-2">
                      {selectedUser.status !== "active" && (
                        <button
                          onClick={() => handleStatusChange("active")}
                          disabled={updatingStatus}
                          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {updatingStatus ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <UserCheck size={14} />
                          )}
                          Activate
                        </button>
                      )}

                      {selectedUser.status !== "inactive" && (
                        <button
                          onClick={() => handleStatusChange("inactive")}
                          disabled={updatingStatus}
                          className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-xs font-semibold text-gray-700 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {updatingStatus ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <UserX size={14} />
                          )}
                          Deactivate
                        </button>
                      )}

                      {selectedUser.status !== "suspended" && (
                        <button
                          onClick={() => handleStatusChange("suspended")}
                          disabled={updatingStatus}
                          className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {updatingStatus ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Ban size={14} />
                          )}
                          Suspend
                        </button>
                      )}
                    </div>

                    <p className="text-xs text-gray-500">
                      Current status:{" "}
                      <span className="font-semibold capitalize text-gray-800">
                        {selectedUser.status}
                      </span>
                    </p>
                  </>
                )}

                {statusMessage && (
                  <p
                    className={`mt-3 rounded-lg p-3 text-sm ${
                      statusMessageSuccess
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-red-50 text-red-700"
                    }`}
                  >
                    {statusMessage}
                  </p>
                )}
              </div>

              {/* ASSIGNED ROLES */}
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Assigned Roles
                </p>

                <div className="space-y-2">
                  {selectedUser.roles.length > 0 ? (
                    selectedUser.roles.map((roleName) => {
                      const role = availableRoles.find(
                        (item) => item.name === roleName
                      );

                      const isProtected = roleName === "super_admin";
                      const isLastRole = selectedUser.roles.length <= 1;
                      const isRemoving = role?.id === removingRoleId;

                      return (
                        <div
                          key={roleName}
                          className="flex items-center justify-between gap-3 rounded-lg border border-gray-100 bg-gray-50 px-3 py-2"
                        >
                          <span className="text-sm font-medium text-gray-800">
                            {formatRole(roleName)}
                          </span>

                          {isProtected ? (
                            <span className="text-xs font-semibold text-gray-400">
                              Protected
                            </span>
                          ) : role ? (
                            <button
                              onClick={() => handleRemoveRole(role)}
                              disabled={
                                isLastRole ||
                                !!removingRoleId ||
                                assigning
                              }
                              title={
                                isLastRole
                                  ? "At least one role must remain assigned."
                                  : "Remove this role"
                              }
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              {isRemoving ? (
                                <Loader2
                                  size={14}
                                  className="animate-spin"
                                />
                              ) : (
                                <Trash2 size={14} />
                              )}

                              {isRemoving ? "Removing..." : "Remove"}
                            </button>
                          ) : null}
                        </div>
                      );
                    })
                  ) : (
                    <span className="text-sm text-gray-400">
                      No role assigned
                    </span>
                  )}
                </div>
              </div>

              {/* ROLE ASSIGNMENT */}
              <div className="rounded-xl border border-gray-200 p-4">
                <div className="mb-3">
                  <h3 className="flex items-center gap-2 font-semibold text-gray-900">
                    <Plus size={17} className="text-emerald-600" />
                    Assign Additional Role
                  </h3>

                  <p className="mt-1 text-xs text-gray-500">
                    Add another access role to this user's existing school.
                  </p>
                </div>

                {selectedUser.school_id ? (
                  <>
                    <div className="flex flex-col gap-3 sm:flex-row">
                      <select
                        value={selectedRoleId}
                        onChange={(e) => {
                          setSelectedRoleId(e.target.value);
                          setRoleMessage("");
                        }}
                        className="form-input min-w-0 flex-1"
                        disabled={assigning || assignableRoles.length === 0}
                      >
                        <option value="">Select a role</option>

                        {assignableRoles.map((role) => (
                          <option key={role.id} value={role.id}>
                            {formatRole(role.name)}
                          </option>
                        ))}
                      </select>

                      <button
                        onClick={handleAssignRole}
                        disabled={
                          !selectedRoleId ||
                          assigning ||
                          !!removingRoleId
                        }
                        className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {assigning ? (
                          <>
                            <Loader2
                              size={16}
                              className="animate-spin"
                            />
                            Assigning...
                          </>
                        ) : (
                          <>
                            <Plus size={16} />
                            Assign Role
                          </>
                        )}
                      </button>
                    </div>

                    {assignableRoles.length === 0 && (
                      <p className="mt-2 text-xs text-gray-500">
                        No additional assignable roles are available.
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-amber-700">
                    This is a platform-level account without a school
                    assignment. School-based roles cannot be assigned here.
                  </p>
                )}

                {roleMessage && (
                  <p
                    className={`mt-3 rounded-lg p-3 text-sm ${
                      roleMessageSuccess
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-red-50 text-red-700"
                    }`}
                  >
                    {roleMessage}
                  </p>
                )}
              </div>

              {/* AVAILABLE ROLES */}
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Available Platform Roles
                </p>

                <div className="flex flex-wrap gap-2">
                  {availableRoles.map((role) => (
                    <span
                      key={role.id}
                      title={role.description || role.name}
                      className="rounded-lg border border-gray-200 px-2.5 py-1 text-xs text-gray-600"
                    >
                      {formatRole(role.name)}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end border-t border-gray-100 bg-gray-50 p-4">
              <button
                onClick={closeDetails}
                className="rounded-lg bg-gray-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-gray-800"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryCard({
  title,
  value,
  icon,
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
        {icon}
      </div>

      <p className="text-sm text-gray-500">{title}</p>
      <p className="mt-1 text-2xl font-bold text-gray-900">{value}</p>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    active: "bg-emerald-50 text-emerald-700",
    inactive: "bg-gray-100 text-gray-600",
    suspended: "bg-red-50 text-red-700",
  };

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold capitalize ${
        styles[status] || "bg-gray-100 text-gray-600"
      }`}
    >
      {status}
    </span>
  );
}

function Detail({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-gray-100 bg-gray-50 p-3">
      <p className="text-xs font-medium uppercase tracking-wider text-gray-400">
        {label}
      </p>

      <p className="mt-1 break-all text-sm font-medium text-gray-800">
        {value}
      </p>
    </div>
  );
}
