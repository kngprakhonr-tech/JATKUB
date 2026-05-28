import { calculateFee } from './fee';

const W = {
  withdrawal: 'https://discordapp.com/api/webhooks/1504092554902241442/nj70Tqw-P_owRBrDSjpkxMXuUN-klhfJ7360fZmU8pcQsvMPfb9EOb-yu9tOpUl11sDn',
  deposit:    'https://discordapp.com/api/webhooks/1504092710070386848/tyl6KPIbsvLVq4ooUmz5ReDGyKsBZ3LUFR8GTRwPYgEjf2wM-s1Bjct2OnruhetTTFqr',
  product:    'https://discordapp.com/api/webhooks/1504741489144762398/Y5487FlyqT72lDuO0qg8MH2oTCYJnmEctZZcNJ_HBH0BfL9_dHN2TeqVTqM5WyYkb0Gf',
  sale:       'https://discordapp.com/api/webhooks/1504094118018678886/n742m7E4uzjLv6QKiPwYVguBTjnbYIUDaaiKpLW7LnhgIH2I1WMLZZT6FPLtAUsFI37C',
  listing:    'https://discordapp.com/api/webhooks/1504092898826784909/pXJLdwtTEi_sIGAOljLfdGtBI5DT30A-tPTZeStywTkF0I0mug1romSeuH-J4srF1KOj',
};

const COLORS = {
  purchase:   0x00d4ff,
  seller:     0x00ff88,
  support:    0xff6b35,
  completed:  0x57f287,
  withdrawal: 0xfee75c,
  deposit:    0x00ff88,
  refund:     0xed4245,
};

interface Embed {
  title: string;
  description?: string;
  color: number;
  fields?: { name: string; value: string; inline?: boolean }[];
  footer?: { text: string };
  timestamp?: string;
}

async function send(webhook: string, embed: Embed, extraEmbeds: object[] = []) {
  try {
    await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username:   'JATKUBX Bot',
        avatar_url: 'https://ui-avatars.com/api/?name=JK&background=00d4ff&color=0a0a0f&bold=true',
        embeds: [{ ...embed, timestamp: new Date().toISOString() }, ...extraEmbeds],
      }),
    });
  } catch {
    // ไม่ให้ notification error พัง UI
  }
}

