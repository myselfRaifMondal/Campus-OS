import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth";

const schema=z.object({fullName:z.string().trim().min(2).max(80),educationLevel:z.enum(["school","college","competitive"]),dailyStudyGoalMinutes:z.number().int().min(30).max(900),timezone:z.string().min(1).max(80)});
export async function POST(request:Request){try{const {supabase,user}=await requireApiUser(),input=schema.parse(await request.json());const {error}=await supabase.from("profiles").update({full_name:input.fullName,education_level:input.educationLevel,daily_study_goal_minutes:input.dailyStudyGoalMinutes,timezone:input.timezone,onboarding_completed_at:new Date().toISOString()}).eq("id",user.id);if(error)throw error;return NextResponse.json({ok:true});}catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Could not save onboarding."},{status:400});}}
