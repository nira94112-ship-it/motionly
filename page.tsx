"use client";
import { useCallback, useEffect, useState } from "react";
import { createClient, Session } from "@supabase/supabase-js";

const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);

type Gen = {
  id: string; mode: "text" | "image"; prompt: string; image_url: string | null;
  status: "processing" | "succeeded" | "failed"; video_url: string | null; error: string | null;
};

export default function Home() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    sb.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  if (!ready) return null;
  return session ? <Studio session={session} /> : <Auth />;
}

function Auth() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const go = async (signUp: boolean) => {
    const { error } = signUp ? await sb.auth.signUp({ email, password }) : await sb.auth.signInWithPassword({ email, password });
    setMsg(error ? error.message : signUp ? "Check your email to confirm, then sign in." : "");
  };
  return (
    <main className="min-h-screen grid place-items-center p-6">
      <div className="w-full max-w-sm space-y-4">
        <h1 className="text-4xl font-bold bg-gradient-to-r from-fuchsia-400 to-cyan-300 bg-clip-text text-transparent">Motionly</h1>
        <p className="text-zinc-400">Turn ideas and images into cinematic video.</p>
        <input className="w-full rounded-lg bg-zinc-900 p-3" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="w-full rounded-lg bg-zinc-900 p-3" type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <div className="flex gap-2">
          <button onClick={() => go(false)} className="flex-1 rounded-lg bg-fuchsia-600 p-3 font-semibold">Sign in</button>
          <button onClick={() => go(true)} className="flex-1 rounded-lg bg-zinc-800 p-3">Sign up</button>
        </div>
        {msg && <p className="text-sm text-amber-300">{msg}</p>}
      </div>
    </main>
  );
}

function Studio({ session }: { session: Session }) {
  const [mode, setMode] = useState<"text" | "image">("text");
  const [prompt, setPrompt] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [ratio, setRatio] = useState("16:9");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [gens, setGens] = useState<Gen[]>([]);
  const auth = { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" };

  const load = useCallback(async () => {
    const { data } = await sb.from("generations").select("*").order("created_at", { ascending: false }).limit(30);
    setGens((data as Gen[]) || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const pending = gens.filter((g) => g.status === "processing");
    if (!pending.length) return;
    const t = setInterval(async () => {
      await Promise.all(pending.map((g) => fetch(`/api/generations/${g.id}`, { headers: auth })));
      load();
    }, 5000);
    return () => clearInterval(t);
  });

  const submit = async () => {
    setErr(""); setBusy(true);
    try {
      let imageUrl: string | undefined;
      if (mode === "image") {
        if (!file) throw new Error("Choose an image first");
        const path = `${session.user.id}/${crypto.randomUUID()}.${file.name.split(".").pop()}`;
        const up = await sb.storage.from("uploads").upload(path, file);
        if (up.error) throw up.error;
        imageUrl = sb.storage.from("uploads").getPublicUrl(path).data.publicUrl;
      }
      const r = await fetch("/api/generate", { method: "POST", headers: auth, body: JSON.stringify({ mode, prompt, imageUrl, aspectRatio: ratio }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Failed");
      setPrompt(""); setFile(null); load();
    } catch (e: any) { setErr(e.message || String(e)); }
    setBusy(false);
  };

  return (
    <main className="mx-auto max-w-5xl p-6 space-y-8">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold bg-gradient-to-r from-fuchsia-400 to-cyan-300 bg-clip-text text-transparent">Motionly</h1>
        <button className="text-sm text-zinc-400" onClick={() => sb.auth.signOut()}>Sign out</button>
      </header>

      <section className="rounded-2xl bg-zinc-900/70 p-5 space-y-4">
        <div className="flex gap-2">
          {(["text", "image"] as const).map((m) => (
            <button key={m} onClick={() => setMode(m)} className={`rounded-full px-4 py-1.5 text-sm ${mode === m ? "bg-fuchsia-600" : "bg-zinc-800 text-zinc-400"}`}>
              {m === "text" ? "Idea → Video" : "Image → Video"}
            </button>
          ))}
        </div>
        {mode === "image" && <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] || null)} className="text-sm text-zinc-400" />}
        <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3} maxLength={1000}
          placeholder={mode === "text" ? "A neon-lit street in Tokyo at night, slow dolly shot, rain…" : "Describe the motion: camera pushes in, hair blowing in the wind…"}
          className="w-full rounded-lg bg-zinc-950 p-3" />
        <div className="flex items-center gap-3">
          {mode === "text" && (
            <select value={ratio} onChange={(e) => setRatio(e.target.value)} className="rounded-lg bg-zinc-950 p-2 text-sm">
              <option>16:9</option><option>9:16</option>
            </select>
          )}
          <button disabled={busy || prompt.trim().length < 3} onClick={submit}
            className="ml-auto rounded-lg bg-gradient-to-r from-fuchsia-600 to-cyan-500 px-6 py-2.5 font-semibold disabled:opacity-40">
            {busy ? "Starting…" : "Generate"}
          </button>
        </div>
        {err && <p className="text-sm text-red-400">{err}</p>}
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {gens.map((g) => (
          <div key={g.id} className="overflow-hidden rounded-xl bg-zinc-900">
            {g.status === "succeeded" && g.video_url ? (
              <video src={g.video_url} controls loop playsInline className="w-full aspect-video bg-black object-contain" />
            ) : (
              <div className="grid aspect-video place-items-center bg-zinc-950 text-sm text-zinc-500">
                {g.status === "processing" ? "Generating… (1–3 min)" : `Failed: ${g.error || "unknown error"}`}
              </div>
            )}
            <p className="p-3 text-sm text-zinc-300 line-clamp-2">{g.prompt}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