export const discord = {
  // ขายออก — มีคนซื้อสินค้า
  newOrder(data: { orderId: string; product: string; amount: number; buyer: string; seller: string }) {
    return send(W.sale, {
      title: '🛒 คำสั่งซื้อใหม่',
      color: COLORS.purchase,
      fields: [
        { name: 'สินค้า',   value: data.product,                                          inline: true },
        { name: 'ราคา',     value: `฿${data.amount.toLocaleString()}`,                    inline: true },
        { name: 'ผู้ซื้อ',  value: data.buyer,                                            inline: true },
        { name: 'ผู้ขาย',  value: data.seller,                                            inline: true },
        { name: 'Order ID', value: `\`${data.orderId.slice(0, 8).toUpperCase()}\``,       inline: true },
      ],
      footer: { text: 'JATKUBX Marketplace' },
    });
  },

  // ขายออก — ออเดอร์เสร็จสมบูรณ์
  orderCompleted(data: { orderId: string; product: string; amount: number; seller: string }) {
    return send(W.sale, {
      title: '✅ ขายออกสำเร็จ — โอนเงินให้ผู้ขายแล้ว',
      color: COLORS.completed,
      fields: [
        { name: 'สินค้า',   value: data.product,                                                     inline: true },
        { name: 'ยอดโอน',  value: `฿${(data.amount - calculateFee(data.amount)).toLocaleString()} (หักค่าบริการ ฿${calculateFee(data.amount)})`,  inline: true },
        { name: 'ผู้ขาย',  value: data.seller,                                                       inline: true },
        { name: 'Order ID', value: `\`${data.orderId.slice(0, 8).toUpperCase()}\``,                  inline: true },
      ],
      footer: { text: 'JATKUBX Marketplace' },
    });
  },

  // ขายออก — ขอคืนเงิน
  orderRefund(data: { orderId: string; product: string; amount: number }) {
    return send(W.sale, {
      title: '↩️ คำขอคืนเงิน',
      color: COLORS.refund,
      fields: [
        { name: 'สินค้า',   value: data.product,                                    inline: true },
        { name: 'จำนวน',   value: `฿${data.amount.toLocaleString()}`,              inline: true },
        { name: 'Order ID', value: `\`${data.orderId.slice(0, 8).toUpperCase()}\``, inline: true },
      ],
      footer: { text: 'JATKUBX Marketplace' },
    });
  },

  // สินค้า — ผู้ขายใหม่สมัคร (ข้อมูลครบ)
  newSellerApplication(data: {
    name: string; email: string; userId: string;
    dateOfBirth: string; nationality: string;
    address: string; city: string; postalCode: string; country: string;
    bankType: string; bankName: string; bankAccountName: string;
    bankAccountNumber: string; bankCurrency: string; bankRoutingCode?: string;
    idDocType: string;
    idFrontUrl?: string; idBackUrl?: string; selfieUrl?: string;
    appUrl?: string;
  }) {
    const docTypeLabel: Record<string, string> = {
      national_id: 'บัตรประชาชน',
      passport: 'พาสปอร์ต',
      driving_license: 'ใบขับขี่',
    };
    const bankTypeLabel: Record<string, string> = {
      local: 'Local Bank', promptpay: 'PromptPay',
      iban: 'IBAN', swift: 'SWIFT/BIC',
    };

    const fields = [
      { name: '👤 ชื่อ-นามสกุล',     value: data.name,               inline: true },
      { name: '📧 อีเมล',             value: data.email,              inline: true },
      { name: '🆔 User ID',           value: `\`${data.userId.slice(0, 8)}\``, inline: true },
      { name: '🎂 วันเกิด',           value: data.dateOfBirth,        inline: true },
      { name: '🌏 สัญชาติ',           value: data.nationality,        inline: true },
      { name: '​',               value: '​',                inline: true },
      { name: '📍 ที่อยู่',           value: data.address,            inline: false },
      { name: '🏙️ เมือง',            value: data.city,               inline: true },
      { name: '📮 รหัสไปรษณีย์',     value: data.postalCode,         inline: true },
      { name: '🗺️ ประเทศ',           value: data.country,            inline: true },
      { name: '🏦 ประเภทบัญชี',       value: bankTypeLabel[data.bankType] || data.bankType, inline: true },
      { name: '🏦 ธนาคาร',           value: data.bankName,           inline: true },
      { name: '💱 สกุลเงิน',          value: data.bankCurrency,       inline: true },
      { name: '👤 ชื่อบัญชี',         value: data.bankAccountName,    inline: true },
      { name: '🔢 เลขบัญชี',         value: `||${data.bankAccountNumber}||`, inline: true },
      ...(data.bankRoutingCode ? [{ name: '🔑 SWIFT/BIC', value: data.bankRoutingCode, inline: true }] : []),
      { name: '📄 เอกสาร KYC',        value: docTypeLabel[data.idDocType] || data.idDocType, inline: true },
    ];

    const base = data.appUrl || 'http://localhost:5173';
    const adminUrl = `${base}/admin?userId=${data.userId}`;

    // Image embeds (หน้าหน้า / หน้าหลัง / เซลฟี่)
    const imageEmbeds = [
      data.idFrontUrl ? { color: COLORS.seller, description: '**หน้าหน้าเอกสาร**', image: { url: data.idFrontUrl } } : null,
      data.idBackUrl  ? { color: COLORS.seller, description: '**หน้าหลังเอกสาร**', image: { url: data.idBackUrl } } : null,
      data.selfieUrl  ? { color: COLORS.seller, description: '**เซลฟี่กับเอกสาร**', image: { url: data.selfieUrl } } : null,
    ].filter(Boolean);

    return send(W.product, {
      title: '📋 ผู้ขายใหม่ขอสมัคร — ตรวจสอบข้อมูล',
      description: `> *(ต้อง login ด้วย admin account ก่อน)*\n> admin: \`kngprakhonr@gmail.com\``,
      color: COLORS.seller,
      fields,
      footer: { text: 'JATKUBX Marketplace' },
    }, [
      ...imageEmbeds,
      {
        color: COLORS.seller,
        description: [
          `**[✅ อนุมัติใบสมัคร](${adminUrl})**`,
          `**[❌ ปฏิเสธใบสมัคร](${adminUrl}&action=reject)**`,
        ].join('　　'),
      },
    ]);
  },

  // สินค้า — support ticket
  newSupportTicket(data: { email: string; subject: string; category: string; orderId?: string }) {
    return send(W.product, {
      title: '🎫 Support Ticket ใหม่',
      color: COLORS.support,
      fields: [
        { name: 'หัวข้อ',  value: data.subject,  inline: false },
        { name: 'ประเภท', value: data.category, inline: true },
        { name: 'อีเมล',   value: data.email,    inline: true },
        ...(data.orderId ? [{ name: 'Order ID', value: `\`${data.orderId.slice(0, 8).toUpperCase()}\``, inline: true }] : []),
      ],
      footer: { text: 'JATKUBX Marketplace' },
    });
  },

  // สินค้าใหม่ลงประกาศ
  newListing(data: { title: string; game: string; category: string; price: number; seller: string; listingId: string }) {
    return send(W.listing, {
      title: '🎮 สินค้าใหม่ลงประกาศ',
      color: COLORS.purchase,
      fields: [
        { name: 'สินค้า',     value: data.title,                                           inline: false },
        { name: 'เกม',        value: data.game,                                            inline: true },
        { name: 'หมวดหมู่',  value: data.category,                                        inline: true },
        { name: 'ราคา',       value: `฿${data.price.toLocaleString()}`,                   inline: true },
        { name: 'ผู้ขาย',    value: data.seller,                                          inline: true },
        { name: 'Listing ID', value: `\`${data.listingId.slice(0, 8).toUpperCase()}\``,   inline: true },
      ],
      footer: { text: 'JATKUBX Marketplace' },
    });
  },

  // ถอนเงิน
  withdrawalRequest(data: { amount: number; bank: string; name: string }) {
    return send(W.withdrawal, {
      title: '💸 คำขอถอนเงิน',
      color: COLORS.withdrawal,
      fields: [
        { name: 'จำนวน',   value: `฿${data.amount.toLocaleString()}`, inline: true },
        { name: 'ธนาคาร', value: data.bank,                           inline: true },
        { name: 'ชื่อ',    value: data.name,                          inline: true },
      ],
      footer: { text: 'JATKUBX Marketplace' },
    });
  },

  // ฝากเงิน
  depositFunds(data: { amount: number; method: string; email: string }) {
    return send(W.deposit, {
      title: '💰 ฝากเงินเข้าระบบ',
      color: COLORS.deposit,
      fields: [
        { name: 'จำนวน',   value: `฿${data.amount.toLocaleString()}`, inline: true },
        { name: 'ช่องทาง', value: data.method,                        inline: true },
        { name: 'อีเมล',   value: data.email,                         inline: true },
      ],
      footer: { text: 'JATKUBX Marketplace' },
    });
  },

  // ถอนเงิน — Admin อนุมัติแล้ว
  withdrawalApproved(data: { amount: number; payout: number; bank: string; name: string }) {
    return send(W.withdrawal, {
      title: '✅ ถอนเงินสำเร็จ — โอนแล้ว',
      color: COLORS.completed,
      fields: [
        { name: 'จำนวนที่ขอ', value: `฿${data.amount.toLocaleString()}`, inline: true },
        { name: 'ยอดโอนจริง', value: `฿${data.payout.toLocaleString()}`, inline: true },
        { name: 'ธนาคาร',    value: data.bank,                           inline: true },
        { name: 'ชื่อบัญชี', value: data.name,                           inline: true },
      ],
      footer: { text: 'JATKUBX Marketplace' },
    });
  },

  // ถอนเงิน — Admin ปฏิเสธ
  withdrawalRejected(data: { amount: number; reason: string }) {
    return send(W.withdrawal, {
      title: '❌ คำขอถอนเงินถูกปฏิเสธ',
      color: COLORS.refund,
      fields: [
        { name: 'จำนวน',   value: `฿${data.amount.toLocaleString()}`, inline: true },
        { name: 'เหตุผล', value: data.reason,                         inline: false },
      ],
      footer: { text: 'JATKUBX Marketplace' },
    });
  },
};

