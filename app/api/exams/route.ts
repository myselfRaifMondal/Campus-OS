import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth";
import { assertActiveExamLimit } from "@/lib/entitlements";
const schema=z.object({title:z.string().min(3).max(160),examDate:z.string().date(),targetScore:z.string().max(100).nullable().optional()});
export async function POST(request:Request){try{const {supabase,user}=await requireApiUser(),input=schema.parse(await request.json());if(new Date(`${input.examDate}T00:00:00`)<=new Date())return NextResponse.json({error:"Choose an exam date in the future."},{status:400});await assertActiveExamLimit(user.id);const {data,error}=await supabase.from("exams").insert({user_id:user.id,title:input.title,exam_date:input.examDate,target_score:input.targetScore??null,status:"active"}).select().single();if(error)throw error;return NextResponse.json({exam:data});}catch(error){const msg=error instanceof Error?error.message:"Could not create exam.";return NextResponse.json({error:msg.includes("LIMIT_REACHED")?"Your current plan has reached its active-exam limit.":msg},{status:400});}}
