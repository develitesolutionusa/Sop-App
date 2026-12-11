import { z } from "zod";
import { phonePattern } from "@/lib/validators/auth";

// Every value an admin sends is validated here before it reaches the database.

// True when the runtime knows this IANA timezone name (for example America/Chicago).
export function isValidTimeZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

// Removes LIKE wildcards so a search for "100%" matches literally.
export function stripLikeWildcards(value: string): string {
  return value.replace(/[%_\\]/g, "");
}

const uuid = z.uuid("This item could not be found.");

const fullNameSchema = z
  .string()
  .trim()
  .min(2, "Enter the full name.")
  .max(100, "Keep the name under 100 characters.");

const phoneSchema = z
  .string()
  .trim()
  .refine((v) => v === "" || phonePattern.test(v), "Enter a valid phone number.")
  .transform((v) => (v === "" ? null : v));

// Employees -------------------------------------------------------------------------------

export const employeeActionSchema = z.object({
  userId: z.string().min(1, "This employee could not be found.").max(100),
  action: z.enum(["approve", "reject", "deactivate", "reactivate"]),
});

export const employeeUpdateSchema = z.object({
  userId: z.string().min(1, "This employee could not be found.").max(100),
  fullName: fullNameSchema,
  phone: phoneSchema,
});

export const employeeFilterSchema = z.object({
  q: z
    .string()
    .trim()
    .max(80)
    .transform((v) => stripLikeWildcards(v)),
  status: z.enum(["all", "pending", "active", "deactivated"]),
});

// Checklists and tasks --------------------------------------------------------------------

const checklistNameSchema = z
  .string()
  .trim()
  .min(1, "Enter a checklist name.")
  .max(60, "Keep the name under 60 characters.");

export const createChecklistSchema = z.object({ name: checklistNameSchema });

export const updateChecklistSchema = z.object({
  checklistId: uuid,
  name: checklistNameSchema,
  isActive: z.boolean(),
});

export const checklistIdOnlySchema = z.object({ checklistId: uuid });
export const taskIdOnlySchema = z.object({ taskId: uuid });

export const moveSchema = z.object({
  id: uuid,
  direction: z.enum(["up", "down"]),
});

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

const taskFieldsSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Enter a task title.")
    .max(120, "Keep the title under 120 characters."),
  description: z
    .string()
    .trim()
    .max(500, "Keep the description under 500 characters.")
    .transform((v) => (v === "" ? null : v)),
  scheduledTime: z.string().regex(timePattern, "Enter a time like 10:30."),
  daysOfWeek: z
    .array(z.number().int().min(0).max(6))
    .min(1, "Choose at least one day.")
    .transform((days) => [...new Set(days)].sort((a, b) => a - b)),
  requiresNote: z.boolean(),
  requiresPhoto: z.boolean(),
});

export const createTaskSchema = taskFieldsSchema.extend({ checklistId: uuid });
export const updateTaskSchema = taskFieldsSchema.extend({ taskId: uuid });

// Settings --------------------------------------------------------------------------------

export const settingsSchema = z.object({
  storeName: z
    .string()
    .trim()
    .min(1, "Enter the store name.")
    .max(80, "Keep the name under 80 characters."),
  timezone: z
    .string()
    .trim()
    .refine(isValidTimeZone, "Choose a valid timezone, such as America/Chicago."),
  graceMinutes: z.number().int("Use whole minutes.").min(0).max(120, "Use 120 minutes or less."),
  undoMinutes: z.number().int("Use whole minutes.").min(0).max(30, "Use 30 minutes or less."),
});

// Audit log -------------------------------------------------------------------------------

export const AUDIT_ENTITIES = ["all", "profile", "checklist", "task", "settings"] as const;

export const auditFilterSchema = z.object({
  entity: z.enum(AUDIT_ENTITIES).default("all"),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type SettingsInput = z.infer<typeof settingsSchema>;
export type EmployeeUpdateInput = z.infer<typeof employeeUpdateSchema>;
export type AuditFilter = z.infer<typeof auditFilterSchema>;
export type EmployeeFilter = z.infer<typeof employeeFilterSchema>;
