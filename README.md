# Motionly – text/image → video (Next.js + Supabase + Replicate)

## 1. Supabase
- Create a project, open SQL editor, run `supabase/schema.sql`.
- Authentication > Providers: keep Email on (turn off "Confirm email" for faster testing).
- Copy Project URL, anon key and service_role key (Settings > API).

## 2. Replicate
- Get an API token at replicate.com/account/api-tokens (add billing).
- Models are set by `REPLICATE_T2V_MODEL` / `REPLICATE_I2V_MODEL`. Check each model's input names on its Replicate page if you swap them.

## 3. Run locally
cp .env.example .env.local   # fill in values
npm install && npm run dev

## 4. Deploy on Vercel
- Push to GitHub, import the repo in Vercel (framework: Next.js).
- Add all variables from `.env.example` in Project Settings > Environment Variables.
- Deploy. In Supabase > Auth > URL Configuration, set Site URL to your Vercel URL.
