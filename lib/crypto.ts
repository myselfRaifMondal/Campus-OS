import crypto from "crypto";
import { env } from "@/lib/env";
const key=()=>{if(!env.DATA_ENCRYPTION_KEY) throw new Error("DATA_ENCRYPTION_KEY required.");return crypto.createHash("sha256").update(env.DATA_ENCRYPTION_KEY).digest();};
export function encrypt(value:string) {const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv("aes-256-gcm",key(),iv),encrypted=Buffer.concat([cipher.update(value,"utf8"),cipher.final()]),tag=cipher.getAuthTag();return [iv,tag,encrypted].map(x=>x.toString("base64url")).join(".");}
export function decrypt(value:string) {const [iv,tag,encrypted]=value.split(".");const decipher=crypto.createDecipheriv("aes-256-gcm",key(),Buffer.from(iv,"base64url"));decipher.setAuthTag(Buffer.from(tag,"base64url"));return Buffer.concat([decipher.update(Buffer.from(encrypted,"base64url")),decipher.final()]).toString("utf8");}

export function signOAuthState(payload:Record<string,unknown>){const body=Buffer.from(JSON.stringify(payload)).toString("base64url");const signature=crypto.createHmac("sha256",key()).update(body).digest("base64url");return `${body}.${signature}`;}
export function verifyOAuthState<T extends Record<string,unknown>>(state:string):T{const [body,signature]=state.split(".");if(!body||!signature)throw new Error("Invalid OAuth state.");const expected=crypto.createHmac("sha256",key()).update(body).digest("base64url");if(expected.length!==signature.length||!crypto.timingSafeEqual(Buffer.from(expected),Buffer.from(signature)))throw new Error("Invalid OAuth state.");return JSON.parse(Buffer.from(body,"base64url").toString("utf8")) as T;}
