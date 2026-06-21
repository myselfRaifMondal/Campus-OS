import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { LearningLab } from "@/components/learning-lab";
export default async function Learning(){const user=await requireUser(),supabase=await createClient();const {data:topics}=await supabase.from("topics").select("id,title,exams(title)").eq("user_id",user.id).neq("status","completed").order("created_at").limit(100);return <><div className="app-top"><div><div className="eyebrow">Learning Lab</div><h1>Learn, retrieve, practise.</h1><p>Use small targeted AI actions to turn your syllabus into understanding and active recall.</p></div></div><LearningLab topics={(topics??[]).map((t:any)=>({id:t.id,title:t.title,examTitle:t.exams?.title??null}))}/></>}
