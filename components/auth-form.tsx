"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function AuthForm({mode}:{mode:"sign-in"|"sign-up"}) {
  const router=useRouter(),[email,setEmail]=useState(""),[password,setPassword]=useState(""),[name,setName]=useState(""),[loading,setLoading]=useState(false),[error,setError]=useState<string|null>(null);
  async function submit(e:React.FormEvent) {
    e.preventDefault();setLoading(true);setError(null);
    try {
      const supabase=createClient(), redirectTo=`${window.location.origin}/api/auth/callback?next=/onboarding`;
      const result=mode==="sign-up"
        ?await supabase.auth.signUp({email,password,options:{data:{full_name:name},emailRedirectTo:redirectTo}})
        :await supabase.auth.signInWithPassword({email,password});
      if(result.error)return setError(result.error.message);
      if(mode==="sign-up"&&!result.data.session)return setError("Check your email to confirm the account, then sign in.");
      router.push(mode==="sign-up"?"/onboarding":"/dashboard");router.refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Authentication is not configured.");
    } finally {
      setLoading(false);
    }
  }
  async function google() {
    setLoading(true);setError(null);
    try {
      const {error}=await createClient().auth.signInWithOAuth({provider:"google",options:{redirectTo:`${window.location.origin}/api/auth/callback?next=/onboarding`}});
      if(error)setError(error.message);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Authentication is not configured.");
    } finally {
      setLoading(false);
    }
  }
  return <form onSubmit={submit}><div className="field">{mode==="sign-up"&&<><label htmlFor="name">Your name</label><input id="name" value={name} onChange={e=>setName(e.target.value)} required placeholder="Soumyadeep"/></>}<label htmlFor="email">Email address</label><input id="email" type="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="you@example.com"/><label htmlFor="password">Password</label><input id="password" type="password" minLength={8} value={password} onChange={e=>setPassword(e.target.value)} required placeholder="At least 8 characters"/></div><button className="btn primary" style={{width:"100%",marginTop:18}} disabled={loading}>{loading?"Working…":mode==="sign-up"?"Create account":"Sign in"}</button><div className="divider"/><button type="button" className="btn" style={{width:"100%"}} onClick={google} disabled={loading}>G&nbsp;&nbsp;Continue with Google</button>{error&&<div className="error">{error}</div>}<p className="small" style={{marginTop:15}}>By continuing, you accept Campus OS terms, privacy policy, and AI usage notice.</p></form>;
}
