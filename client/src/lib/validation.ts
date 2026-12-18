import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().min(1, "Enter your email.").email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

export const registerSchema = z.object({
  display_name: z.string().trim().min(1, "Enter your name.").max(40, "Name must be 40 characters or less."),
  username: z.string().regex(/^[A-Za-z0-9_]{3,20}$/, "Username must be 3-20 characters: letters, numbers or underscore."),
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters.").max(72, "Password is too long."),
});

export const profileSchema = z.object({
  display_name: z.string().trim().min(1, "Enter your name.").max(40, "Name must be 40 characters or less."),
  bio: z.string().trim().max(160, "Bio must be 160 characters or less."),
});

export const passwordSchema = z.object({
  current_password: z.string().min(1, "Enter your current password."),
  new_password: z.string().min(8, "New password must be at least 8 characters.").max(72, "Password is too long."),
});

/** Returns the first error message of each field. */
export function fieldErrors<T extends z.ZodTypeAny>(schema: T, data: unknown): Record<string, string> | null {
  const result = schema.safeParse(data);
  if (result.success) return null;
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!errors[key]) errors[key] = issue.message;
  }
  return errors;
}
