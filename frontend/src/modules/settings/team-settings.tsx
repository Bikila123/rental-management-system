"use client";

import { useState, type FormEvent } from "react";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select } from "@/components/ui/form";
import { Modal, useDisclosure } from "@/components/ui/modal";
import { Badge, Card, CardHeader, ErrorState, PageLoader } from "@/components/ui/primitives";
import { Table, TBody, Td, Th, THead } from "@/components/ui/table";
import { USER_ROLES, type UserRole } from "@/lib/constants";
import { formatDate, initials } from "@/lib/format";
import { useApiMutation } from "@/lib/mutations";
import { useForm } from "@/lib/use-form";
import { usePermissions, useSession, type User } from "@/modules/auth/api";
import { usersApi, useUsers, type UserInput, type UserUpdate } from "@/modules/users/api";

type AssignableRole = Exclude<UserRole, "OWNER">;

export function TeamSettings() {
  const { data, isLoading, error, refetch } = useUsers();
  const session = useSession().data;
  const { isOwner, isAdmin } = usePermissions();
  const invite = useDisclosure();
  const update = useApiMutation(({ id, input }: { id: string; input: UserUpdate }) => usersApi.update(id, input), {
    success: "Team member updated",
    toastError: true,
  });

  // Mirrors the API: admins manage everyone but the owner; only the owner manages admins.
  const canEdit = (user: User) =>
    isAdmin && user.id !== session?.user.id && user.role !== "OWNER" && (isOwner || user.role !== "ADMIN");
  const assignableRoles = (Object.keys(USER_ROLES) as UserRole[]).filter(
    (role): role is AssignableRole => role !== "OWNER" && (isOwner || role !== "ADMIN"),
  );

  return (
    <Card>
      <CardHeader
        title="Team members"
        description="People who can sign in to manage your buildings."
        action={
          isAdmin && (
            <Button size="sm" icon={<UserPlus className="size-4" />} onClick={() => invite.open()}>
              Add member
            </Button>
          )
        }
      />
      {isLoading ? (
        <PageLoader />
      ) : error || !data ? (
        <div className="p-4">
          <ErrorState error={error} onRetry={() => refetch()} />
        </div>
      ) : (
        <Table>
          <THead>
            <tr>
              <Th>Name</Th>
              <Th>Role</Th>
              <Th>Last sign-in</Th>
              <Th>Status</Th>
              {isAdmin && <Th />}
            </tr>
          </THead>
          <TBody>
            {data.data.map((user) => (
              <tr key={user.id} className={user.isActive ? undefined : "opacity-60"}>
                <Td>
                  <div className="flex items-center gap-3">
                    <span className="flex size-8 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700">
                      {initials(user.name)}
                    </span>
                    <div>
                      <p className="font-medium text-slate-900">
                        {user.name}
                        {user.id === session?.user.id && <span className="ml-1 text-xs font-normal text-slate-500">(you)</span>}
                      </p>
                      <p className="text-xs text-slate-500">{user.email}</p>
                    </div>
                  </div>
                </Td>
                <Td>
                  {canEdit(user) ? (
                    <Select
                      aria-label={`Role for ${user.name}`}
                      value={user.role}
                      onChange={(event) => update.mutate({ id: user.id, input: { role: event.target.value as AssignableRole } })}
                      options={assignableRoles.map((role) => ({ value: role, label: USER_ROLES[role].label }))}
                      size="compact"
                    />
                  ) : (
                    <span title={USER_ROLES[user.role].description}>{USER_ROLES[user.role].label}</span>
                  )}
                </Td>
                <Td className="text-slate-500">{user.lastLoginAt ? formatDate(user.lastLoginAt) : "Never"}</Td>
                <Td>{user.isActive ? <Badge tone="green">Active</Badge> : <Badge>Deactivated</Badge>}</Td>
                {isAdmin && (
                  <Td className="text-right">
                    {canEdit(user) && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => update.mutate({ id: user.id, input: { isActive: !user.isActive } })}
                      >
                        {user.isActive ? "Deactivate" : "Reactivate"}
                      </Button>
                    )}
                  </Td>
                )}
              </tr>
            ))}
          </TBody>
        </Table>
      )}
      <div className="border-t border-slate-100 px-5 py-4">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Roles</h3>
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          {(Object.keys(USER_ROLES) as UserRole[]).map((role) => (
            <div key={role}>
              <dt className="inline font-medium text-slate-800">{USER_ROLES[role].label}: </dt>
              <dd className="inline text-slate-500">{USER_ROLES[role].description}</dd>
            </div>
          ))}
        </dl>
      </div>
      <Modal open={invite.isOpen} onClose={invite.close} title="Add team member" description="They sign in with this email and password.">
        <NewMemberForm roles={assignableRoles} onDone={invite.close} />
      </Modal>
    </Card>
  );
}

function NewMemberForm({ roles, onDone }: { roles: AssignableRole[]; onDone: () => void }) {
  const form = useForm({ name: "", email: "", password: "", role: "MANAGER" as string });
  const [showPassword, setShowPassword] = useState(false);
  const mutation = useApiMutation((input: UserInput) => usersApi.create(input), { success: "Team member added", onSuccess: onDone });
  const errors = mutation.error?.fieldErrors ?? {};

  function submit(event: FormEvent) {
    event.preventDefault();
    const { name, email, password, role } = form.values;
    mutation.mutate({ name: name.trim(), email: email.trim(), password, role: role as AssignableRole });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormError message={mutation.error && !Object.keys(errors).length ? mutation.error.message : null} />
      <Field label="Full name" required error={errors.name}>
        {(props) => <Input {...props} {...form.field("name")} required minLength={2} />}
      </Field>
      <Field label="Email" required error={errors.email}>
        {(props) => <Input {...props} {...form.field("email")} type="email" required autoComplete="off" />}
      </Field>
      <Field label="Temporary password" hint="At least 8 characters. Share it with them securely." required error={errors.password}>
        {(props) => (
          <div className="flex gap-2">
            <Input {...props} {...form.field("password")} type={showPassword ? "text" : "password"} required minLength={8} autoComplete="new-password" />
            <Button variant="secondary" onClick={() => setShowPassword((value) => !value)}>
              {showPassword ? "Hide" : "Show"}
            </Button>
          </div>
        )}
      </Field>
      <Field label="Role" error={errors.role} hint={USER_ROLES[form.values.role as UserRole]?.description}>
        {(props) => <Select {...props} {...form.field("role")} options={roles.map((role) => ({ value: role, label: USER_ROLES[role].label }))} />}
      </Field>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={mutation.isPending}>
          Add member
        </Button>
      </div>
    </form>
  );
}
