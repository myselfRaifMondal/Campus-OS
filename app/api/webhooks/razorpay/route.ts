import { NextResponse } from "next/server";
import { verifyRazorpayWebhook } from "@/lib/razorpay";
import { createAdminClient } from "@/lib/supabase/admin";
import { applyPlanEntitlements } from "@/lib/entitlements";
export async function POST(request:Request){
 const raw=await request.text();
 if(!verifyRazorpayWebhook(raw,request.headers.get("x-razorpay-signature")))return NextResponse.json({error:"Invalid signature"},{status:401});
 try{
  const payload=JSON.parse(raw),event=payload.event as string,entity=payload.payload?.subscription?.entity,userId=entity?.notes?.user_id;
  const eventId=request.headers.get("x-razorpay-event-id")??`${event}:${entity?.id}:${entity?.current_end}`,admin=createAdminClient();
  const {error:existing}=await admin.from("payment_events").insert({provider:"razorpay",provider_event_id:eventId,event_type:event,payload,processed_at:new Date().toISOString()});
  if(existing?.code==="23505")return NextResponse.json({ok:true,duplicate:true});if(existing)throw existing;
  if(!userId||!entity?.id)return NextResponse.json({ok:true,ignored:true});
  const map:Record<string,string>={"subscription.activated":"active","subscription.charged":"active","subscription.cancelled":"cancelled","subscription.completed":"completed","subscription.halted":"halted","subscription.paused":"paused"};
  const status=map[event]??entity.status??"created";
  await admin.from("subscriptions").upsert({user_id:userId,provider:"razorpay",provider_subscription_id:entity.id,plan_key:"pro",status,current_period_end:entity.current_end?new Date(entity.current_end*1000).toISOString():null,cancelled_at:["cancelled","completed"].includes(status)?new Date().toISOString():null,updated_at:new Date().toISOString()},{onConflict:"provider,provider_subscription_id"});
  await applyPlanEntitlements(userId,status==="active"?"pro":"free");
  await admin.from("audit_logs").insert({user_id:userId,event_type:`billing.${event}`,metadata:{subscriptionId:entity.id,status}});
  return NextResponse.json({ok:true});
 }catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Webhook failed."},{status:500});}
}
