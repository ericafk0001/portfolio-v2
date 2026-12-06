import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** Null until the public Supabase env vars are set, so the site still builds. */
export const supabase =
  url && publishableKey ? createClient(url, publishableKey) : null;
