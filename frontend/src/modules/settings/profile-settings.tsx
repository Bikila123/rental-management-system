"use client";

import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/form";
import { Card, CardHeader, DescriptionList, PageLoader } from "@/components/ui/primitives";
import { USER_ROLES } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { useApiMutation } from "@/lib/mutations";
import { useForm } from "@/lib/use-form";
import { authApi, useSession, type User } from "@/modules/auth/api";

export function ProfileSettings() {
  const user = useSession().data?.user;
  if (!user) return <PageLoader />;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <ProfileForm key={user.id} user={user} />
      <PasswordForm />
    </div>
  );
}

function ProfileForm({ user }: { user: User }) {
  const form = useForm({ name: user.name });
  const mutation = useApiMutation((name: string) => authApi.updateProfile({ name }), { success: "Profile saved" });
  const errors = mutation.error?.fieldErrors ?? {};

  function submit(event: FormEvent) {
    event.preventDefault();
    mutation.mutate(form.values.name.trim());
  }

  return (
    <Card>
      <CardHeader title="Profile" />
      <form onSubmit={submit} className="space-y-4 p-5">
        <FormError message={mutation.error && !Object.keys(errors).length ? mutation.error.message : null} />
        <Field label="Full name" required error={errors.name}>
          {(props) => <Input {...props} {...form.field("name")} required minLength={2} />}
        </Field>
        <DescriptionList
          items={[
            { label: "Email", value: user.email },
            { label: "Role", value: USER_ROLES[user.role].label },
            { label: "Member since", value: formatDate(user.createdAt) },
          ]}
        />
        <div className="flex justify-end">
          <Button type="submit" loading={mutation.isPending}>
            Save profile
          </Button>
        </div>
      </form>
    </Card>
  );
}

function PasswordForm() {
  const initial = { currentPassword: "", newPassword: "", confirmPassword: "" };
  const form = useForm(initial);
  const mutation = useApiMutation(
    (input: { currentPassword: string; newPassword: string }) => authApi.changePassword(input),
    { success: "Password changed", onSuccess: () => form.setValues(initial) },
  );
  const errors = mutation.error?.fieldErrors ?? {};
  const mismatch = form.values.confirmPassword !== "" && form.values.confirmPassword !== form.values.newPassword;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (mismatch) return;
    mutation.mutate({ currentPassword: form.values.currentPassword, newPassword: form.values.newPassword });
  }

  return (
    <Card>
      <CardHeader title="Change password" />
      <form onSubmit={submit} className="space-y-4 p-5">
        <FormError message={mutation.error && !Object.keys(errors).length ? mutation.error.message : null} />
        <Field label="Current password" required error={errors.currentPassword}>
          {(props) => <Input {...props} {...form.field("currentPassword")} type="password" required autoComplete="current-password" />}
        </Field>
        <Field label="New password" hint="At least 8 characters" required error={errors.newPassword}>
          {(props) => <Input {...props} {...form.field("newPassword")} type="password" required minLength={8} autoComplete="new-password" />}
        </Field>
        <Field label="Confirm new password" required error={mismatch ? "Passwords don't match" : undefined}>
          {(props) => <Input {...props} {...form.field("confirmPassword")} type="password" required autoComplete="new-password" />}
        </Field>
        <div className="flex justify-end">
          <Button type="submit" loading={mutation.isPending} disabled={mismatch}>
            Change password
          </Button>
        </div>
      </form>
    </Card>
  );
}
