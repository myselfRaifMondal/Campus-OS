import { NextResponse,type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { applyPlanEntitlements } from "@/lib/entitlements";
const allowed=(req:NextRequest)=>req.headers.get("authorization")===`Bearer ${env.CRON_SECRET}`||Boolean(req.headers.get("x-vercel-cron"));
export async function GET(request:NextRequest){if(!allowed(request))return NextResponse.json({error:"Unauthorized"},{status:401});const admin=createAdminClient(),{data:expired,error}=await admin.from("subscriptions").select("id,user_id").eq("status","trialing").lt("trial_ends_at",new Date().toISOString());if(error)return NextResponse.json({error:error.message},{status:500});for(const sub of expired??[]){await admin.from("subscriptions").update({status:"expired",updated_at:new Date().toISOString()}).eq("id",sub.id);await applyPlanEntitlements(sub.user_id,"free");}const reset=new Date();reset.setMonth(reset.getMonth()+1,1);reset.setHours(0,0,0,0);await admin.from("entitlements").update({usage_value:0,resets_at:reset.toISOString()}).lte("resets_at",new Date().toISOString());return NextResponse.json({ok:true,expired:expired?.length??0});}
