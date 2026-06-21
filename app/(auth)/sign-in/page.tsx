import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
export default function SignIn(){return <main className="auth-shell"><div className="auth-card card"><Link className="brand" href="/"><span className="brand-mark">C</span>Campus OS</Link><h1 style={{fontSize:31,letterSpacing:"-.05em",margin:"26px 0 6px"}}>Welcome back.</h1><p className="muted">Continue building your academic system.</p><AuthForm mode="sign-in"/><p className="small" style={{marginTop:18}}>New here? <Link style={{color:"var(--lime)"}} href="/sign-up">Create your account</Link></p></div></main>}
