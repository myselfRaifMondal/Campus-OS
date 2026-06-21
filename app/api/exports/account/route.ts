import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
export async function GET(){try{
 const {supabase,user}=await requireApiUser(),tables=["profiles","exams","subjects","modules","topics","study_plans","study_tasks","revision_events","quiz_sets","flashcard_decks","notification_preferences","subscriptions"] as const,data:Record<string,unknown>={exportedAt:new Date().toISOString(),userId:user.id};
 for(const table of tables){const {data:rows,error}=await supabase.from(table).select("*").eq("user_id",user.id);if(error&&table!=="profiles")throw error;data[table]=rows??[];}
 return new NextResponse(JSON.stringify(data,null,2),{headers:{"Content-Type":"application/json","Content-Disposition":"attachment; filename=campus-os-data-export.json"}});
}catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Could not export data."},{status:400});}}
