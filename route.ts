import { NextResponse } from "next/server";
import { admin, userFromReq } from "@/lib/server";
import { getPrediction } from "@/lib/replicate";

export const maxDuration = 60;

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const user = await userFromReq(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = admin();
  const { data: row } = await db.from("generations").select("*").eq("id", params.id).eq("user_id", user.id).single();
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (row.status !== "processing" || !row.prediction_id) return NextResponse.json(row);

  const p = await getPrediction(row.prediction_id);
  if (p.status === "succeeded") {
    const out = Array.isArray(p.output) ? p.output[0] : p.output;
    const buf = await (await fetch(out!)).arrayBuffer();
    const path = `${user.id}/${row.id}.mp4`;
    await db.storage.from("videos").upload(path, buf, { contentType: "video/mp4", upsert: true });
    const { data } = db.storage.from("videos").getPublicUrl(path);
    await db.from("generations").update({ status: "succeeded", video_url: data.publicUrl }).eq("id", row.id);
  } else if (p.status === "failed" || p.status === "canceled") {
    await db.from("generations").update({ status: "failed", error: (p.error || p.status).slice(0, 300) }).eq("id", row.id);
  }
  const { data: fresh } = await db.from("generations").select("*").eq("id", row.id).single();
  return NextResponse.json(fresh);
}
