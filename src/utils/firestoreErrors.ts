const labels: Record<string, string> = {
  weddings: 'ข้อมูลงาน', members: 'สมาชิก', memberships: 'รายการงาน', inviteCodes: 'รหัสเชิญ',
  decisions: 'เรื่องรอตัดสินใจ', auditLogs: 'ประวัติการแก้ไข', emergencyKitItems: 'ชุดฉุกเฉิน',
  giftTrackers: 'การ์ดและของชำร่วย', guests: 'รายชื่อแขก', tables: 'ผังโต๊ะ',
  budgetItems: 'งบประมาณ', outboundEnvelopes: 'ซองที่ต้องจ่าย', tasks: 'เช็กลิสต์',
  ceremonies: 'พิธีการ', auspiciousItems: 'ตารางฤกษ์', vendors: 'ผู้ให้บริการ',
  venueComparisons: 'เปรียบเทียบสถานที่',
  scheduleItems: 'คิววันงาน', dayOps: 'ทีมวันงาน', postItems: 'หลังแต่งงาน',
  helpers: 'ผู้ช่วย', travelGroups: 'ที่พักและเดินทาง', shuttles: 'รถรับส่ง',
  photoShots: 'รายการถ่ายภาพ', morningPrepItems: 'เตรียมตัวเช้าวันงาน', postDocItems: 'เอกสาร',
  publicInvitations: 'การ์ดเชิญ', rsvps: 'การตอบรับ', guestbook: 'คำอวยพร',
};

export function firestoreMessage(error: unknown, operation: string, path: string | null) {
  // Only use collection names, never a document ID, raw SDK message or auth details.
  const parts = (path || '').split('/');
  const section = labels[parts[2] || parts[0]] || 'ข้อมูล';
  const code = String((error as { code?: string } | null)?.code || '').replace(/^firestore\//, '');
  const action = operation === 'get' || operation === 'list' ? 'โหลด' : operation === 'delete' ? 'ลบ' : 'บันทึก';
  const reason = code === 'permission-denied'
    ? 'กรุณาตรวจสิทธิ์สมาชิกและข้อมูลที่กรอก (permission-denied)'
    : code === 'unauthenticated' ? 'กรุณาเข้าสู่ระบบอีกครั้ง'
    : code === 'not-found' ? 'ไม่พบรายการ กรุณาโหลดใหม่'
    : code === 'unavailable' ? 'กรุณาตรวจการเชื่อมต่ออินเทอร์เน็ต'
    : 'กรุณาลองใหม่อีกครั้ง';
  return action + section + 'ไม่สำเร็จ ' + reason;
}
