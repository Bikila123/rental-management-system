"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select } from "@/components/ui/form";
import { ApiError } from "@/lib/api-client";
import { CURRENCIES } from "@/lib/constants";
import { authApi } from "./api";

export function RegisterForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ organizationName: "", name: "", email: "", password: "", currency: "USD" });
  const [error, setError] = useState<ApiError | null>(null);
  const [pending, setPending] = useState(false);
  const fieldErrors = error?.fieldErrors ?? {};
  const update = (key: keyof typeof form) => (event: { target: { value: string } }) =>
    setForm({ ...form, [key]: event.target.value });

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const session = await authApi.register(form);
      queryClient.clear();
      queryClient.setQueryData(["session"], { user: session.user, organization: session.organization });
      router.replace("/dashboard");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught : new ApiError(0, "NETWORK", "Could not reach the server"));
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Create your account</h1>
        <p className="mt-1 text-sm text-slate-500">Start on the free Starter plan. No card required.</p>
      </div>
      <FormError message={error && !Object.keys(fieldErrors).length ? error.message : null} />
      <Field label="Business center / company name" error={fieldErrors.organizationName} required>
        {(props) => <Input {...props} required value={form.organizationName} onChange={update("organizationName")} />}
      </Field>
      <Field label="Your name" error={fieldErrors.name} required>
        {(props) => <Input {...props} required autoComplete="name" value={form.name} onChange={update("name")} />}
      </Field>
      <Field label="Email" error={fieldErrors.email} required>
        {(props) => <Input {...props} type="email" required autoComplete="email" value={form.email} onChange={update("email")} />}
      </Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Password" error={fieldErrors.password} hint="8+ characters" required className="col-span-2">
          {(props) => (
            <Input {...props} type="password" required minLength={8} autoComplete="new-password" value={form.password} onChange={update("password")} />
          )}
        </Field>
        <Field label="Currency" error={fieldErrors.currency}>
          {(props) => (
            <Select {...props} value={form.currency} onChange={update("currency")} options={CURRENCIES.map((code) => ({ value: code, label: code }))} />
          )}
        </Field>
      </div>
      <Button type="submit" loading={pending} className="w-full">
        Create account
      </Button>
      <p className="text-center text-sm text-slate-500">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-brand-600 hover:text-brand-700">
          Sign in
        </Link>
      </p>
    </form>
  );
}
