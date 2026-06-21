import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { OnboardingForm } from "@/components/onboarding-form";
export default async function Onboarding(){const user=await requireUser();const supabase=await createClient();const {data:profile}=await supabase.from("profiles").select("full_name,onboarding_completed_at").eq("id",user.id).single();if(profile?.onboarding_completed_at)redirect("/dashboard");return <div><div className="app-top"><div><div className="eyebrow">Welcome to Campus OS</div><h1>Set your study baseline.</h1><p>We will use this only to create more realistic plans. You can change it any time.</p></div></div><OnboardingForm email={user.email??""} initialName={profile?.full_name}/></div>}
