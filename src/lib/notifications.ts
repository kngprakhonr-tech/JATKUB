import { supabase } from './supabaseClient';

export async function notify(userId: string, data: {
  title: string;
  body?: string;
  type?: 'success' | 'info' | 'warning' | 'error';
  link?: string;
}) {
  await supabase.from('notifications').insert([{
    user_id: userId,
    title:   data.title,
    body:    data.body   ?? null,
    type:    data.type   ?? 'info',
    link:    data.link   ?? null,
    is_read: false,
  }]);
}
