import { NextResponse } from "next/server";
import { env } from "@/lib/env";
export async function GET(){return NextResponse.json({key:env.WEB_PUSH_PUBLIC_KEY??null});}
