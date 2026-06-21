import { env } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { encrypt, decrypt } from "@/lib/crypto";

const scopes=["openid","email","profile","https://www.googleapis.com/auth/calendar.events","https://www.googleapis.com/auth/calendar.readonly","https://www.googleapis.com/auth/drive.readonly"];
export function googleConnectUrl(state:string) {
  if(!env.GOOGLE_CLIENT_ID||!env.GOOGLE_OAUTH_REDIRECT_URI) throw new Error("Google integration is not configured.");
  return "https://accounts.google.com/o/oauth2/v2/auth?"+new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,redirect_uri:env.GOOGLE_OAUTH_REDIRECT_URI,response_type:"code",access_type:"offline",prompt:"consent",scope:scopes.join(" "),state});
}
export async function exchangeGoogleCode(code:string) {
  if(!env.GOOGLE_CLIENT_ID||!env.GOOGLE_CLIENT_SECRET||!env.GOOGLE_OAUTH_REDIRECT_URI) throw new Error("Google integration is not configured.");
  const res=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({code,client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,redirect_uri:env.GOOGLE_OAUTH_REDIRECT_URI,grant_type:"authorization_code"})});
  if(!res.ok) throw new Error("Google token exchange failed.");
  return res.json() as Promise<{access_token:string;refresh_token?:string;expires_in:number;scope:string}>;
}
export async function saveGoogleConnection(userId:string,tokens:{access_token:string;refresh_token?:string;expires_in:number;scope:string}) {
  const admin=createAdminClient();
  const {error}=await admin.from("connected_accounts").upsert({user_id:userId,provider:"google",access_token_encrypted:encrypt(tokens.access_token),refresh_token_encrypted:tokens.refresh_token?encrypt(tokens.refresh_token):null,expires_at:new Date(Date.now()+tokens.expires_in*1000).toISOString(),scopes:tokens.scope.split(" "),updated_at:new Date().toISOString()},{onConflict:"user_id,provider"});
  if(error) throw error;
}
export async function createGoogleCalendarEvent(userId:string,event:{summary:string;description:string;start:string;end:string}) {
  const admin=createAdminClient();const {data,error}=await admin.from("connected_accounts").select("*").eq("user_id",userId).eq("provider","google").single();
  if(error||!data) throw new Error("Google Calendar is not connected.");
  let token=decrypt(data.access_token_encrypted);
  if(new Date(data.expires_at).getTime()<Date.now()+90_000) {
    if(!data.refresh_token_encrypted||!env.GOOGLE_CLIENT_ID||!env.GOOGLE_CLIENT_SECRET) throw new Error("Reconnect Google Calendar.");
    const refresh=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,refresh_token:decrypt(data.refresh_token_encrypted),grant_type:"refresh_token"})});
    if(!refresh.ok) throw new Error("Google token refresh failed.");
    const json=await refresh.json() as {access_token:string;expires_in:number};token=json.access_token;
    await admin.from("connected_accounts").update({access_token_encrypted:encrypt(token),expires_at:new Date(Date.now()+json.expires_in*1000).toISOString()}).eq("id",data.id);
  }
  const res=await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events",{method:"POST",headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json"},body:JSON.stringify({summary:event.summary,description:event.description,start:{dateTime:event.start},end:{dateTime:event.end},extendedProperties:{private:{source:"campus-os"}}})});
  if(!res.ok) throw new Error("Google Calendar event creation failed.");
  return res.json() as Promise<{id:string;htmlLink:string}>;
}
