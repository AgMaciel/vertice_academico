import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types.js';
import type { BrowserSessionStorage } from './browserSessionStorage.js';

export function createSupabaseClient(
  url: string,
  anonKey: string,
  storage?: BrowserSessionStorage
): SupabaseClient<Database> {
  if (!url || !anonKey) {
    throw new Error('Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY antes de iniciar a conexão.');
  }
  const parsedUrl = new URL(url);
  if (parsedUrl.protocol !== 'https:' && parsedUrl.hostname !== 'localhost') {
    throw new Error('A URL do Supabase deve usar HTTPS, exceto em localhost.');
  }
  return createClient<Database>(parsedUrl.toString(), anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      ...(storage ? { storage } : {})
    }
  });
}
