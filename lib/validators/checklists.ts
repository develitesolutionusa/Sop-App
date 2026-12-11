import { z } from "zod";
import { passwordSchema, phonePattern } from "@/lib/validators/auth";

// Every value that comes from the browser is validated here before use.
// The client never sends a user id, role, status or timestamp.

export const taskIdSchema = z.object({
  taskId: z.uuid("This task could not be found."),
  note: z
    .string()
    .trim()
    .max(500, "Keep the note under 500 characters.")
    .optional()
    .transform((value) => (value === undefined || value === "" ? undefined : value)),
  photoPath: z
    .string()
    .max(300, "This photo could not be attached. Upload it again.")
    .regex(
      /^completions\/[A-Za-z0-9_-]+\/[^/]+$/,
      "This photo could not be attached. Upload it again.",
    )
    .optional(),
});

export const completionIdSchema = z.object({
  completionId: z.uuid("This check-off could not be found."),
});

export const profileUpdateSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Enter your full name.")
    .max(100, "Keep the name under 100 characters."),
  phone: z
    .string()
    .trim()
    .refine((v) => v === "" || phonePattern.test(v), "Enter a valid phone number.")
    .transform((v) => (v === "" ? null : v)),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: "The passwords do not match.",
    path: ["confirmPassword"],
  });

export const historyRangeSchema = z
  .object({
    from: z.iso.date("Choose a start date."),
    to: z.iso.date("Choose an end date."),
  })
  .refine((v) => v.from <= v.to, {
    message: "The start date must be before the end date.",
    path: ["from"],
  })
  .refine((v) => daysBetween(v.from, v.to) <= 92, {
    message: "Choose a range of 93 days or less.",
    path: ["to"],
  });

function daysBetween(from: string, to: string): number {
  const ms = Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

export type TaskIdInput = z.infer<typeof taskIdSchema>;
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type HistoryRangeInput = z.infer<typeof historyRangeSchema>;
