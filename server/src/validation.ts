import { z } from "zod";

const username = z.string().regex(/^[A-Za-z0-9_]{3,20}$/, "Username must be 3-20 characters: letters, numbers or underscore.");
const password = z.string().min(8, "Password must be at least 8 characters.").max(72, "Password is too long.");

export const registerSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(120),
  password,
  username,
  display_name: z.string().trim().min(1, "Enter your name.").max(40, "Name must be 40 characters or less."),
});
export const loginSchema = z.object({
  email: z.string().trim().min(1, "Enter your email."),
  password: z.string().min(1, "Enter your password."),
});
export const profileSchema = z.object({
  display_name: z.string().trim().min(1, "Enter your name.").max(40, "Name must be 40 characters or less."),
  bio: z.string().trim().max(160, "Bio must be 160 characters or less."),
});
export const visibility = z.enum(["public", "friends", "me"]);
export const settingsSchema = z
  .object({
    profile_visibility: z.enum(["public", "friends"]),
    friends_list_visibility: z.enum(["everyone", "friends", "me"]),
    friend_requests_from: z.enum(["everyone", "nobody"]),
    default_post_visibility: visibility,
    show_online: z.boolean(),
    notify_likes: z.boolean(),
    notify_comments: z.boolean(),
    notify_requests: z.boolean(),
  })
  .partial();
export const postSchema = z.object({
  content: z.string().trim().max(500, "A post can have at most 500 characters."),
  visibility: visibility.optional(),
});
export const postUpdateSchema = z.object({
  content: z.string().trim().max(500, "A post can have at most 500 characters.").optional(),
  visibility: visibility.optional(),
});
export const commentSchema = z.object({
  content: z.string().trim().min(1, "Write a comment first.").max(300, "A comment can have at most 300 characters."),
});
export const passwordChangeSchema = z.object({ current_password: z.string().min(1, "Enter your current password."), new_password: password });
export const deleteAccountSchema = z.object({ password: z.string().min(1, "Enter your password.") });
export const friendRequestSchema = z.object({ userId: z.number().int().positive() });
