/**
 * คำนวณค่าธรรมเนียมกลาง (escrow fee) แบบขั้นบันได
 *
 * 1 – 99      → 5 บาท
 * 100 – 499   → 10 บาท
 * 500 – 999   → 15 บาท
 * 1000 – 1999 → 20 บาท
 * 2000+       → 20 บาท + ทุก 1,000 เพิ่ม 10 บาท
 */
export function calculateFee(price: number): number {
  if (price < 100)  return 5;
  if (price < 500)  return 10;
  if (price < 1000) return 15;
  if (price < 2000) return 20;
  // 2000+: 20 + 10 ต่อ 1,000 ที่เกิน 1,999
  return 20 + Math.ceil((price - 1999) / 1000) * 10;
}

/** แสดง label ของช่วงค่าบริการ */
export function feeLabel(price: number): string {
  if (price < 100)  return '฿1–99 → ค่าบริการ ฿5';
  if (price < 500)  return '฿100–499 → ค่าบริการ ฿10';
  if (price < 1000) return '฿500–999 → ค่าบริการ ฿15';
  if (price < 2000) return '฿1,000–1,999 → ค่าบริการ ฿20';
  return `ราคา > ฿2,000 → ค่าบริการ ฿${calculateFee(price)}`;
}

/** ตาราง tier สำหรับแสดงใน UI */
export const FEE_TIERS = [
  { range: '฿1 – ฿99',         fee: 5  },
  { range: '฿100 – ฿499',      fee: 10 },
  { range: '฿500 – ฿999',      fee: 15 },
  { range: '฿1,000 – ฿1,999',  fee: 20 },
  { range: '฿2,000+ (ทุก ฿1,000)', fee: '฿10 เพิ่ม' },
];
