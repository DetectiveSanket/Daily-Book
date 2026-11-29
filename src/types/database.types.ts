/**
 * Placeholder for Supabase CLI-generated database types.
 *
 * Once your Supabase project is linked and migrations are applied, generate
 * the real types using:
 *   npx supabase gen types typescript --project-id <your-project-id> > src/types/database.types.ts
 *
 * Do not manually invent generated schema types here.
 */
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = Record<string, never>;
