import "./globals.css";
import Link from "next/link";
export const metadata = { title: "Prowider | Lead Distribution", description: "Lead generation and automatic provider distribution" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><header className="bg-slate-950 text-white"><div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4"><Link href="/" className="text-xl font-bold tracking-tight">Prowider<span className="text-cyan-400">.</span></Link><nav className="flex gap-5 text-sm text-slate-200"><Link href="/request-service">Request Service</Link><Link href="/dashboard">Dashboard</Link><Link href="/test-tools">Test Tools</Link></nav></div></header><main className="mx-auto max-w-7xl px-5 py-8">{children}</main><footer className="mt-16 border-t bg-white py-6 text-center text-xs text-slate-500">Prowider · Lead Generation & Automatic Distribution System</footer></body></html>;
}