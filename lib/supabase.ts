'use client';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (!client) {
    client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_KEY!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    });
  }
  return client;
}

export type Profile = {
  id: string;
  name: string;
  city: string;
  lat: number | null;
  lon: number | null;
  tz: string | null;
};

export type Couple = {
  id: string;
  created_at: string;
  started_on: string | null;
  photo_path: string | null;
  invite_code: string;
};

/** Maps database error codes raised by our functions to Ukrainian messages. */
export function friendlyError(message: string | undefined): string {
  const m = message ?? '';
  if (m.includes('bad_nick')) return 'Нік: 3–20 символів — латинські літери, цифри, «_» або «.»';
  if (m.includes('invalid_code')) return 'Такого коду немає. Перевірте літери й цифри.';
  if (m.includes('couple_full')) return 'У цій парі вже двоє людей.';
  if (m.includes('already_in_couple')) return 'Ви вже в парі.';
  if (m.toLowerCase().includes('rate limit')) return 'Забагато спроб. Спробуйте за кілька хвилин.';
  if (m.toLowerCase().includes('expired') || m.toLowerCase().includes('invalid')) return 'Код неправильний або застарів.';
  if (m.toLowerCase().includes('fetch')) return 'Немає з’єднання з інтернетом.';
  return 'Щось пішло не так. Спробуйте ще раз.';
}
