import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { planGenerationSchema } from "@/lib/schemas";
import { buildStudyPlan } from "@/lib/planner";
import { consumeEntitlement,CREDIT_COSTS } from "@/lib/entitlements";
export async function POST(request:Request){try{
 const {supabase,user}=await requireApiUser(),input=planGenerationSchema.parse(await request.json());
 const [{data:exam},{data:topics},{data:blocked}]=await Promise.all([
  supabase.from("exams").select("id,exam_date").eq("id",input.examId).eq("user_id",user.id).single(),
  supabase.from("topics").select("id,title,estimated_minutes,difficulty,importance,weightage_hint,status").eq("exam_id",input.examId).eq("user_id",user.id),
  supabase.from("blocked_dates").select("date").eq("exam_id",input.examId).eq("user_id",user.id)
 ]);
 if(!exam)return NextResponse.json({error:"Exam not found."},{status:404});if(!topics?.length)return NextResponse.json({error:"Upload and save a syllabus first."},{status:400});
 await consumeEntitlement(user.id,"ai_credits",CREDIT_COSTS.plan_generation);
 const availability=input.availability??[0,1,2,3,4,5,6].map(dayOfWeek=>({dayOfWeek,availableMinutes:dayOfWeek===0?90:120}));
 const plan=buildStudyPlan({examDate:exam.exam_date,availability,blockedDates:blocked?.map(b=>b.date),intensity:input.intensity,topics:topics.map((t:any)=>({id:t.id,title:t.title,estimatedMinutes:t.estimated_minutes,difficulty:t.difficulty,importance:t.importance,weightageHint:t.weightage_hint,status:t.status}))});
 await supabase.from("availability_rules").delete().eq("exam_id",input.examId).eq("user_id",user.id);
 await supabase.from("availability_rules").insert(availability.map(a=>({user_id:user.id,exam_id:input.examId,day_of_week:a.dayOfWeek,available_minutes:a.availableMinutes})));
 await supabase.from("study_tasks").delete().eq("exam_id",input.examId).eq("user_id",user.id).in("status",["todo","in_progress","missed"]);
 const {data:studyPlan,error:planError}=await supabase.from("study_plans").insert({user_id:user.id,exam_id:input.examId,status:"active",generation_input:{availability,intensity:input.intensity},generated_at:new Date().toISOString()}).select().single();if(planError)throw planError;
 const {error:taskError}=await supabase.from("study_tasks").insert(plan.map(task=>({user_id:user.id,exam_id:input.examId,plan_id:studyPlan.id,topic_id:task.topicId,scheduled_date:task.scheduledDate,duration_minutes:task.durationMinutes,task_type:task.taskType,title:task.title,priority:task.priority,status:"todo",revision_stage:task.revisionStage??null})));if(taskError)throw taskError;
 return NextResponse.json({ok:true,taskCount:plan.length});
}catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Could not generate plan."},{status:400});}}
