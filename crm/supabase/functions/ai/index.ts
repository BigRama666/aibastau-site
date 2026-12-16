import { createClient } from "jsr:@supabase/supabase-js@2";
import Anthropic from "npm:@anthropic-ai/sdk";
import { handle } from "./handler.js";
Deno.serve((req: Request) => handle(req, Deno.env.toObject(), createClient, Anthropic));
