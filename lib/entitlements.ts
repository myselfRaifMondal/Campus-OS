import { createAdminClient } from "@/lib/supabase/admin";

export const CREDIT_COSTS = {
  syllabus_parse:12,
  plan_generation:3,
  explanation:1,
  flashcard_deck:2,
  quiz_set:3
} as const;

export const FREE_LIMITS = {
  active_exams:1, syllabus_imports:1, ai_credits:12, whatsapp_reminders:0, sms_reminders:0
} as const;
export const PRO_LIMITS = {
  active_exams:5, syllabus_imports:3, ai_credits:120, whatsapp_reminders:20, sms_reminders:5
} as const;
export type FeatureKey = keyof typeof PRO_LIMITS;

export async function assertActiveExamLimit(userId:string) {
  const admin=createAdminClient();
  const [{data:row,error:limitError},{count,error:countError}]=await Promise.all([
    admin.from("entitlements").select("limit_value").eq("user_id",userId).eq("feature_key","active_exams").single(),
    admin.from("exams").select("id",{count:"exact",head:true}).eq("user_id",userId).neq("status","archived")
  ]);
  if(limitError) throw limitError;
  if(countError) throw countError;
  if((count??0)>=(row?.limit_value??0)) throw new Error("LIMIT_REACHED:active_exams");
}
export async function consumeEntitlement(userId:string, feature:FeatureKey, quantity=1) {
  const admin=createAdminClient();
  const {data,error}=await admin.rpc("consume_entitlement",{p_user_id:userId,p_feature_key:feature,p_quantity:quantity});
  if(error) throw error;
  if(!data) throw new Error(`LIMIT_REACHED:${feature}`);
}
export async function applyPlanEntitlements(userId:string, plan:"free"|"pro") {
  const admin=createAdminClient();
  const resetAt=new Date(); resetAt.setMonth(resetAt.getMonth()+1);
  const limits=plan==="pro"?PRO_LIMITS:FREE_LIMITS;
  const rows=Object.entries(limits).map(([feature_key,limit_value])=>({
    user_id:userId, feature_key, limit_value, usage_value:0, resets_at:resetAt.toISOString(), updated_at:new Date().toISOString()
  }));
  const {error}=await admin.from("entitlements").upsert(rows,{onConflict:"user_id,feature_key"});
  if(error) throw error;
}
