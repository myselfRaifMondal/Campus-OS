import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
export async function getCurrentUser() {
  const supabase = await createClient();
  return (await supabase.auth.getUser()).data.user;
}
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  return user;
}
export async function requireApiUser() {
  const supabase = await createClient();
  const user = (await supabase.auth.getUser()).data.user;
  if (!user) throw new Error("UNAUTHENTICATED");
  return { supabase, user };
}
