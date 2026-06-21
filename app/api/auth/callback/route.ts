import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
export async function GET(request:NextRequest) {
  const {searchParams,origin}=new URL(request.url),code=searchParams.get("code"),next=searchParams.get("next")??"/dashboard";
  if(code){const supabase=await createClient();if(!(await supabase.auth.exchangeCodeForSession(code)).error)return NextResponse.redirect(`${origin}${next}`);}
  return NextResponse.redirect(`${origin}/sign-in?error=auth_callback_failed`);
}
