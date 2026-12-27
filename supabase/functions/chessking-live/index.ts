// Supabase injects legacy server credentials; never ship these to a client.
// The handler validates bearer JWT against Auth /user for every private action.
import { createHandler } from "./engine.mjs";
Deno.serve(createHandler({
  url: Deno.env.get("SUPABASE_URL") ?? "",
  publicKey: Deno.env.get("SUPABASE_ANON_KEY") ?? "",
  serviceKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
}));
