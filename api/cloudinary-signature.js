import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { createHash, randomBytes } from "node:crypto";

const OWNERS = new Set(["nyBxsKn3krW46iHdXl1TkXkQIkB3", "bbCM83EinvgdNCxI3iWXgk9GAHc2"]);
function firebaseAuth() {
  if (!getApps().length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    if (!raw) throw new Error("Firebase Admin is not configured.");
    initializeApp({ credential: cert(JSON.parse(raw)) });
  }
  return getAuth();
}
function signature(params) {
  const source = Object.keys(params).sort().map(key => key + "=" + params[key]).join("&") + process.env.CLOUDINARY_API_SECRET;
  return createHash("sha1").update(source).digest("hex");
}
function send(res, status, data) { return res.status(status).json(data); }
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, private");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return send(res,405,{error:"Method not allowed."}); }
  const cloudName=process.env.CLOUDINARY_CLOUD_NAME, apiKey=process.env.CLOUDINARY_API_KEY, apiSecret=process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) return send(res,503,{error:"Cloudinary is not fully configured in Vercel Production."});
  try {
    const header=req.headers.authorization||"";
    if (!header.startsWith("Bearer ")) return send(res,401,{error:"Please sign in again."});
    const decoded=await firebaseAuth().verifyIdToken(header.slice(7));
    if (decoded.email_verified !== true || !OWNERS.has(decoded.uid)) return send(res,403,{error:"Only a verified BITJ owner can manage school media."});
    let body=req.body||{}; if(typeof body==="string"){try{body=JSON.parse(body)}catch{body={}}}
    const action=body.action||"sign";
    if(action==="sign"){
      const timestamp=Math.floor(Date.now()/1000);
      const folder="bitj-media/school-news";
      const publicId="news-"+Date.now()+"-"+randomBytes(8).toString("hex");
      const params={folder,public_id:publicId,timestamp};
      return send(res,200,{cloudName,apiKey,timestamp,folder,publicId,signature:signature(params)});
    }
    if(action==="delete"){
      const publicId=String(body.publicId||"");
      if(!/^bitj-media\/school-news\/news-[a-zA-Z0-9-]+$/.test(publicId)) return send(res,400,{error:"Invalid school news image."});
      const timestamp=Math.floor(Date.now()/1000);
      const params={public_id:publicId,timestamp};
      const sig=signature(params);
      const form=new URLSearchParams({public_id:publicId,timestamp:String(timestamp),api_key:apiKey,signature:sig});
      const response=await fetch("https://api.cloudinary.com/v1_1/"+encodeURIComponent(cloudName)+"/image/destroy",{method:"POST",body:form});
      const result=await response.json();
      if(!response.ok || !["ok","not found"].includes(result.result)) return send(res,502,{error:"Cloudinary could not delete the photo."});
      return send(res,200,{ok:true});
    }
    return send(res,400,{error:"Unknown action."});
  } catch(error) {
    console.error("BITJ Cloudinary API error:",error);
    return send(res,500,{error:"The media request could not be completed."});
  }
}
