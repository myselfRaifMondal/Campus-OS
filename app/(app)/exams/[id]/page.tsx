import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { daysUntil, formatDate } from "@/lib/utils";
import { SyllabusUpload } from "@/components/syllabus-upload";
import { PlanGenerator } from "@/components/plan-generator";
export default async function Exam({params}:{params:Promise<{id:string}>}){
 const {id}=await params,user=await requireUser(),supabase=await createClient();
 const [{data:exam},{data:subjects},{data:topics},{data:tasks}]=await Promise.all([
  supabase.from("exams").select("*").eq("id",id).eq("user_id",user.id).single(),
  supabase.from("subjects").select("id,name").eq("exam_id",id),
  supabase.from("topics").select("id,title,difficulty,importance,estimated_minutes,status,modules(title,subjects(name))").eq("exam_id",id).eq("user_id",user.id).order("created_at"),
  supabase.from("study_tasks").select("id").eq("exam_id",id).eq("user_id",user.id)
 ]);
 if(!exam)notFound();
 return <><div className="app-top"><div><div className="eyebrow">{daysUntil(exam.exam_date)} days to go</div><h1>{exam.title}</h1><p>Exam date: {formatDate(exam.exam_date)} · {exam.target_score?`Target: ${exam.target_score}`:"Set a realistic pace and let the plan adapt."}</p></div><span className="tag">{exam.status}</span></div><div className="grid two"><section className="card"><div className="split"><div><b>1. Build the syllabus map</b><div className="small">Raw source files automatically delete after 7 days.</div></div><span className="tag">AI credits apply</span></div><SyllabusUpload examId={id}/></section><section className="card"><div className="split"><div><b>2. Generate the schedule</b><div className="small">Availability + topics + exam date become tasks, practice, and revisions.</div></div><span className="tag">{tasks?.length??0} tasks</span></div><PlanGenerator examId={id} hasTopics={Boolean(topics?.length)} hasPlan={Boolean(tasks?.length)}/></section></div><section className="card" style={{marginTop:20}}><div className="split"><div><b>Topic map</b><div className="small">Review AI-extracted topics before or after creating a plan.</div></div><span className="tag">{topics?.length??0} topics</span></div>{topics?.length?<div style={{marginTop:15}}>{topics.map((topic:any)=><div className="topic-row" key={topic.id}><div className="split"><b>{topic.title}</b><span className={`status ${topic.status}`}>{topic.status}</span></div><div className="small">{topic.modules?.subjects?.name??subjects?.[0]?.name??"Subject"} · {topic.modules?.title??"General"} · {topic.estimated_minutes} min · {topic.difficulty} · {topic.importance} impact</div></div>)}</div>:<div className="empty" style={{marginTop:16}}>Upload your syllabus to create the first topic map.</div>}</section></>
}
