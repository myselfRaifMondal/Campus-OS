import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { googleConnectUrl } from "@/lib/google";
import { signOAuthState } from "@/lib/crypto";
import { env } from "@/lib/env";
export async function GET(){try{const {user}=await requireApiUser();const state=signOAuthState({userId:user.id,issuedAt:Date.now(),nonce:crypto.randomUUID()});return NextResponse.redirect(googleConnectUrl(state));}catch{return NextResponse.redirect(new URL("/settings?google=error",env.NEXT_PUBLIC_APP_URL));}}
