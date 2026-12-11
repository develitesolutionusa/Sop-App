"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AuthFormField } from "@/components/auth/auth-form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { signUpSchema, type SignUpInput } from "@/lib/validators/auth";

export function SignUpForm() {
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignUpInput>({ resolver: zodResolver(signUpSchema) });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const { error } = await authClient.signUp.email({
      name: values.fullName,
      email: values.email,
      password: values.password,
      phone: values.phone ?? "",
    });
    if (error) {
      setFormError(
        error.status === 422 || error.code === "USER_ALREADY_EXISTS"
          ? "An account with this email already exists. Sign in instead."
          : "We could not create your account. Check your details and try again.",
      );
      return;
    }
    setDone(true);
  });

  if (done) {
    return (
      <div role="status" className="flex flex-col gap-3 text-base">
        <p className="font-medium">Check your email to confirm your account.</p>
        <p className="text-muted-foreground">
          After you confirm, wait for the owner to approve your account. You will see a waiting
          screen until then.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <AuthFormField id="fullName" label="Full name" error={errors.fullName?.message}>
        <Input
          id="fullName"
          autoComplete="name"
          className="min-h-11 text-base"
          {...register("fullName")}
        />
      </AuthFormField>
      <AuthFormField id="email" label="Email" error={errors.email?.message}>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          className="min-h-11 text-base"
          {...register("email")}
        />
      </AuthFormField>
      <AuthFormField
        id="phone"
        label="Phone (optional)"
        error={errors.phone?.message}
        hint="Used only by the owner to contact you."
      >
        <Input
          id="phone"
          type="tel"
          autoComplete="tel"
          className="min-h-11 text-base"
          {...register("phone")}
        />
      </AuthFormField>
      <AuthFormField
        id="password"
        label="Password"
        error={errors.password?.message}
        hint="At least 10 characters, with a letter and a number."
      >
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          className="min-h-11 text-base"
          {...register("password")}
        />
      </AuthFormField>
      <AuthFormField
        id="confirmPassword"
        label="Confirm password"
        error={errors.confirmPassword?.message}
      >
        <Input
          id="confirmPassword"
          type="password"
          autoComplete="new-password"
          className="min-h-11 text-base"
          {...register("confirmPassword")}
        />
      </AuthFormField>
      {formError ? (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      ) : null}
      <Button type="submit" size="lg" className="min-h-11 text-base" disabled={isSubmitting}>
        {isSubmitting ? "Creating account..." : "Create account"}
      </Button>
    </form>
  );
}
