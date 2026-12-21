import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "./db";
import { createSupabaseClient } from "./supabase";

export type CurrentUser = { id: string; displayName: string; role: "ADMIN" | "EMPLOYEE" };

export async function findProfile(userId: string): Promise<CurrentUser | null> {
  const [profile] = await db()<CurrentUser[]>`
    select user_id as id, display_name as "displayName", role
    from public.profiles where user_id = ${userId}`;
  return profile ?? null;
}

/** An account without a profile has no access, even with a valid password. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createSupabaseClient();
  const { data } = await supabase.auth.getUser();
  return data.user ? findProfile(data.user.id) : null;
});

/** Call it in every page and Server Action: proxy.ts is only a first filter. */
export async function requireUser(): Promise<CurrentUser> {
  return (await getCurrentUser()) ?? redirect("/login");
}
