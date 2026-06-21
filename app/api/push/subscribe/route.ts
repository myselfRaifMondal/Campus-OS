import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth";
const schema=z.object({endpoint:z.string().url(),keys:z.object({p256dh:z.string(),auth:z.string()})});
export async function POST(request:Request){try{const {supabase,user}=await requireApiUser(),sub=schema.parse(await request.json());const {error}=await supabase.from("push_subscriptions").upsert({user_id:user.id,endpoint:sub.endpoint,p256dh:sub.keys.p256dh,auth:sub.keys.auth,updated_at:new Date().toISOString()},{onConflict:"endpoint"});if(error)throw error;return NextResponse.json({ok:true});}catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Could not save browser subscription."},{status:400});}}
