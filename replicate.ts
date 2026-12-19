const T2V = process.env.REPLICATE_T2V_MODEL || "wavespeedai/wan-2.1-t2v-480p";
const I2V = process.env.REPLICATE_I2V_MODEL || "wavespeedai/wan-2.1-i2v-480p";
const headers = () => ({
  Authorization: `Bearer ${process.env.REPLICATE_API_TOKEN}`,
  "Content-Type": "application/json",
});

export async function startPrediction(mode: "text" | "image", input: Record<string, unknown>) {
  const model = mode === "image" ? I2V : T2V;
  const r = await fetch(`https://api.replicate.com/v1/models/${model}/predictions`, {
    method: "POST", headers: headers(), body: JSON.stringify({ input }),
  });
  if (!r.ok) throw new Error(`Replicate ${r.status}: ${await r.text()}`);
  return r.json() as Promise<{ id: string }>;
}

export async function getPrediction(id: string) {
  const r = await fetch(`https://api.replicate.com/v1/predictions/${id}`, { headers: headers() });
  if (!r.ok) throw new Error(`Replicate ${r.status}`);
  return r.json() as Promise<{ status: string; output?: string | string[]; error?: string }>;
}
