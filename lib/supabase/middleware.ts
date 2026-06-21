import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({request});
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Public pages should still be available before Supabase is configured. Authenticated
  // routes will report the missing configuration when they try to create a client.
  if (!url || !anonKey) return response;

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: cookies => {
        cookies.forEach(({name,value})=>request.cookies.set(name,value));
        response = NextResponse.next({request});
        cookies.forEach(({name,value,options})=>response.cookies.set(name,value,options));
      }
    }
  });
  await supabase.auth.getUser();
  return response;
}
