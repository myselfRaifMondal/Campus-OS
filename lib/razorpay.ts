import { createHmac, timingSafeEqual } from "crypto";
import { env } from "@/lib/env";
const endpoint="https://api.razorpay.com/v1";
function auth() {
  if(!env.RAZORPAY_KEY_ID||!env.RAZORPAY_KEY_SECRET) throw new Error("Razorpay is not configured.");
  return `Basic ${Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString("base64")}`;
}
export async function createRazorpaySubscription(userId:string,email:string) {
  if(!env.RAZORPAY_PRO_PLAN_ID) throw new Error("RAZORPAY_PRO_PLAN_ID is missing.");
  const response=await fetch(`${endpoint}/subscriptions`,{method:"POST",headers:{Authorization:auth(),"Content-Type":"application/json"},body:JSON.stringify({
    plan_id:env.RAZORPAY_PRO_PLAN_ID,total_count:120,quantity:1,customer_notify:1,notes:{user_id:userId,email,product:"campus_os_pro"}
  })});
  if(!response.ok) throw new Error(`Razorpay subscription creation failed: ${(await response.text()).slice(0,300)}`);
  return response.json();
}
export const verifyRazorpayWebhook=(raw:string,signature:string|null)=>{
  if(!env.RAZORPAY_WEBHOOK_SECRET||!signature) return false;
  const expected=createHmac("sha256",env.RAZORPAY_WEBHOOK_SECRET).update(raw).digest("hex");
  return expected.length===signature.length && timingSafeEqual(Buffer.from(expected),Buffer.from(signature));
};
