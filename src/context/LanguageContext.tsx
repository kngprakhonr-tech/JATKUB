import { createContext, useContext, useState, ReactNode } from 'react';

type Lang = 'th' | 'en';

interface LanguageContextValue {
  lang: Lang;
  toggle: () => void;
  t: (key: string) => string;
}

const translations: Record<string, Record<Lang, string>> = {
  // ── Navbar ───────────────────────────────────────────────────────
  'nav.home':           { th: 'หน้าแรก',            en: 'Home' },
  'nav.profile':        { th: 'โปรไฟล์',           en: 'Profile' },
  'nav.marketplace':    { th: 'ตลาด',              en: 'Marketplace' },
  'nav.sell':           { th: 'ขายสินค้า',          en: 'Sell' },
  'nav.messages':       { th: 'ข้อความ',            en: 'Messages' },
  'nav.wallet':         { th: 'กระเป๋าเงิน',        en: 'Wallet' },
  'nav.support':        { th: 'ช่วยเหลือ',          en: 'Support' },
  'nav.login':          { th: 'เข้าสู่ระบบ / สมัคร', en: 'Login / Sign Up' },
  'nav.logout':         { th: 'ออกจากระบบ',         en: 'Log Out' },
  'nav.notifications':  { th: 'การแจ้งเตือน',       en: 'Notifications' },
  'nav.readAll':        { th: 'อ่านทั้งหมด',         en: 'Mark all read' },
  'nav.noNotif':        { th: 'ยังไม่มีการแจ้งเตือน', en: 'No notifications yet' },

  // ── Categories ───────────────────────────────────────────────────
  'cat.All':      { th: 'ทั้งหมด',   en: 'All' },
  'cat.Accounts': { th: 'บัญชี',     en: 'Accounts' },
  'cat.Items':    { th: 'ไอเทม',     en: 'Items' },
  'cat.Boosting': { th: 'บูสติ้ง',   en: 'Boosting' },
  'cat.Currency': { th: 'เงินในเกม', en: 'Currency' },

  // ── Home ─────────────────────────────────────────────────────────
  'home.badge':       { th: 'ตลาดที่ป้องกันด้วย Escrow', en: 'Escrow Protected Marketplace' },
  'home.h1a':         { th: 'ยกระดับ',                    en: 'Level Up Your' },
  'home.h1b':         { th: 'ประสบการณ์เกม',               en: 'Gaming Experience' },
  'home.sub':         { th: 'แพลตฟอร์มที่ปลอดภัยที่สุดสำหรับซื้อขายบัญชีเกม ไอเทม และบริการ', en: 'The most secure platform to buy and sell gaming accounts, items, and professional services.' },
  'home.search':      { th: 'ค้นหาเกม บัญชี หรือไอเทม...', en: 'Search for games, accounts, or items...' },
  'home.trending':    { th: 'สินค้ายอดนิยม',               en: 'Trending Listings' },
  'home.trendingSub': { th: 'สินค้าที่ได้รับความนิยมใน 24 ชั่วโมงที่ผ่านมา', en: 'Most popular items in the last 24 hours' },
  'home.viewAll':     { th: 'ดูทั้งหมด',                  en: 'View All' },
  'home.ctaTitle':    { th: 'พร้อมเริ่มขายแล้วหรือยัง?',  en: 'Ready to Start Selling?' },
  'home.ctaSub':      { th: 'ร่วมกับผู้ขายหลายพันราย และเริ่มสร้างรายได้จากทักษะและสินทรัพย์ในเกมของคุณวันนี้', en: 'Join thousands of sellers and start earning from your gaming skills and assets today.' },
  'home.startSell':   { th: 'เริ่มขายเลย',                en: 'Start Selling Now' },
  'home.learnMore':   { th: 'เรียนรู้เพิ่มเติม',           en: 'Learn More' },
  'home.buyNow':      { th: 'ซื้อเลย',                     en: 'Buy Now' },

  // ── Marketplace ──────────────────────────────────────────────────
  'market.title':     { th: 'ตลาดสินค้าเกม',                    en: 'Gaming Marketplace' },
  'market.sub':       { th: 'เลือกซื้อสินค้าจากผู้ขายที่ผ่านการยืนยัน', en: 'Browse items from verified sellers securely' },
  'market.search':    { th: 'ค้นหาสินค้า...',                   en: 'Search listings...' },
  'market.filter':    { th: 'ตัวกรอง',                           en: 'Filter' },
  'market.clearAll':  { th: 'ล้างทั้งหมด',                       en: 'Clear all' },
  'market.priceRange':{ th: 'ช่วงราคา (฿)',                      en: 'Price range (฿)' },
  'market.min':       { th: 'ต่ำสุด',                            en: 'Min' },
  'market.max':       { th: 'สูงสุด',                            en: 'Max' },
  'market.itemType':  { th: 'ประเภทไอเทม',                       en: 'Item type' },
  'market.buyNow':    { th: 'ซื้อเลย',                           en: 'Buy Now' },
  'market.noResult':  { th: 'ไม่พบสินค้าที่ตรงกับเงื่อนไข',       en: 'No listings found matching your criteria.' },
  'market.clearFilter':{ th: 'ล้างตัวกรอง',                      en: 'Clear all filters' },
  'market.confirmTitle':{ th: 'ยืนยันการซื้อ',                   en: 'Confirm Purchase' },
  'market.confirmDesc': { th: 'เงินจะถูกพักไว้ใน JATKUBX Escrow จนกว่าคุณจะยืนยันรับสินค้า', en: 'Funds will be held in JATKUBX Escrow until you confirm receipt.' },
  'market.cancel':    { th: 'ยกเลิก',                            en: 'Cancel' },
  'market.confirmBuy':{ th: 'ยืนยัน & แชต',                     en: 'Confirm & Chat' },
  'market.processing':{ th: 'กำลังดำเนินการ...',                  en: 'Processing...' },
  'market.noBalance': { th: 'ยอดเงินไม่เพียงพอ กรุณาเติมเงินก่อนซื้อ', en: 'Insufficient balance. Please top up first.' },
  'market.escrow':    { th: 'ซื้อผ่านระบบ Escrow',               en: 'Secure Escrow Purchase' },

  // ── Sell ─────────────────────────────────────────────────────────
  'sell.needSeller':    { th: 'ต้องสมัครเป็นผู้ขายก่อน',        en: 'Seller Account Required' },
  'sell.needSellerSub': { th: 'กรุณาเข้าสู่ระบบและลงทะเบียนเป็นผู้ขายก่อนลงสินค้า', en: 'Please log in and register as a seller before listing items.' },
  'sell.registerSeller':{ th: 'สมัครเป็นผู้ขาย',                en: 'Register as Seller' },
  'sell.login':         { th: 'เข้าสู่ระบบ',                     en: 'Log In' },
  'sell.editTitle':     { th: 'แก้ไขสินค้า',                     en: 'Edit Listing' },
  'sell.newTitle':      { th: 'ลงขายสินค้า',                     en: 'New Listing' },
  'sell.editSub':       { th: 'แก้ไขข้อมูลสินค้าของคุณ',         en: 'Update your listing details' },
  'sell.newSub':        { th: 'กรอกข้อมูลสินค้าให้ครบถ้วนเพื่อลงในตลาด', en: 'Fill in all details to list your item' },
  'sell.fee':           { th: 'ค่าธรรมเนียมแพลตฟอร์ม: 5%',      en: 'Platform fee: 5%' },
  'sell.feeNote':       { th: 'หักอัตโนมัติเมื่อสินค้าถูกซื้อ',  en: 'Deducted automatically when sold' },
  'sell.youGet':        { th: 'คุณจะได้รับ',                     en: 'You receive' },
  'sell.infoSection':   { th: 'ข้อมูลสินค้า',                    en: 'Item Details' },
  'sell.name':          { th: 'ชื่อสินค้า',                       en: 'Item name' },
  'sell.namePlaceholder':{ th: 'เช่น บัญชี Valorant Immortal 3', en: 'e.g. Valorant Immortal 3 Account' },
  'sell.game':          { th: 'ชื่อเกม',                          en: 'Game name' },
  'sell.gamePlaceholder':{ th: 'เช่น Valorant, PUBG',            en: 'e.g. Valorant, PUBG' },
  'sell.price':         { th: 'ราคา (บาท)',                       en: 'Price (THB)' },
  'sell.type':          { th: 'ประเภทสินค้า',                     en: 'Item type' },
  'sell.desc':          { th: 'รายละเอียดสินค้า',                 en: 'Description' },
  'sell.descPlaceholder':{ th: 'อธิบายสินค้าให้ละเอียด เพื่อเพิ่มโอกาสการขาย...', en: 'Describe your item in detail to increase chances of selling...' },
  'sell.images':        { th: 'รูปภาพสินค้า',                     en: 'Item images' },
  'sell.bankSection':   { th: 'บัญชีรับเงิน (สำหรับ Payout)',    en: 'Payout Bank Account' },
  'sell.bankNote':      { th: 'ข้อมูลธนาคารใช้สำหรับโอนเงินเมื่อสินค้าถูกซื้อ เพื่อป้องกันการฟอกเงิน (AML)', en: 'Bank details are used to transfer funds when your item sells (AML compliance).' },
  'sell.bank':          { th: 'ธนาคาร / ช่องทางรับเงิน',         en: 'Bank / Payment channel' },
  'sell.bankDefault':   { th: '-- เลือกธนาคาร --',               en: '-- Select bank --' },
  'sell.accountName':   { th: 'ชื่อบัญชี (ตรงกับสมุดบัญชี)',     en: 'Account name (as per bank book)' },
  'sell.accountNumber': { th: 'เลขบัญชีธนาคาร',                  en: 'Account number' },
  'sell.submitEdit':    { th: 'บันทึกการแก้ไข',                   en: 'Save Changes' },
  'sell.submitNew':     { th: 'ลงขายสินค้า',                      en: 'List Item' },
  'sell.submitting':    { th: 'กำลังลงขาย...',                    en: 'Listing...' },
  'sell.disclaimer':    { th: 'การลงขายสินค้าถือว่าคุณยอมรับ Terms of Service และ Escrow Policy', en: 'By listing, you agree to the Terms of Service and Escrow Policy.' },
  'sell.successEdit':   { th: 'อัปเดตสินค้าสำเร็จ!',             en: 'Listing updated successfully!' },
  'sell.successNew':    { th: 'ลงขายสินค้าสำเร็จ!',              en: 'Item listed successfully!' },
  'sell.notRegistered': { th: 'คุณยังไม่ได้ลงทะเบียนเป็นผู้ขาย กรุณาสมัครก่อน', en: 'You are not registered as a seller. Please apply first.' },
  'sell.errName':       { th: 'กรุณากรอกชื่อสินค้า',             en: 'Please enter item name' },
  'sell.errGame':       { th: 'กรุณากรอกชื่อเกม',                en: 'Please enter game name' },
  'sell.errPrice':      { th: 'กรุณากรอกราคา',                   en: 'Please enter price' },
  'sell.errDesc':       { th: 'กรุณากรอกรายละเอียด',             en: 'Please enter description' },

  // ── Messages ─────────────────────────────────────────────────────
  'msg.buy':            { th: 'ซื้อ',                    en: 'Buying' },
  'msg.sell':           { th: 'ขาย',                    en: 'Selling' },
  'msg.search':         { th: 'ค้นหา...',               en: 'Search...' },
  'msg.empty':          { th: 'ยังไม่มีการซื้อขาย',     en: 'No conversations yet' },
  'msg.emptySub':       { th: 'ซื้อสินค้าจาก Marketplace เพื่อเริ่มแชต', en: 'Buy from the Marketplace to start chatting' },
  'msg.order':          { th: 'ออเดอร์',                en: 'Order' },
  'msg.loginRequired':  { th: 'กรุณาเข้าสู่ระบบเพื่อดูข้อความ', en: 'Please log in to view messages' },
  'msg.typePlaceholder':{ th: 'พิมพ์ข้อความ...',        en: 'Type a message...' },
  'msg.orderDetail':    { th: 'รายละเอียดออเดอร์',      en: 'Order Details' },
  'msg.viewProduct':    { th: 'ดูรายละเอียดสินค้า',     en: 'View product details' },
  'msg.price':          { th: 'ราคา',                   en: 'Price' },
  'msg.status':         { th: 'สถานะ',                  en: 'Status' },
  'msg.escrow':         { th: 'ขั้นตอน Escrow',         en: 'Escrow Steps' },
  'msg.confirmReceive': { th: 'ยืนยันรับสินค้า',        en: 'Confirm Receipt' },
  'msg.confirmSent':    { th: 'ยืนยันส่งสินค้าแล้ว',   en: 'Confirm Sent' },
  'msg.refund':         { th: 'ขอคืนเงิน (Refund)',     en: 'Request Refund' },
  'msg.report':         { th: 'รายงานปัญหา',            en: 'Report Issue' },
  'msg.completed':      { th: 'การซื้อขายสำเร็จแล้ว',  en: 'Transaction completed' },
  'msg.selectChat':     { th: 'เลือกการสนทนาจากรายการทางซ้าย', en: 'Select a conversation from the list' },
  // order statuses
  'status.paid':        { th: 'ชำระแล้ว',    en: 'Paid' },
  'status.delivering':  { th: 'กำลังส่ง',    en: 'Delivering' },
  'status.completed':   { th: 'สำเร็จ',       en: 'Completed' },
  'status.cancelled':   { th: 'ยกเลิก',       en: 'Cancelled' },
  'status.refunded':    { th: 'คืนเงินแล้ว', en: 'Refunded' },
  'status.dispute':     { th: 'พิพาท',        en: 'Dispute' },
  // escrow steps
  'escrow.step1':       { th: 'ชำระเงินแล้ว',         en: 'Payment received' },
  'escrow.step2':       { th: 'ผู้ขายส่งสินค้า',      en: 'Seller delivers' },
  'escrow.step3':       { th: 'ผู้ซื้อยืนยันรับ',      en: 'Buyer confirms' },
  'escrow.step4':       { th: 'โอนเงินให้ผู้ขาย',     en: 'Funds released' },

  // ── Profile ──────────────────────────────────────────────────────
  'profile.title':      { th: 'โปรไฟล์ของฉัน',          en: 'My Profile' },
  'profile.displayName':{ th: 'ชื่อที่แสดง',              en: 'Display Name' },
  'profile.displayPlaceholder':{ th: 'ชื่อที่แสดงในโปรไฟล์', en: 'Your display name' },
  'profile.username':   { th: 'ชื่อผู้ใช้',               en: 'Username' },
  'profile.save':       { th: 'บันทึกโปรไฟล์',            en: 'Save Profile' },
  'profile.saving':     { th: 'กำลังบันทึก...',           en: 'Saving...' },
  'profile.kyc':        { th: 'การยืนยันตัวตน (KYC)',     en: 'Identity Verification (KYC)' },
  'profile.verified':   { th: 'ยืนยันตัวตนแล้ว สามารถขายสินค้าได้เต็มรูปแบบ', en: 'Verified. You can sell on the platform.' },
  'profile.pending':    { th: 'ข้อมูลของคุณกำลังถูกตรวจสอบ ใช้เวลา 1–3 วันทำการ', en: 'Your information is under review. Takes 1–3 business days.' },
  'profile.unverified': { th: 'ยืนยันตัวตนเพื่อปลดล็อกฟีเจอร์การขายและเพิ่มความน่าเชื่อถือ', en: 'Verify your identity to unlock selling features and increase trust.' },
  'profile.viewStatus': { th: 'ดูสถานะ',                  en: 'View status' },
  'profile.startKyc':   { th: 'เริ่มยืนยัน',              en: 'Start verification' },
  'profile.success':    { th: 'อัปเดตโปรไฟล์สำเร็จ!',     en: 'Profile updated successfully!' },
  'profile.badgeVerified': { th: 'ยืนยันแล้ว',            en: 'Verified' },
  'profile.badgePending':  { th: 'รอตรวจสอบ',             en: 'Pending' },
  'profile.badgeRejected': { th: 'ถูกปฏิเสธ',             en: 'Rejected' },
  // SellerProfile page
  'profile.editProfile':   { th: 'แก้ไขโปรไฟล์',          en: 'Edit Profile' },
  'profile.sendMessage':   { th: 'ส่งข้อความ',             en: 'Send Message' },
  'profile.totalProducts': { th: 'สินค้าทั้งหมด',          en: 'Total Products' },
  'profile.completedSales':{ th: 'ขายสำเร็จ',              en: 'Completed Sales' },
  'profile.avgRating':     { th: 'คะแนนเฉลี่ย',            en: 'Avg Rating' },
  'profile.memberSince':   { th: 'สมาชิกตั้งแต่',          en: 'Member since' },
  'profile.tabProducts':   { th: 'สินค้า',                 en: 'Products' },
  'profile.tabReviews':    { th: 'รีวิว',                  en: 'Reviews' },
  'profile.noProducts':    { th: 'ยังไม่มีสินค้า',          en: 'No products yet' },
  'profile.noReviews':     { th: 'ยังไม่มีรีวิว',           en: 'No reviews yet' },
  'profile.notFound':      { th: 'ไม่พบผู้ใช้นี้',          en: 'User not found' },
  'profile.backToMarket':  { th: '← กลับไป Marketplace',   en: '← Back to Marketplace' },
  'profile.verifiedSeller':{ th: 'ผู้ขายที่ยืนยันแล้ว',    en: 'Verified Seller' },
  'profile.buyNow':        { th: 'ซื้อเลย',                en: 'Buy Now' },
  'profile.boughtItem':    { th: 'ซื้อสินค้า:',            en: 'Purchased:' },
  'profile.tradeSuccess':  { th: '✅ ซื้อขายสำเร็จ — ผู้ขายส่งสินค้าครบถ้วน', en: '✅ Trade completed — seller delivered all items.' },
  'profile.unknownUser':   { th: 'ผู้ใช้ไม่ระบุ',           en: 'Unknown user' },
  'profile.confirmBuy':    { th: 'ยืนยันซื้อ',              en: 'Confirm Purchase' },
  'profile.buying':        { th: 'กำลังซื้อ...',            en: 'Buying...' },
  'profile.escrowNote':    { th: 'เงินจะถูกถือใน JATKUBX Escrow จนกว่าคุณจะยืนยันรับสินค้า', en: 'Funds will be held in JATKUBX Escrow until you confirm receipt.' },

  // ── Support ──────────────────────────────────────────────────────
  'support.badge':      { th: 'ศูนย์ช่วยเหลือ',           en: 'Help Center' },
  'support.title':      { th: 'Support Center',             en: 'Support Center' },
  'support.sub':        { th: 'ทีมงาน JATKUBX พร้อมช่วยเหลือคุณ 24/7 ตอบกลับภายใน 1–24 ชั่วโมง', en: 'JATKUBX support team is available 24/7. Response time: 1–24 hours.' },
  'support.formTitle':  { th: 'ส่งคำร้อง',                  en: 'Submit a Request' },
  'support.catPayment': { th: 'การชำระเงิน / กระเป๋าเงิน', en: 'Payment / Wallet' },
  'support.catOrder':   { th: 'ปัญหาการซื้อขาย / ออเดอร์', en: 'Trade / Order Issue' },
  'support.catAccount': { th: 'บัญชีผู้ใช้ / การยืนยันตัวตน', en: 'Account / KYC' },
  'support.catDispute': { th: 'ข้อพิพาท / แจ้งผู้ขาย',    en: 'Dispute / Report Seller' },
  'support.catOther':   { th: 'อื่นๆ',                      en: 'Other' },
  'support.email':      { th: 'อีเมลของคุณ',                en: 'Your email' },
  'support.orderId':    { th: 'Order ID (ถ้ามี)',            en: 'Order ID (if applicable)' },
  'support.subject':    { th: 'หัวเรื่อง',                  en: 'Subject' },
  'support.subjectPlaceholder':{ th: 'สรุปปัญหาสั้นๆ',     en: 'Brief summary of your issue' },
  'support.detail':     { th: 'รายละเอียด',                 en: 'Details' },
  'support.detailPlaceholder':{ th: 'อธิบายปัญหาของคุณให้ละเอียดที่สุด...', en: 'Please describe your issue in detail...' },
  'support.submit':     { th: 'ส่งคำร้องถึงทีมงาน',         en: 'Submit Request' },
  'support.submitting': { th: 'กำลังส่ง...',                en: 'Sending...' },
  'support.successTitle':{ th: 'ส่งคำร้องสำเร็จ!',          en: 'Request Submitted!' },
  'support.successMsg': { th: 'ทีมงานได้รับคำร้องของคุณแล้ว จะตอบกลับภายใน 24 ชั่วโมง', en: 'Your request has been received. We will reply within 24 hours.' },
  'support.newRequest': { th: 'ส่งคำร้องใหม่',              en: 'New Request' },
  'support.catLabel':   { th: 'หัวข้อปัญหา',                 en: 'Issue category' },
  'support.faq':        { th: 'คำถามที่พบบ่อย',             en: 'FAQ' },
  'support.rt.live':    { th: 'Live Chat ~5 นาที',           en: 'Live Chat ~5 min' },
  'support.rt.email':   { th: 'อีเมล ~6 ชั่วโมง',           en: 'Email ~6 hours' },
  'support.rt.dispute': { th: 'ข้อพิพาท ~24 ชั่วโมง',       en: 'Dispute ~24 hours' },
  'support.rt.label':   { th: 'เวลาตอบกลับเฉลี่ย',          en: 'Average response time' },
  'support.rtLabel.email':   { th: 'อีเมล',                 en: 'Email' },
  'support.rtLabel.dispute': { th: 'ข้อพิพาท',              en: 'Dispute' },

  // ── Login ────────────────────────────────────────────────────────
  'login.welcomeBack':  { th: 'ยินดีต้อนรับกลับ',           en: 'Welcome Back' },
  'login.welcomeSub':   { th: 'เข้าสู่ระบบเพื่อเข้าถึงตลาด', en: 'Sign in to access the marketplace' },
  'login.createAcc':    { th: 'สร้างบัญชีใหม่',              en: 'Create Account' },
  'login.createSub':    { th: 'สร้างบัญชีเพื่อเริ่มซื้อขายสินค้า', en: 'Create your account to start trading' },
  'login.email':        { th: 'อีเมล',                       en: 'Email' },
  'login.password':     { th: 'รหัสผ่าน',                    en: 'Password' },
  'login.signIn':       { th: 'เข้าสู่ระบบ',                 en: 'Sign In' },
  'login.signUp':       { th: 'สมัครสมาชิก',                 en: 'Sign Up' },
  'login.processing':   { th: 'กำลังดำเนินการ...',           en: 'Processing...' },
  'login.noAccount':    { th: 'ยังไม่มีบัญชี? ',             en: "Don't have an account? " },
  'login.hasAccount':   { th: 'มีบัญชีแล้ว? ',               en: 'Already have an account? ' },
  'login.resendEmail':  { th: 'ส่งอีเมลยืนยันใหม่',          en: 'Resend confirmation email' },

  // ── Wallet ───────────────────────────────────────────────────────
  'wallet.deposit':     { th: 'ฝากเงิน',                    en: 'Deposit' },
  'wallet.withdraw':    { th: 'ถอนเงิน',                    en: 'Withdraw' },
  'wallet.history':     { th: 'ประวัติธุรกรรม',              en: 'Transactions' },
  'wallet.depositTitle':{ th: 'ฝากเงินเข้าระบบ',             en: 'Deposit Funds' },
  'wallet.withdrawTitle':{ th: 'ถอนเงินออก',                 en: 'Withdraw Funds' },
  'wallet.depositSub':  { th: 'เลือกช่องทางและจำนวนเงินที่ต้องการเติม', en: 'Select payment method and amount to top up.' },
  'wallet.withdrawSub': { th: 'โอนเงินรายได้ไปยังบัญชีธนาคารของคุณ', en: 'Transfer earnings to your bank account securely.' },
  'wallet.historySub':  { th: 'รายการเคลื่อนไหวทางการเงินทั้งหมด', en: 'All your financial activity.' },
  'wallet.selectMethod':{ th: '01. เลือกช่องทาง',            en: '01. Select Method' },
  'wallet.enterAmount': { th: '02. ระบุจำนวนเงิน',           en: '02. Enter Amount' },
  'wallet.completeDeposit':{ th: 'ฝากเงิน',                 en: 'Complete Deposit' },
  'wallet.balance':     { th: 'ยอดคงเหลือ',                  en: 'Current Balance' },
  'wallet.topUp':       { th: '+ เติม',                       en: '+ Top Up' },
  'wallet.security':    { th: 'ธุรกรรมปลอดภัย',              en: 'Secure Transaction' },
  'wallet.securitySub': { th: 'เงินของคุณได้รับการคุ้มครองโดย Escrow ของ JATKUBX', en: 'Your funds are protected by JATKUBX Escrow.' },
  'wallet.salesHistory':{ th: 'ยอดการขาย',                   en: 'Sales History' },
  'wallet.security2':   { th: 'ความปลอดภัย',                  en: 'Security' },
  'wallet.settings':    { th: 'ตั้งค่า',                      en: 'Settings' },
  'wallet.depositFunds':{ th: 'เติมเงิน',                     en: 'Deposit Funds' },
  'wallet.customAmount':{ th: 'ระบุจำนวนอื่น...',             en: 'Enter custom amount...' },
  // deposit method instructions
  'wallet.instrQR':     { th: 'ระบบจะสร้าง QR Code ให้คุณสแกนเพื่อชำระเงิน', en: 'A QR code will be generated for you to scan and pay.' },
  'wallet.instrCard':   { th: 'กรุณากรอกข้อมูลบัตรเครดิต/เดบิตของคุณ',       en: 'Please enter your credit/debit card details.' },
  'wallet.instrTrue':   { th: 'กรุณากรอกเบอร์โทรศัพท์ TrueMoney Wallet',      en: 'Enter your TrueMoney Wallet phone number.' },
  'wallet.instrCrypto': { th: 'ระบบจะแสดงที่อยู่กระเป๋าเงินสำหรับโอนเหรียญ', en: 'A wallet address will be shown for you to send crypto.' },
  'wallet.cardPlaceholder':  { th: 'กรอกเลขบัตร 16 หลัก',    en: 'Enter 16-digit card number' },
  'wallet.phonePlaceholder': { th: 'กรอกเบอร์โทรศัพท์',      en: 'Enter phone number' },
  'wallet.cryptoPlaceholder':{ th: 'กรอกที่อยู่กระเป๋าเงิน', en: 'Enter wallet address' },

  // ── SalesHistory ─────────────────────────────────────────────────
  'sales.title':        { th: 'ยอดการขาย',                   en: 'Sales History' },
  'sales.sub':          { th: 'ติดตามรายได้และสถิติการขายทั้งหมด', en: 'Track your earnings and all sales statistics' },
  'sales.newListing':   { th: 'ลงสินค้าใหม่',                en: 'New Listing' },
  'sales.export':       { th: 'Export CSV',                   en: 'Export CSV' },
  'sales.revenue':      { th: 'รายได้รวม (หักค่าธรรมเนียม)', en: 'Net Revenue (after fee)' },
  'sales.orders':       { th: 'ออเดอร์ทั้งหมด',              en: 'Total Orders' },
  'sales.rate':         { th: 'อัตราสำเร็จ',                  en: 'Completion Rate' },
  'sales.pending':      { th: 'รอดำเนินการ',                  en: 'Pending' },
  'sales.chart':        { th: 'รายได้ 7 วันล่าสุด',           en: 'Revenue (last 7 days)' },
  'sales.search':       { th: 'ค้นหาสินค้าหรือผู้ซื้อ...',   en: 'Search item or buyer...' },
  'sales.allStatus':    { th: 'ทุกสถานะ',                     en: 'All statuses' },
  'sales.colProduct':   { th: 'สินค้า',                       en: 'Product' },
  'sales.colBuyer':     { th: 'ผู้ซื้อ',                      en: 'Buyer' },
  'sales.colDate':      { th: 'วันที่',                       en: 'Date' },
  'sales.colAmount':    { th: 'ยอด',                          en: 'Amount' },
  'sales.colNet':       { th: 'รับจริง',                      en: 'Net' },
  'sales.colStatus':    { th: 'สถานะ',                        en: 'Status' },
  'sales.empty':        { th: 'ยังไม่มีประวัติการขาย',        en: 'No sales history yet' },
  'sales.total':        { th: 'รวม',                          en: 'Total' },
  'sales.showing':      { th: 'แสดง',                         en: 'Showing' },
  'sales.of':           { th: 'จาก',                          en: 'of' },
  'sales.items':        { th: 'รายการ',                       en: 'items' },
  // sidebar shared
  'sidebar.dashboard':  { th: 'แดชบอร์ด',          en: 'Dashboard' },
  'sidebar.inventory':  { th: 'คลังสินค้า',         en: 'Inventory' },
  'sidebar.history':    { th: 'ประวัติการขาย',       en: 'History' },
  'sidebar.payouts':    { th: 'รายรับ',              en: 'Payouts' },
  'sidebar.exitHub':    { th: 'ออกจาก Seller Hub',  en: 'Exit Seller Hub' },
  'sidebar.settings':   { th: 'ตั้งค่า',             en: 'Settings' },
  'sidebar.support':    { th: 'ช่วยเหลือ',           en: 'Support' },

  'inv.title':          { th: 'คลังสินค้าของฉัน',                      en: 'My Inventory' },
  'inv.sub':            { th: 'จัดการสินค้าที่ลงขายและที่ขายแล้วทั้งหมด', en: 'Manage all your listed and sold items' },
  'inv.listNew':        { th: '+ ลงสินค้าใหม่',                        en: '+ List New Item' },
  'inv.listAsset':      { th: '+ ลงสินค้าใหม่',                        en: '+ List New Asset' },
  'inv.allItems':       { th: 'ทั้งหมด',                               en: 'All Items' },
  'inv.filterActive':   { th: 'กำลังขาย',                              en: 'Active' },
  'inv.filterSold':     { th: 'ขายแล้ว',                               en: 'Sold' },
  'inv.search':         { th: 'ค้นหาสินค้า...',                        en: 'Search inventory...' },
  'inv.statusActive':   { th: 'กำลังขาย',                              en: 'Active' },
  'inv.statusSold':     { th: 'ขายแล้ว',                               en: 'Sold' },
  'inv.statusEscrow':   { th: 'รอ Escrow',                             en: 'In Escrow' },
  'inv.price':          { th: 'ราคา',                                   en: 'Price' },
  'inv.category':       { th: 'หมวดหมู่',                              en: 'Category' },
  'inv.editRelist':     { th: 'แก้ไข / ลงใหม่',                        en: 'Edit / Relist' },
  'inv.viewOrder':      { th: 'ดูรายละเอียดออเดอร์',                   en: 'View Order Details' },
  'inv.editTitle':      { th: 'แก้ไขสินค้า',                           en: 'Edit item' },

  // ── Time ─────────────────────────────────────────────────────────
  'time.justNow':  { th: 'เมื่อกี้',         en: 'Just now' },
  'time.minAgo':   { th: 'นาทีที่แล้ว',      en: 'min ago' },
  'time.hrAgo':    { th: 'ชั่วโมงที่แล้ว',   en: 'hr ago' },

  // ── Transaction types ─────────────────────────────────────────────
  'tx.deposit':    { th: 'ฝากเงิน',          en: 'Deposit' },
  'tx.withdraw':   { th: 'ถอนเงิน',          en: 'Withdraw' },
  'tx.purchase':   { th: 'ซื้อสินค้า',       en: 'Purchase' },
  'tx.payout':     { th: 'รับเงิน',          en: 'Payout' },
  'tx.all':        { th: 'ทั้งหมด',          en: 'All' },

  // ── Transaction status ────────────────────────────────────────────
  'txStatus.completed': { th: 'สำเร็จ',       en: 'Completed' },
  'txStatus.pending':   { th: 'รอดำเนินการ',  en: 'Pending' },
  'txStatus.rejected':  { th: 'ปฏิเสธ',       en: 'Rejected' },
  'txStatus.failed':    { th: 'ล้มเหลว',      en: 'Failed' },

  // ── Wallet messages ───────────────────────────────────────────────
  'wallet.errAmount':    { th: 'กรุณากรอกจำนวนเงินที่ถูกต้อง',  en: 'Please enter a valid amount' },
  'wallet.errAml':       { th: 'กรุณากรอกข้อมูลให้ครบถ้วน',     en: 'Please fill in all required fields' },
  'wallet.errBalance':   { th: 'ยอดเงินไม่เพียงพอ',             en: 'Insufficient balance' },
  'wallet.errGeneral':   { th: 'เกิดข้อผิดพลาด',                en: 'An error occurred' },
  'wallet.depositOk':    { th: 'ฝากเงินสำเร็จ! ยอดใหม่คือ',     en: 'Deposit successful! New balance' },
  'wallet.withdrawOk':   { th: 'ถอนเงินสำเร็จ! คุณจะได้รับ',    en: 'Withdrawal successful! You will receive' },
  'wallet.afterFee':     { th: '(หักค่าธรรมเนียมแล้ว)',          en: '(after fees)' },
  'wallet.noItems':      { th: 'ยังไม่มีรายการ',                 en: 'No transactions yet' },
  'wallet.txCount':      { th: 'รายการ',                         en: 'items' },

  // ── Seller Dashboard ─────────────────────────────────────────────
  'dash.title':         { th: 'Seller Hub',                     en: 'Seller Hub' },
  'dash.totalEarnings': { th: 'รายได้รวม (สุทธิ)',              en: 'Total Earnings (net)' },
  'dash.pendingEscrow': { th: 'รอรับเงิน (Escrow)',             en: 'Pending Payout' },
  'dash.ordersCount':   { th: 'ออเดอร์สำเร็จ',                  en: 'Completed Orders' },
  'dash.withdraw':      { th: 'ถอนเงิน',                        en: 'Withdraw Funds' },
  'dash.txHistory':     { th: 'ประวัติการขาย',                   en: 'Sales History' },
  'dash.inEscrow':      { th: 'ยอดที่รอปลดล็อกจาก Escrow',      en: 'Amount locked in Escrow' },
  'dash.chart':         { th: 'รายได้ 14 วันล่าสุด',            en: 'Revenue — last 14 days' },
  'dash.noRevenue':     { th: 'ยังไม่มีข้อมูลรายได้',            en: 'No revenue data yet' },
  'dash.quickActions':  { th: 'ทำรายการด่วน',                   en: 'Quick Actions' },
  'dash.newListing':    { th: 'ลงขายสินค้าใหม่',                 en: 'List New Asset' },
  'dash.manageInv':     { th: 'จัดการคลังสินค้า',                en: 'Manage Inventory' },
  'dash.contactSupport':{ th: 'ติดต่อฝ่ายช่วยเหลือ',             en: 'Contact Support' },
  'dash.escrowNote':    { th: 'ทุกการซื้อขายมีระบบ Escrow คุ้มครอง เงินจะถูกโอนให้คุณหลังผู้ซื้อยืนยันรับสินค้า', en: 'All trades are Escrow-protected. Funds release after the buyer confirms receipt.' },
  'dash.activeListings':{ th: 'สินค้าที่กำลังขายอยู่',           en: 'Active Listings' },
  'dash.viewAll':       { th: 'ดูทั้งหมด',                      en: 'View All' },
  'dash.noListings':    { th: 'ยังไม่มีสินค้าที่กำลังขาย',       en: 'No active listings yet' },
  'dash.firstListing':  { th: 'ลงขายสินค้าแรกของคุณ',            en: 'List your first item' },
  'dash.activeEscrows': { th: 'Escrow ที่รอดำเนินการ',           en: 'Active Escrows' },
  'dash.noEscrow':      { th: 'ไม่มี Escrow ที่รอดำเนินการ',     en: 'No pending escrows' },
  'dash.viewMessages':  { th: 'ดูใน Messages',                   en: 'View in Messages' },
  'dash.searchOrders':  { th: 'ค้นหาออเดอร์...',                 en: 'Search orders...' },
  'dash.buyer':         { th: 'ผู้ซื้อ',                         en: 'Buyer' },
  'dash.step':          { th: 'ขั้นตอน',                         en: 'Step' },
  'dash.of':            { th: 'จาก',                             en: 'of' },
  'dash.exitHub':       { th: 'ออกจาก Seller Hub',               en: 'Exit Seller Hub' },
  'dash.listAsset':     { th: 'ลงขายสินค้า',                     en: 'List New Asset' },
  'dash.assetName':     { th: 'ชื่อสินค้า',                      en: 'Asset Name' },
  'dash.game':          { th: 'เกม',                             en: 'Game' },
  'dash.price':         { th: 'ราคา',                            en: 'Price' },
  'dash.status':        { th: 'สถานะ',                           en: 'Status' },
  'dash.active':        { th: 'กำลังขาย',                        en: 'Active' },
  'dash.revenue':       { th: 'รายได้',                          en: 'Revenue' },

  // ── Withdrawal Form ──────────────────────────────────────────────
  'withdraw.amountLabel':   { th: 'จำนวนเงินที่ถอน',                    en: 'Withdrawal amount' },
  'withdraw.placeholder':   { th: 'กรอกจำนวนเงิน',                      en: 'Enter amount' },
  'withdraw.fee':           { th: 'ค่าธรรมเนียม (1.5% + ฿10)',          en: 'Fee (1.5% + ฿10)' },
  'withdraw.youGet':        { th: 'คุณจะได้รับ',                         en: 'You receive' },
  'withdraw.amlTitle':      { th: 'ข้อมูลบัญชีปลายทาง (AML)',            en: 'Recipient Bank Details (AML)' },
  'withdraw.amlNote':       { th: 'กรอกข้อมูลตามจริงเพื่อป้องกันการฟอกเงิน (AML) — ข้อมูลจะถูกบันทึกและตรวจสอบ', en: 'Provide accurate information for AML compliance — data will be recorded and verified.' },
  'withdraw.fullName':      { th: 'ชื่อ-นามสกุลผู้รับเงิน',              en: 'Account holder name' },
  'withdraw.namePlaceholder':{ th: 'ตรงกับสมุดบัญชีธนาคาร',              en: 'As shown in bank book' },
  'withdraw.bank':          { th: 'ธนาคาร / ช่องทาง',                   en: 'Bank / Channel' },
  'withdraw.bankDefault':   { th: '-- เลือกธนาคาร --',                  en: '-- Select bank --' },
  'withdraw.accountBank':   { th: 'เลขบัญชีธนาคาร',                     en: 'Account number' },
  'withdraw.accountPP':     { th: 'เบอร์ / เลขบัตรประชาชน',              en: 'Phone / National ID' },
  'withdraw.accountWallet': { th: 'เบอร์โทรศัพท์',                       en: 'Phone number' },
  'withdraw.address':       { th: 'ที่อยู่ปัจจุบัน',                     en: 'Current address' },
  'withdraw.addrPlaceholder':{ th: 'บ้านเลขที่ ซอย ถนน',                en: 'House no., lane, street' },
  'withdraw.addr2Placeholder':{ th: 'แขวง/ตำบล เขต/อำเภอ (ถ้ามี)',      en: 'Sub-district, district (optional)' },
  'withdraw.city':          { th: 'จังหวัด',                             en: 'Province / City' },
  'withdraw.cityPlaceholder':{ th: 'กรุงเทพฯ',                           en: 'Bangkok' },
  'withdraw.postalCode':    { th: 'รหัสไปรษณีย์',                        en: 'Postal code' },
  'withdraw.submit':        { th: 'ยืนยันถอนเงิน',                       en: 'Confirm Withdrawal' },
  'withdraw.submitting':    { th: 'กำลังดำเนินการ...',                   en: 'Processing...' },
  'withdraw.successTitle':  { th: 'ส่งคำขอถอนเงินแล้ว!',                en: 'Withdrawal Requested!' },
  'withdraw.successMsg':    { th: 'คุณจะได้รับเงินภายใน 1–3 วันทำการ',  en: 'You will receive your funds within 1–3 business days.' },
  'withdraw.successBtn':    { th: 'ถอนเงินใหม่',                         en: 'New Withdrawal' },
  'withdraw.errAmount':     { th: 'กรุณากรอกจำนวนเงิน',                  en: 'Please enter an amount' },
  'withdraw.errBalance':    { th: 'ยอดเงินไม่เพียงพอ',                   en: 'Insufficient balance' },
  'withdraw.errName':       { th: 'กรุณากรอกชื่อ-นามสกุล',               en: 'Please enter your full name' },
  'withdraw.errBank':       { th: 'กรุณาเลือกธนาคาร',                    en: 'Please select a bank' },
  'withdraw.errAccount':    { th: 'กรุณากรอกเลขบัญชี',                   en: 'Please enter account number' },
  'withdraw.errAddress':    { th: 'กรุณากรอกที่อยู่',                     en: 'Please enter your address' },
  'withdraw.errCity':       { th: 'กรุณากรอกจังหวัด',                    en: 'Please enter your city' },
  'withdraw.errPostal':     { th: 'กรุณากรอกรหัสไปรษณีย์',               en: 'Please enter postal code' },

  // ── Error Boundary ───────────────────────────────────────────────
  'error.title':  { th: 'เกิดข้อผิดพลาดบางอย่าง',                      en: 'Something went wrong' },
  'error.desc':   { th: 'ขออภัย ระบบกำลังพบปัญหา กรุณาลองใหม่อีกครั้ง', en: 'Sorry, the system encountered an issue. Please try again.' },
  'error.reload': { th: 'รีโหลดหน้าเว็บ',                               en: 'Reload page' },

  // ── Trade / System messages ───────────────────────────────────────
  'trade.confirmReceive': { th: 'ยืนยันรับสินค้า',  en: 'Confirm Receipt' },
  'trade.confirmSent':    { th: 'ส่งสินค้าแล้ว',    en: 'Mark as Delivered' },
  'trade.requestRefund':  { th: 'ขอคืนเงิน',        en: 'Request Refund' },
  'trade.reportIssue':    { th: 'รายงานปัญหา',      en: 'Report Issue' },
  'sys.confirm':    { th: '✅ ผู้ซื้อยืนยันรับสินค้าแล้ว — เงินจะโอนให้ผู้ขายภายใน 24 ชั่วโมง', en: '✅ Buyer confirmed receipt — funds will be released to seller within 24 hours.' },
  'sys.delivered':  { th: '📦 ผู้ขายแจ้งส่งสินค้าแล้ว — กรุณายืนยันการรับสินค้า',              en: '📦 Seller confirmed delivery — please confirm receipt.' },
  'sys.refund':     { th: '⚠️ ผู้ซื้อขอคืนเงิน — ทีมงานจะตรวจสอบภายใน 24 ชั่วโมง',           en: '⚠️ Buyer requested a refund — our team will review within 24 hours.' },
  'sys.report':     { th: '🚨 มีการรายงานปัญหา — ทีมงาน JATKUBX จะดำเนินการตรวจสอบ',           en: '🚨 Issue reported — JATKUBX team will investigate.' },
  'sys.escrowStart':{ th: 'Escrow เริ่มต้นแล้ว — เริ่มการสนทนาได้เลย',                        en: 'Escrow started — you can begin the conversation.' },
  'sys.orderStart': { th: 'การซื้อขายเริ่มต้นแล้ว',                                            en: 'Trade started' },

  // ── Seller Verification ───────────────────────────────────────────
  'verify.loginFirst':   { th: 'กรุณาเข้าสู่ระบบก่อนส่งใบสมัคร',          en: 'Please log in before submitting.' },
  'verify.pendingTitle': { th: 'ส่งใบสมัครผู้ขายแล้ว',                     en: 'Seller application submitted' },
  'verify.pendingBody':  { th: 'กำลังรอ Admin ตรวจสอบ 1-3 วันทำการ',       en: 'Pending Admin review — 1-3 business days.' },
  'verify.errGeneral':   { th: 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง',      en: 'An error occurred. Please try again.' },

  // ── Sell extra ────────────────────────────────────────────────────
  'sell.submittingEdit': { th: 'กำลังบันทึก...', en: 'Saving...' },

  // ── Order notifications ───────────────────────────────────────────
  'order.placed':   { th: 'สั่งซื้อสำเร็จ!',              en: 'Order placed!' },
  'order.waiting':  { th: 'กำลังรอผู้ขายส่งสินค้า',        en: 'Waiting for seller to deliver' },
  'order.sellerPaid':   { th: 'ได้รับเงินแล้ว!',           en: 'Payment received!' },
  'order.sellerPaidBody':{ th: 'ผู้ซื้อยืนยันรับสินค้าแล้ว', en: 'Buyer confirmed receipt' },
  'order.confirmed':    { th: 'ยืนยันรับสินค้าสำเร็จ',     en: 'Receipt confirmed' },
  'order.confirmedBody':{ th: 'เงินจะโอนให้ผู้ขายแล้ว',    en: 'Funds will be released to seller' },
  'order.refundSent':   { th: 'ส่งคำขอคืนเงินแล้ว',        en: 'Refund requested' },
  'order.refundBody':   { th: 'ทีมงานกำลังตรวจสอบ จะตอบกลับภายใน 24 ชั่วโมง', en: 'Our team is reviewing. We will reply within 24 hours.' },
  'order.delivered':    { th: 'ผู้ขายส่งสินค้าแล้ว!',      en: 'Seller has delivered!' },
  'order.deliveredBody':{ th: 'กรุณายืนยันรับสินค้าเพื่อโอนเงินให้ผู้ขาย', en: 'Please confirm receipt to release funds to seller.' },

  // ── Common ───────────────────────────────────────────────────────
  'common.search':      { th: 'ค้นหา',       en: 'Search' },
  'common.cancel':      { th: 'ยกเลิก',      en: 'Cancel' },
  'common.confirm':     { th: 'ยืนยัน',      en: 'Confirm' },
  'common.chat':        { th: 'แชต',          en: 'Chat' },
  'common.loading':     { th: 'กำลังโหลด...', en: 'Loading...' },
  'common.error':       { th: 'เกิดข้อผิดพลาด', en: 'An error occurred' },
  'common.retry':       { th: 'ลองใหม่',      en: 'Try again' },
  'common.save':        { th: 'บันทึก',       en: 'Save' },
  'common.edit':        { th: 'แก้ไข',        en: 'Edit' },
  'common.delete':      { th: 'ลบ',           en: 'Delete' },
  'common.back':        { th: 'กลับ',         en: 'Back' },
  'common.close':       { th: 'ปิด',          en: 'Close' },
  'common.items':       { th: 'รายการ',       en: 'items' },
  'common.baht':        { th: 'บาท',          en: 'THB' },

  // Footer
  'footer.desc':        { th: 'แพลตฟอร์มที่ปลอดภัยและน่าเชื่อถือที่สุดสำหรับซื้อขายไอเทมเกม', en: "The world's leading marketplace for gamers. Secure, fast, and reliable trading." },
  'footer.marketplace': { th: 'ตลาดซื้อขาย',            en: 'Marketplace' },
  'footer.allGames':    { th: 'ทุกเกม',                  en: 'All Games' },
  'footer.accounts':    { th: 'บัญชีเกม',                en: 'Accounts' },
  'footer.items':       { th: 'ไอเทม',                   en: 'Items' },
  'footer.boosting':    { th: 'บูสต์เกม',                en: 'Boosting' },
  'footer.company':     { th: 'บริษัท',                  en: 'Company' },
  'footer.about':       { th: 'เกี่ยวกับเรา',             en: 'About Us' },
  'footer.careers':     { th: 'ร่วมงานกับเรา',            en: 'Careers' },
  'footer.press':       { th: 'ข่าวสื่อ',                en: 'Press' },
  'footer.blog':        { th: 'บล็อก',                   en: 'Blog' },
  'footer.support':     { th: 'ช่วยเหลือ',               en: 'Support' },
  'footer.helpCenter':  { th: 'ศูนย์ช่วยเหลือ',           en: 'Help Center' },
  'footer.safetyTips':  { th: 'ความปลอดภัย',             en: 'Safety Tips' },
  'footer.contactUs':   { th: 'ติดต่อเรา',               en: 'Contact Us' },
  'footer.terms':       { th: 'ข้อกำหนดการใช้บริการ',    en: 'Terms of Service' },
  'footer.copyright':   { th: '© 2026 JATKUBX Marketplace. สงวนลิขสิทธิ์.', en: '© 2026 JATKUBX Marketplace. All rights reserved.' },

  // Login missing strings
  'login.supabaseErr':   { th: 'กรุณาตั้งค่า VITE_SUPABASE_ANON_KEY ใน .env ก่อนใช้งาน', en: 'Please configure VITE_SUPABASE_ANON_KEY in .env before use.' },
  'login.signupSuccess': { th: 'สมัครสมาชิกสำเร็จ! โปรดตรวจสอบอีเมลเพื่อยืนยันตัวตน',   en: 'Account created! Check your email to verify your account.' },
  'login.resendSuccess': { th: 'ส่งอีเมลยืนยันใหม่เรียบร้อยแล้ว โปรดตรวจสอบอีเมลของคุณ', en: 'Confirmation email resent. Please check your inbox.' },
  'login.supabaseTitle': { th: 'ยังไม่ได้ตั้งค่า Supabase API Key',   en: 'Supabase API Key not configured' },
  'login.supabaseBody':  { th: 'กรุณาใส่ VITE_SUPABASE_ANON_KEY ใน .env แล้ว restart server', en: 'Please add VITE_SUPABASE_ANON_KEY to your .env file and restart the server.' },
  'login.footerTerms':   { th: 'ข้อกำหนดการใช้บริการ', en: 'Terms of Service' },
  'login.footerSafety':  { th: 'ความปลอดภัย',           en: 'Safety' },
  'login.copyright':     { th: '© 2026 JATKUBX. ปกป้องด้วยระบบ Escrow.', en: '© 2026 JATKUBX. THE NEON BASTION SECURED.' },

  // Profile missing
  'profile.email':       { th: 'อีเมล', en: 'Email' },

  // Support validate errors
  'support.errEmail':    { th: 'กรุณากรอกอีเมล',         en: 'Please enter your email' },
  'support.errCategory': { th: 'กรุณาเลือกหัวข้อ',       en: 'Please select a category' },
  'support.errSubject':  { th: 'กรุณากรอกหัวเรื่อง',     en: 'Please enter a subject' },
  'support.errMessage':  { th: 'กรุณากรอกรายละเอียด',    en: 'Please enter a message' },

  // Transactions page
  'tx.title':         { th: 'ประวัติธุรกรรม',                         en: 'Transaction History' },
  'tx.sub':           { th: 'รายการเคลื่อนไหวทางการเงินทั้งหมด',      en: 'All your financial activity' },
  'tx.export':        { th: 'Export',                                  en: 'Export' },
  'tx.search':        { th: 'ค้นหารายการ...',                         en: 'Search transactions...' },
  'tx.filter':        { th: 'กรอง',                                   en: 'Filter' },
  'tx.empty':         { th: 'ยังไม่มีรายการ',                         en: 'No transactions yet' },
  'tx.count':         { th: 'รายการ',                                 en: 'items' },
  'tx.typeDeposit':   { th: 'ฝากเงิน',                               en: 'Deposit' },
  'tx.typeWithdraw':  { th: 'ถอนเงิน',                               en: 'Withdraw' },
  'tx.typePurchase':  { th: 'ซื้อสินค้า',                            en: 'Purchase' },
  'tx.typePayout':    { th: 'รับเงิน',                               en: 'Payout' },
  'tx.statusCompleted':{ th: 'สำเร็จ',                               en: 'Completed' },
  'tx.statusPending': { th: 'รอดำเนินการ',                           en: 'Pending' },
  'tx.statusRejected':{ th: 'ปฏิเสธ',                               en: 'Rejected' },
  'tx.statusFailed':  { th: 'ล้มเหลว',                              en: 'Failed' },
  'tx.filterAll':     { th: 'ทั้งหมด',                              en: 'All' },
  'tx.statDeposit':   { th: 'ฝากรวม',                              en: 'Total Deposits' },
  'tx.statWithdraw':  { th: 'ถอนรวม',                              en: 'Total Withdrawals' },
  'tx.statSpent':     { th: 'ซื้อรวม',                             en: 'Total Purchases' },
  'tx.statPayout':    { th: 'รับจากการขาย',                        en: 'Total Payouts' },

  // About page
  'about.badge':                { th: 'เกี่ยวกับ JATKUBX',    en: 'About JATKUBX' },
  'about.h1a':                  { th: 'Marketplace ที่',       en: 'The Marketplace' },
  'about.h1b':                  { th: 'นักเล่นเกมไว้ใจ',      en: 'Gamers Trust' },
  'about.desc':                 { th: 'JATKUBX ก่อตั้งขึ้นในปี 2024 ด้วยเป้าหมายเพื่อสร้างตลาดซื้อขายไอเทมเกมที่ปลอดภัย โปร่งใส และให้บริการนักเล่นเกมทั่วเอเชียตะวันออกเฉียงใต้', en: 'JATKUBX was founded in 2024 with a mission to build the safest, most transparent gaming marketplace for players across Southeast Asia.' },
  'about.statUsers':            { th: 'ผู้ใช้งาน',            en: 'Users' },
  'about.statTx':               { th: 'ธุรกรรมต่อเดือน',      en: 'Transactions/month' },
  'about.statCountries':        { th: 'ประเทศ',               en: 'Countries' },
  'about.statSatisfaction':     { th: 'อัตราความพึงพอใจ',     en: 'Satisfaction Rate' },
  'about.mission':              { th: 'พันธกิจของเรา',         en: 'Our Mission' },
  'about.missionP1':            { th: 'เราเชื่อว่าการซื้อขายไอเทมเกมควรจะปลอดภัย ง่าย และยุติธรรมสำหรับทั้งผู้ซื้อและผู้ขาย ระบบ Escrow ของเราถูกออกแบบมาเพื่อปกป้องทุกฝ่าย โดยเงินจะถูกโอนให้ผู้ขายก็ต่อเมื่อผู้ซื้อยืนยันรับสินค้าแล้วเท่านั้น', en: 'We believe gaming item trading should be safe, easy, and fair for both buyers and sellers. Our Escrow system protects everyone — funds are only released when the buyer confirms receipt.' },
  'about.missionP2':            { th: 'ด้วยทีมงานที่มีประสบการณ์ด้านความปลอดภัยและ FinTech เราพร้อมดูแลทุกธุรกรรมตลอด 24 ชั่วโมง 7 วันต่อสัปดาห์', en: 'With a team experienced in security and FinTech, we oversee every transaction 24/7.' },
  'about.cta':                  { th: 'เข้าสู่ Marketplace',   en: 'Go to Marketplace' },
  'about.team':                 { th: 'ทีมผู้ก่อตั้ง',         en: 'Founding Team' },
  'about.valSecurity':          { th: 'ความปลอดภัย',          en: 'Security' },
  'about.valSecurityDesc':      { th: 'ระบบ Escrow ปกป้องทุกธุรกรรม เงินของคุณปลอดภัย 100%', en: 'Our Escrow system protects every transaction. Your funds are 100% safe.' },
  'about.valSpeed':             { th: 'ความรวดเร็ว',           en: 'Speed' },
  'about.valSpeedDesc':         { th: 'ดำเนินการธุรกรรมได้ภายในไม่กี่นาที ไม่มีการรอนาน', en: 'Transactions complete in minutes — no long waits.' },
  'about.valTransparency':      { th: 'ความโปร่งใส',           en: 'Transparency' },
  'about.valTransparencyDesc':  { th: 'ทุกธุรกรรมบันทึกไว้ในระบบ ตรวจสอบได้ทุกเวลา', en: 'Every transaction is logged and auditable at any time.' },

  // Safety page
  'safety.sub':          { th: 'ความปลอดภัยของคุณคือสิ่งสำคัญที่สุด อ่านคู่มือนี้เพื่อซื้อขายได้อย่างปลอดภัย', en: 'Your safety is our top priority. Read this guide to trade safely.' },
  'safety.doTitle':      { th: 'สิ่งที่ควรทำ',           en: 'Best Practices' },
  'safety.dontTitle':    { th: 'สิ่งที่ไม่ควรทำ',        en: 'Avoid These' },
  'safety.do1':          { th: 'ใช้ระบบ Escrow เสมอ — อย่าโอนเงินนอกระบบ JATKUBX',      en: 'Always use Escrow — never transfer money outside JATKUBX' },
  'safety.do2':          { th: 'ตรวจสอบสินค้าให้ครบก่อนกด "ยืนยันรับสินค้า"',            en: 'Verify the item fully before clicking "Confirm Receipt"' },
  'safety.do3':          { th: 'อ่านรีวิวผู้ขายและดูประวัติการขายก่อนซื้อ',              en: "Read seller reviews and check their sales history before buying" },
  'safety.do4':          { th: 'ติดต่อสื่อสารผ่านระบบ Messages ของ JATKUBX เท่านั้น',     en: 'Communicate only through the JATKUBX Messages system' },
  'safety.do5':          { th: 'รายงาน Support ทันทีหากพบพฤติกรรมน่าสงสัย',             en: 'Report to Support immediately if you notice suspicious behavior' },
  'safety.dont1':        { th: 'อย่าโอนเงินผ่าน PromptPay / บัญชีธนาคาร โดยตรง',        en: 'Never transfer money via PromptPay / bank account directly' },
  'safety.dont2':        { th: 'อย่าแชร์ password หรือข้อมูลส่วนตัวกับผู้ขาย/ผู้ซื้อ',   en: 'Never share your password or personal info with buyers/sellers' },
  'safety.dont3':        { th: "อย่ากดลิงก์ที่ส่งมาทาง chat ถ้าไม่มั่นใจ",               en: "Don't click chat links if you're unsure of their source" },
  'safety.dont4':        { th: 'อย่าปล่อยให้ผู้อื่น remote เข้าคอมพิวเตอร์ของคุณ',       en: "Don't allow anyone to remote-access your computer" },
  'safety.dont5':        { th: 'อย่ายืนยันรับสินค้าก่อนตรวจสอบให้ครบ',                  en: "Don't confirm receipt before fully verifying the item" },
  'safety.scamTitle':    { th: 'รูปแบบการโกงที่พบบ่อย',      en: 'Common Scam Types' },
  'safety.scam1Desc':    { th: 'ผู้ขายขอให้โอนเงินนอกระบบโดยอ้างว่าระบบมีปัญหา — นี่คือการโกง JATKUBX ไม่เคยขอให้โอนนอกระบบ', en: "A seller asks you to pay outside the platform claiming a system error — this is a scam. JATKUBX never requests off-platform transfers." },
  'safety.scam2Desc':    { th: 'ส่งลิงก์ปลอมที่หน้าตาเหมือน JATKUBX เพื่อขโมย password — ตรวจสอบ URL ให้ถูกต้องก่อนกรอกข้อมูล', en: 'Fake links that look like JATKUBX steal your password — always verify the URL before entering details.' },
  'safety.scam3Desc':    { th: 'แอบอ้างเป็น JATKUBX Support แล้วขอข้อมูลส่วนตัว — Support จริงไม่มีวันขอ password', en: 'Someone impersonates JATKUBX Support and asks for personal info — real Support will never ask for your password.' },
  'safety.scam4Desc':    { th: 'โทรหาและสร้างความกดดันให้รีบตัดสินใจ — ทำธุรกรรมให้เสร็จในระบบเท่านั้น ไม่รีบ', en: 'Callers pressure you into rushed decisions — always complete transactions in-platform, never rush.' },
  'safety.escrowTitle':  { th: 'ระบบ Escrow คืออะไร?',      en: 'What is Escrow?' },
  'safety.step1Title':   { th: 'ผู้ซื้อชำระเงิน',            en: 'Buyer Pays' },
  'safety.step1Desc':    { th: 'เงินถูกถือไว้ใน JATKUBX Escrow ไม่ได้ไปถึงผู้ขายทันที', en: 'Funds are held in JATKUBX Escrow and not immediately sent to the seller.' },
  'safety.step2Title':   { th: 'ผู้ขายส่งสินค้า',            en: 'Seller Delivers' },
  'safety.step2Desc':    { th: 'ผู้ขายส่งข้อมูล/ไอเทมตามที่ตกลง ผู้ซื้อตรวจสอบ', en: 'The seller delivers the item/account as agreed; the buyer verifies it.' },
  'safety.step3Title':   { th: 'ยืนยันรับสินค้า',            en: 'Confirm Receipt' },
  'safety.step3Desc':    { th: 'เมื่อผู้ซื้อกด "ยืนยัน" เงินจึงโอนให้ผู้ขาย', en: 'When the buyer clicks "Confirm," funds are released to the seller.' },
  'safety.reportPrompt': { th: 'พบปัญหาหรือการโกง? แจ้งเราได้ทันที', en: 'Found a problem or scam? Report it to us immediately.' },
  'safety.report':       { th: 'รายงานปัญหา',               en: 'Report Issue' },

  // SalesHistory stat sub labels
  'sales.completedOrders':{ th: 'ออเดอร์สำเร็จ', en: 'completed orders' },
  'sales.perOrder':        { th: '/ ออเดอร์',    en: '/ order' },
  'sales.ordersLabel':     { th: 'ออเดอร์',       en: 'orders' },

  // Announcement modal
  'announce.badge':    { th: 'ประกาศสำคัญ', en: 'Important Notice' },
  'announce.title':    { th: 'ยินดีต้อนรับสู่ JATKUBX! 🎮', en: 'Welcome to JATKUBX! 🎮' },
  'announce.body':     {
    th: `JATKUBX Marketplace อยู่ในช่วง Beta — ทุกธุรกรรมจะถูกคุ้มครองด้วยระบบ Escrow อัตโนมัติ

⚠️ ข้อควรระวัง
• ห้ามโอนเงินนอกระบบ — ไม่ได้รับการคุ้มครอง
• ผู้ขายต้องยืนยันตัวตน (KYC) ก่อนเริ่มขาย
• หากพบปัญหา ติดต่อ Support ได้ทันที`,
    en: `JATKUBX Marketplace is in Beta — all transactions are protected by our automatic Escrow system.

⚠️ Important
• Never transfer money outside the platform — no protection applies
• Sellers must complete identity verification (KYC) before listing
• If you encounter any issue, contact Support immediately`,
  },
  'announce.accept':   { th: 'เข้าใจแล้ว รับทราบ', en: 'Got it, let me in!' },
  'announce.terms':    { th: 'การเข้าใช้งานถือว่ายอมรับ', en: 'By continuing you agree to our' },
  'announce.termsLink':{ th: 'ข้อกำหนดการใช้บริการ', en: 'Terms of Service' },

  // Terms page
  'terms.title':        { th: 'ข้อกำหนดการใช้บริการ',       en: 'Terms of Service' },
  'terms.updated':      { th: 'อัปเดตล่าสุด: 14 พฤษภาคม 2026', en: 'Last updated: 14 May 2026' },
  'terms.intro':        { th: 'กรุณาอ่านข้อกำหนดเหล่านี้อย่างละเอียดก่อนใช้งาน JATKUBX Marketplace', en: 'Please read these terms carefully before using JATKUBX Marketplace.' },
  'terms.contact':      { th: 'มีคำถามเกี่ยวกับข้อกำหนด?', en: 'Have questions about these terms?' },
  'terms.contactLink':  { th: 'ติดต่อเรา', en: 'Contact us' },

  'terms.s1.title':     { th: '1. ข้อกำหนดทั่วไป', en: '1. General Terms' },
  'terms.s1.body':      {
    th: `การใช้งาน JATKUBX Marketplace ("แพลตฟอร์ม") ถือว่าท่านยอมรับข้อกำหนดและเงื่อนไขการใช้บริการฉบับนี้ทั้งหมด หากท่านไม่ยอมรับข้อกำหนดเหล่านี้ กรุณาหยุดใช้งานแพลตฟอร์มทันที

JATKUBX สงวนสิทธิ์ในการเปลี่ยนแปลงข้อกำหนดเหล่านี้ได้ทุกเมื่อโดยไม่ต้องแจ้งล่วงหน้า การใช้งานต่อเนื่องหลังจากการเปลี่ยนแปลงถือว่าท่านยอมรับข้อกำหนดใหม่`,
    en: `Using JATKUBX Marketplace ("the Platform") means you agree to all terms and conditions stated here. If you do not agree, please stop using the Platform immediately.

JATKUBX reserves the right to modify these terms at any time without prior notice. Continued use after changes constitutes acceptance of the new terms.`,
  },

  'terms.s2.title':     { th: '2. บัญชีผู้ใช้งาน', en: '2. User Accounts' },
  'terms.s2.body':      {
    th: `ผู้ใช้งานต้องมีอายุ 18 ปีขึ้นไป หรือได้รับความยินยอมจากผู้ปกครอง ท่านต้องรับผิดชอบต่อความปลอดภัยของบัญชีและรหัสผ่านของตนเอง

ห้ามใช้บัญชีของผู้อื่น หรือสร้างบัญชีหลายบัญชีเพื่อหลีกเลี่ยงการระงับบัญชี JATKUBX สงวนสิทธิ์ในการระงับหรือยกเลิกบัญชีที่ละเมิดข้อกำหนดนี้`,
    en: `Users must be at least 18 years old, or have parental consent. You are responsible for the security of your account and password.

Do not use another person's account or create multiple accounts to evade suspension. JATKUBX reserves the right to suspend or terminate accounts that violate these terms.`,
  },

  'terms.s3.title':     { th: '3. ระบบ Escrow และการชำระเงิน', en: '3. Escrow & Payments' },
  'terms.s3.body':      {
    th: `เมื่อผู้ซื้อชำระเงิน เงินจะถูกถือไว้ใน JATKUBX Escrow จนกว่าผู้ซื้อจะยืนยันรับสินค้า ผู้ขายจะได้รับเงินหลังหักค่าธรรมเนียม 5% ของมูลค่าธุรกรรม

JATKUBX ไม่รับผิดชอบต่อความเสียหายที่เกิดจากธุรกรรมที่ดำเนินการนอกระบบแพลตฟอร์ม ผู้ใช้ที่โอนเงินนอกระบบจะไม่ได้รับการคุ้มครองใดๆ`,
    en: `When a buyer pays, funds are held in JATKUBX Escrow until the buyer confirms receipt. The seller receives payment minus a 5% platform fee.

JATKUBX is not responsible for damages from transactions conducted outside the platform. Users who transfer funds off-platform receive no protection.`,
  },

  'terms.s4.title':     { th: '4. กฎของผู้ขาย', en: '4. Seller Rules' },
  'terms.s4.body':      {
    th: `ผู้ขายต้องผ่านการยืนยันตัวตน (KYC) ก่อนเริ่มขาย สินค้าที่ขายต้องเป็นความจริงตามที่ระบุในรายการ ห้ามขายบัญชีที่ได้มาโดยผิดกฎหมาย หรือไอเทมที่ละเมิดลิขสิทธิ์

ผู้ขายต้องส่งสินค้าภายใน 72 ชั่วโมงหลังได้รับการยืนยันการชำระเงิน การไม่ส่งสินค้าอาจถูกระงับบัญชีและริบเงินใน Escrow`,
    en: `Sellers must complete identity verification (KYC) before listing. Items must be accurately described. Selling illegally obtained accounts or copyright-infringing items is prohibited.

Sellers must deliver items within 72 hours of payment confirmation. Failure to deliver may result in account suspension and forfeiture of escrow funds.`,
  },

  'terms.s5.title':     { th: '5. การคืนเงินและข้อพิพาท', en: '5. Refunds & Disputes' },
  'terms.s5.body':      {
    th: `ผู้ซื้อสามารถขอคืนเงินได้ภายใน 72 ชั่วโมงหากสินค้าไม่ตรงตามที่ระบุ หรือผู้ขายไม่ส่งสินค้า ทีม JATKUBX จะตัดสินข้อพิพาทภายใน 5 วันทำการ

การตัดสินของ JATKUBX ถือเป็นที่สิ้นสุด โดยพิจารณาจากหลักฐานที่ทั้งสองฝ่ายนำเสนอ`,
    en: `Buyers may request a refund within 72 hours if items do not match the description, or if the seller fails to deliver. JATKUBX will resolve disputes within 5 business days.

JATKUBX's decision is final and based on evidence provided by both parties.`,
  },

  'terms.s6.title':     { th: '6. ข้อห้าม', en: '6. Prohibited Activities' },
  'terms.s6.body':      {
    th: `ห้ามใช้แพลตฟอร์มเพื่อ: ฟอกเงิน, ขายบัญชีที่โกง, หลอกลวงผู้อื่น, โพสต์ข้อมูลเท็จ, หรือกระทำการใดๆ ที่ผิดกฎหมาย

การละเมิดข้อห้ามจะส่งผลให้ถูกระงับบัญชีทันที อาจถูกดำเนินคดีทางกฎหมาย และอาจถูกแจ้งไปยังหน่วยงานที่เกี่ยวข้อง`,
    en: `The platform must not be used for: money laundering, selling cheated accounts, fraud, posting false information, or any illegal activity.

Violations result in immediate account suspension, possible legal action, and reporting to relevant authorities.`,
  },

  'terms.s7.title':     { th: '7. ความเป็นส่วนตัว', en: '7. Privacy' },
  'terms.s7.body':      {
    th: `JATKUBX เก็บรวบรวมข้อมูลส่วนบุคคลเพื่อให้บริการ ยืนยันตัวตน และป้องกันการทุจริตเท่านั้น ไม่มีการขายข้อมูลให้บุคคลที่สาม

ข้อมูล KYC ถูกเข้ารหัสและจัดเก็บอย่างปลอดภัย ท่านมีสิทธิ์ขอลบข้อมูลของตนเองได้ตลอดเวลาโดยติดต่อทีม Support`,
    en: `JATKUBX collects personal data solely for service delivery, identity verification, and fraud prevention. We do not sell data to third parties.

KYC data is encrypted and stored securely. You may request deletion of your data at any time by contacting Support.`,
  },

  'terms.s8.title':     { th: '8. ข้อจำกัดความรับผิด', en: '8. Limitation of Liability' },
  'terms.s8.body':      {
    th: `JATKUBX ให้บริการ "ตามสภาพที่เป็น" โดยไม่มีการรับประกันใดๆ JATKUBX ไม่รับผิดชอบต่อความเสียหายทางอ้อม ความสูญเสียกำไร หรือข้อมูลที่สูญหาย

ความรับผิดสูงสุดของ JATKUBX จำกัดอยู่ที่มูลค่าธุรกรรมที่เป็นปัญหา`,
    en: `JATKUBX provides services "as is" without any warranties. JATKUBX is not liable for indirect damages, lost profits, or lost data.

JATKUBX's maximum liability is limited to the value of the transaction in question.`,
  },

  'terms.s9.title':     { th: '9. กฎหมายที่บังคับใช้', en: '9. Governing Law' },
  'terms.s9.body':      {
    th: `ข้อกำหนดนี้อยู่ภายใต้กฎหมายของประเทศไทย ข้อพิพาทใดๆ จะตัดสินโดยศาลไทยที่มีอำนาจพิจารณา

หากข้อกำหนดส่วนใดไม่มีผลบังคับใช้ ส่วนที่เหลือยังคงมีผลบังคับใช้ต่อไป`,
    en: `These terms are governed by the laws of Thailand. Any disputes shall be resolved by a competent Thai court.

If any part of these terms is unenforceable, the remaining parts continue in full force.`,
  },

  // SellerRank
  'rank.maxRank':    { th: 'คุณอยู่ในระดับสูงสุดแล้ว!', en: 'Maximum rank achieved!' },
  'rank.totalEarned':{ th: 'รายได้รวม',                  en: 'Total Earned' },
  'rank.toNext':     { th: 'อีก',                         en: 'more →' },

  // Press page
  'press.sub':       { th: 'ข้อมูลสำหรับสื่อมวลชนและนักข่าว', en: 'Information for media and journalists' },
  'press.download':  { th: 'ดาวน์โหลด',                        en: 'Download' },
  'press.facts':     { th: 'ข้อมูลบริษัท',                      en: 'Company Facts' },
  'press.coverage':  { th: 'ข่าวสารที่กล่าวถึง JATKUBX',         en: 'Coverage' },
  'press.prTitle':   { th: 'ติดต่อฝ่าย PR',                     en: 'Contact PR Team' },
  'press.prSub':     { th: 'สำหรับนักข่าว นักวิเคราะห์ และพาร์ทเนอร์สื่อ', en: 'For journalists, analysts, and media partners' },
  'press.prEmail':   { th: 'ส่งอีเมลหา PR Team',                en: 'Email PR Team' },

  // Blog page
  'blog.sub':        { th: 'ข่าวสาร คู่มือ และเรื่องราวจากทีม JATKUBX', en: 'News, guides, and stories from the JATKUBX team' },
};

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'th',
  toggle: () => {},
  t: (key) => key,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => {
    return (localStorage.getItem('lang') as Lang) || 'th';
  });

  const toggle = () => {
    setLang(prev => {
      const next = prev === 'th' ? 'en' : 'th';
      localStorage.setItem('lang', next);
      return next;
    });
  };

  const t = (key: string): string => {
    return translations[key]?.[lang] ?? key;
  };

  return (
    <LanguageContext.Provider value={{ lang, toggle, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}


