import emailjs from '@emailjs/browser';

const SVC  = import.meta.env.VITE_EMAILJS_SERVICE_ID       || '';
const PUB  = import.meta.env.VITE_EMAILJS_PUBLIC_KEY       || '';
const TMPL_CONFIRM = import.meta.env.VITE_EMAILJS_TMPL_CONFIRM || '';
const TMPL_NOTIFY  = import.meta.env.VITE_EMAILJS_TMPL_NOTIFY  || '';

// ส่ง confirm ให้ผู้ใช้ที่ submit ticket
export function sendConfirmation(data: {
  to_email:  string;
  subject:   string;
  category:  string;
  order_id?: string;
}) {
  if (!SVC || !PUB || !TMPL_CONFIRM) return Promise.resolve();
  return emailjs.send(SVC, TMPL_CONFIRM, {
    to_email:  data.to_email,
    subject:   data.subject,
    category:  data.category,
    order_id:  data.order_id || '-',
    reply_to:  'supportjatkub@gmail.com',
  }, PUB).catch(console.warn);
}

// แจ้ง admin (supportjatkub@gmail.com) เมื่อมี ticket ใหม่
export function sendAdminNotify(data: {
  from_email: string;
  subject:    string;
  category:   string;
  message:    string;
  order_id?:  string;
}) {
  if (!SVC || !PUB || !TMPL_NOTIFY) return Promise.resolve();
  return emailjs.send(SVC, TMPL_NOTIFY, {
    from_email: data.from_email,
    subject:    data.subject,
    category:   data.category,
    message:    data.message,
    order_id:   data.order_id || '-',
  }, PUB).catch(console.warn);
}


