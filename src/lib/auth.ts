import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
const key = () => new TextEncoder().encode(process.env.SESSION_SECRET || "dev-only-change-this-session-secret-32chars");
export async function createSession(email: string) {
  const token = await new SignJWT({ email, role: "admin" }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("8h").sign(key());
  cookies().set("prowider_session", token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
}
export async function isAdmin() {
  const token = cookies().get("prowider_session")?.value;
  if (!token) return false;
  try { const { payload } = await jwtVerify(token, key()); return payload.role === "admin"; } catch { return false; }
}
export async function requireAdmin() { if (!(await isAdmin())) throw new Error("UNAUTHORIZED"); }