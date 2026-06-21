import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { createRazorpaySubscription } from "@/lib/razorpay";
import { env } from "@/lib/env";
export async function POST(){try{const {user}=await requireApiUser();if(!user.email)return NextResponse.json({error:"An email address is required for billing."},{status:400});const subscription=await createRazorpaySubscription(user.id,user.email);return NextResponse.json({subscriptionId:subscription.id,keyId:env.RAZORPAY_KEY_ID});}catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Could not start checkout."},{status:400});}}
