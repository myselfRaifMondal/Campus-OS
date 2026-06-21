import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata={title:"Campus OS — Academic operating system",description:"Adaptive syllabus-to-study-plan system.",manifest:"/manifest.webmanifest"};
export default function RootLayout({children}:{children:React.ReactNode}) {return <html lang="en"><body>{children}</body></html>;}
