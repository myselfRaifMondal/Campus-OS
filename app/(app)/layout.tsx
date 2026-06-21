import Link from "next/link";
import { requireUser } from "@/lib/auth";
export const dynamic = "force-dynamic";
const nav=[["⌂","Dashboard","/dashboard"],["◫","Exams","/exams/new"],["✓","Study tasks","/study"],["◈","Progress","/progress"],["✦","Learning lab","/learning"],["⚙","Settings","/settings"]];
export default async function AppLayout({children}:{children:React.ReactNode}) {
  const user=await requireUser();
  return <div className="app-shell"><aside className="sidebar"><Link className="brand" href="/dashboard"><span className="brand-mark">C</span>Campus OS</Link><nav className="side-nav">{nav.map(([icon,label,href])=><Link className="side-link" key={href} href={href}><span style={{marginRight:10}}>{icon}</span>{label}</Link>)}</nav><div className="side-footer"><div className="card soft"><div style={{fontSize:12,color:"var(--muted)"}}>Signed in as</div><div style={{fontSize:13,marginTop:4,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{user.email}</div></div></div></aside><div className="mobile-nav"><Link className="brand" href="/dashboard"><span className="brand-mark">C</span>Campus OS</Link><Link className="btn" href="/settings">Settings</Link></div><main className="page">{children}</main></div>
}
