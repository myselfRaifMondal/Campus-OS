import { NextResponse, type NextRequest } from "next/server";
import { exchangeGoogleCode, saveGoogleConnection } from "@/lib/google";
import { verifyOAuthState } from "@/lib/crypto";
import { env } from "@/lib/env";
export async function GET(request:NextRequest){const url=new URL(request.url),code=url.searchParams.get("code"),state=url.searchParams.get("state");try{if(!code||!state)throw new Error("Missing Google response.");const data=verifyOAuthState<{userId:string;issuedAt:number}>(state);if(!data.userId||Date.now()-data.issuedAt>600000)throw new Error("Expired request.");await saveGoogleConnection(data.userId,await exchangeGoogleCode(code));return NextResponse.redirect(new URL("/settings?google=connected",env.NEXT_PUBLIC_APP_URL));}catch{return NextResponse.redirect(new URL("/settings?google=error",env.NEXT_PUBLIC_APP_URL));}}
