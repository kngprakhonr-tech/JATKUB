import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://pdhjyedijaieomhkbduo.supabase.co'
const rawKey = import.meta.env.VITE_SUPABASE_ANON_KEY || ''

// A real Supabase anon key is a JWT that starts with 'eyJ' and is >100 chars
export const isSupabaseConfigured = rawKey.startsWith('eyJ') && rawKey.length > 100

const safeKey = isSupabaseConfigured ? rawKey : 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.e30.placeholder'

export const supabase = createClient(supabaseUrl, safeKey)
