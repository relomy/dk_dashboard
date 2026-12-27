import { useEffect, useState } from "react";
import CreateUserForm, {
  type NewUser,
} from "../components/admin/CreateUserForm";
import EditUserForm, {
  type UserDetails,
} from "../components/admin/EditUserForm";
import UsersTable from "../components/admin/UsersTable";
import {
  createAdminUser,
  deactivateAdminUser,
  listAdminUsers,
  reactivateAdminUser,
  resetAdminUserPassword,
  updateAdminUser,
} from "../lib/authApi";
import { useAuth } from "../hooks/useAuth";
import type { AdminUser } from "../lib/types";

function sortUsers(users: AdminUser[]): AdminUser[] {
  return [...users].sort((a, b) => a.username.localeCompare(b.username));
}

function AdminUsers() {
  const { user } = useAuth();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [editing, setEditing] = useState<AdminUser | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await listAdminUsers();
        if (!cancelled) {
          setUsers(sortUsers(result));
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load users.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (user?.role !== "owner") {
    return (
      <div className="mx-auto grid w-full max-w-5xl gap-4 p-4 sm:p-6">
        <h1 className="font-heading text-lg font-semibold tracking-tight">
          Admin users
        </h1>
        <p role="alert" className="text-sm text-destructive">
          Owner access required.
        </p>
      </div>
    );
  }

  const onCreate = async (input: NewUser) => {
    setError(null);
    setStatusMessage(null);

    try {
      const result = await createAdminUser(input);
      setUsers((prev) => sortUsers([...prev, result.user]));
      setStatusMessage(
        result.temporaryPassword
          ? `Temporary password: ${result.temporaryPassword}`
          : `Created ${result.user.username}. They sign in with a code sent to their email.`,
      );
      return true;
    } catch (createError) {
      setError(
        createError instanceof Error
          ? createError.message
          : "Unable to create user.",
      );
      return false;
    }
  };

  // Errors are left to the edit form, which shows them beside its fields.
  const onSave = async (target: AdminUser, details: UserDetails) => {
    const saved = await updateAdminUser({ userId: target.id, ...details });
    setUsers((prev) =>
      prev.map((item) =>
        item.id === target.id
          ? {
              ...item,
              email: saved.email,
              draftkings_username: saved.draftkings_username,
            }
          : item,
      ),
    );
    setEditing((current) => (current?.id === target.id ? null : current));
  };

  const onResetPassword = async (target: AdminUser) => {
    setError(null);
    setStatusMessage(null);
    try {
      const result = await resetAdminUserPassword(target.id);
      setUsers((prev) =>
        sortUsers(
          prev.map((item) =>
            item.id === target.id
              ? {
                  ...item,
                  must_change_password: true,
                }
              : item,
          ),
        ),
      );
      setStatusMessage(
        result.temporaryPassword
          ? `Temporary password: ${result.temporaryPassword}`
          : null,
      );
    } catch (resetError) {
      setError(
        resetError instanceof Error
          ? resetError.message
          : "Unable to reset password.",
      );
    }
  };

  const onDeactivate = async (target: AdminUser) => {
    setError(null);
    try {
      await deactivateAdminUser(target.id);
      setUsers((prev) =>
        sortUsers(
          prev.map((item) =>
            item.id === target.id ? { ...item, is_active: false } : item,
          ),
        ),
      );
    } catch (deactivateError) {
      setError(
        deactivateError instanceof Error
          ? deactivateError.message
          : "Unable to deactivate user.",
      );
    }
  };

  const onReactivate = async (target: AdminUser) => {
    setError(null);
    try {
      await reactivateAdminUser(target.id);
      setUsers((prev) =>
        sortUsers(
          prev.map((item) =>
            item.id === target.id ? { ...item, is_active: true } : item,
          ),
        ),
      );
    } catch (reactivateError) {
      setError(
        reactivateError instanceof Error
          ? reactivateError.message
          : "Unable to reactivate user.",
      );
    }
  };

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-4 p-4 sm:p-6">
      <div className="grid gap-1">
        <h1 className="font-heading text-lg font-semibold tracking-tight">
          Admin users
        </h1>
        <p className="text-xs text-muted-foreground">
          Create, edit, reset, deactivate, and reactivate dashboard users.
        </p>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {statusMessage ? (
        <p
          role="status"
          className="rounded-lg border bg-muted px-3 py-2 text-sm wrap-anywhere"
        >
          {statusMessage}
        </p>
      ) : null}

      <CreateUserForm onCreate={onCreate} />

      {editing ? (
        <EditUserForm
          key={editing.id}
          user={editing}
          onSave={onSave}
          onCancel={() => setEditing(null)}
        />
      ) : null}

      <UsersTable
        users={users}
        loading={loading}
        onEdit={setEditing}
        onResetPassword={(item) => void onResetPassword(item)}
        onDeactivate={(item) => void onDeactivate(item)}
        onReactivate={(item) => void onReactivate(item)}
      />
    </div>
  );
}

export default AdminUsers;
