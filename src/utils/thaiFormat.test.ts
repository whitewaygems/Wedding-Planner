import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCsvContent,
  computeAutoSeatingAssignments,
  computeBudgetSummary,
  computeGuestSummary,
  daysUntilDate,
  findDuplicateGuestGroups,
  formatBaht,
  formatEnglishDate,
  formatThaiDate,
  parseGuestsCsv,
  sortTasksByUrgency,
  toBuddhistYear,
} from './thaiFormat';
import { BudgetItem, GuestItem, SeatingTable, TaskItem } from '../types/wedding';

test('formatBaht formats positive, zero, and negative baht amounts', () => {
  assert.equal(formatBaht(0), '฿0');
  assert.equal(formatBaht(250000), '฿250,000');
  assert.equal(formatBaht(-12500), '-฿12,500');
});

test('formatThaiDate and formatEnglishDate format dates accurately', () => {
  assert.equal(toBuddhistYear(2026), 2569);
  assert.equal(formatThaiDate('2027-02-14', false), '14 ก.พ. 2570');
  assert.equal(formatThaiDate('2027-02-14', true), '14 กุมภาพันธ์ 2570');
  assert.equal(formatEnglishDate('2027-02-14'), 'February 14, 2027');
});

test('daysUntilDate calculates remaining days accurately', () => {
  const ref = new Date(2026, 11, 14);
  assert.equal(daysUntilDate('2026-12-24', ref), 10);
  assert.equal(daysUntilDate('2026-12-14', ref), 0);
  assert.equal(daysUntilDate('2026-12-10', ref), -4);
});

test('sortTasksByUrgency pushes urgent tasks above non-urgent when wedding is close', () => {
  const ref = new Date(2026, 11, 14);
  const weddingDate = '2027-01-15';
  const tasks: TaskItem[] = [
    {
      id: 't1',
      title: 'งานหลังงาน',
      phase: 'post-wedding',
      dueDate: '2027-02-01',
      assignee: 'คู่บ่าวสาว',
      status: 'todo',
      priority: 'low',
      notes: '',
    },
    {
      id: 't2',
      title: 'งานเร่งด่วน',
      phase: '3-6',
      dueDate: '2026-12-20',
      assignee: 'คู่บ่าวสาว',
      status: 'todo',
      priority: 'high',
      notes: '',
    },
    {
      id: 't3',
      title: 'งานเสร็จแล้ว',
      phase: '12+',
      dueDate: '2026-12-15',
      assignee: 'คู่บ่าวสาว',
      status: 'done',
      priority: 'high',
      notes: '',
    },
  ];
  const sorted = sortTasksByUrgency(tasks, weddingDate, ref);
  assert.equal(sorted[0].id, 't2');
  assert.equal(sorted[1].id, 't1');
  assert.equal(sorted[2].id, 't3');
});

test('computeBudgetSummary detects over-budget and computes installment balances', () => {
  const ref = new Date(2026, 11, 14);
  const items: BudgetItem[] = [
    {
      id: 'b1',
      category: 'สถานที่',
      title: 'ห้องจัดเลี้ยง',
      estimatedAmount: 100000,
      actualAmount: 120000,
      paidAmount: 40000,
      payer: 'กองกลาง',
      dueDate: '2027-01-10',
      vendorName: '',
      notes: '',
      installments: [
        { id: 'i1', label: 'มัดจำ', amount: 40000, dueDate: '2026-12-01', paid: true, payer: 'กองกลาง' },
        { id: 'i2', label: 'งวดสุดท้าย', amount: 80000, dueDate: '2026-12-25', paid: false, payer: 'กองกลาง' },
      ],
    },
  ];
  const summary = computeBudgetSummary(items, 100000, ref);
  assert.equal(summary.totalActual, 120000);
  assert.equal(summary.totalPaid, 40000);
  assert.equal(summary.totalRemainingToPay, 80000);
  assert.equal(summary.isOverBudget, true);
  assert.equal(summary.overBudgetAmount, 20000);
  assert.equal(summary.upcomingInstallments.length, 1);
});

test('findDuplicateGuestGroups identifies duplicate guests by phone or name', () => {
  const base: Omit<GuestItem, 'id' | 'name' | 'phone'> = {
    nickname: '',
    familyName: '',
    group: 'เพื่อน',
    side: 'รวม',
    tier: 'primary',
    mailingAddress: '',
    companions: 0,
    childrenCount: 0,
    dietaryRestrictions: '',
    invitationStatus: 'not_sent',
    rsvpStatus: 'pending',
    attendingCeremonies: [],
    tableId: '',
    envelopeAmount: 0,
    giftDescription: '',
    thankYouSent: false,
    notes: '',
  };
  const guests: GuestItem[] = [
    { ...base, id: '1', name: 'กานดา รักดี', phone: '081-234-5678' },
    { ...base, id: '2', name: 'กานดา รักดี', phone: '0812345678' },
    { ...base, id: '3', name: 'นพดล สุขใจ', phone: '0890000000' },
  ];
  const dupes = findDuplicateGuestGroups(guests);
  assert.equal(dupes.length, 1);
  assert.equal(dupes[0].length, 2);
});

test('computeAutoSeatingAssignments assigns only confirmed guests within table capacity', () => {
  const base: Omit<GuestItem, 'id' | 'name' | 'companions' | 'childrenCount' | 'rsvpStatus' | 'tableId'> = {
    nickname: '',
    familyName: 'ครอบครัวสุขใจ',
    group: 'ครอบครัว',
    side: 'รวม',
    tier: 'primary',
    phone: '',
    mailingAddress: '',
    dietaryRestrictions: '',
    invitationStatus: 'sent',
    attendingCeremonies: [],
    envelopeAmount: 0,
    giftDescription: '',
    thankYouSent: false,
    notes: '',
  };
  const tables: SeatingTable[] = [
    { id: 't1', name: 'โต๊ะ 1', capacity: 4, zone: 'หน้าเวที', order: 0 },
    { id: 't2', name: 'โต๊ะ 2', capacity: 4, zone: 'กลางห้อง', order: 1 },
  ];
  const guests: GuestItem[] = [
    { ...base, id: 'g1', name: 'แขก A', companions: 2, childrenCount: 1, rsvpStatus: 'attending', tableId: '' }, // 4 seats
    { ...base, id: 'g2', name: 'แขก B', companions: 1, childrenCount: 0, rsvpStatus: 'attending', tableId: '' }, // 2 seats
    { ...base, id: 'g3', name: 'แขก C', companions: 0, childrenCount: 0, rsvpStatus: 'pending', tableId: '' }, // pending -> skip
  ];
  const assignments = computeAutoSeatingAssignments(guests, tables);
  assert.equal(assignments.length, 2);
  assert.equal(assignments.find((a) => a.guestId === 'g1')?.tableId, 't1');
  assert.equal(assignments.find((a) => a.guestId === 'g2')?.tableId, 't2');
});

test('parseGuestsCsv, buildCsvContent, and computeGuestSummary handle children and Thai fields', () => {
  const csv = `ชื่อ-นามสกุล,ชื่อเล่น,กลุ่ม,ฝ่าย,เบอร์โทร,ผู้ติดตาม,อาหารที่แพ้,ครอบครัว,เด็ก,ที่อยู่ส่งการ์ด\n"สมชาย, ใจดี",ชาย,เพื่อนมหาลัย,ฝ่าย A,0812345678,2,แพ้ถั่ว,ครอบครัวใจดี,1,กรุงเทพฯ`;
  const parsed = parseGuestsCsv(csv);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].name, 'สมชาย, ใจดี');
  assert.equal(parsed[0].companions, 2);
  assert.equal(parsed[0].childrenCount, 1);
  assert.equal(parsed[0].familyName, 'ครอบครัวใจดี');
  assert.equal(parsed[0].mailingAddress, 'กรุงเทพฯ');

  const exported = buildCsvContent(['ชื่อ', 'จำนวน'], [['สมหญิง', 1]]);
  assert.equal(exported.startsWith('\uFEFF'), true);

  const summary = computeGuestSummary([
    {
      id: 'g1',
      name: 'กานดา',
      nickname: '',
      familyName: '',
      group: 'ญาติ',
      side: 'รวม',
      tier: 'primary',
      phone: '',
      mailingAddress: '',
      companions: 2,
      childrenCount: 1,
      dietaryRestrictions: '',
      invitationStatus: 'sent',
      rsvpStatus: 'attending',
      attendingCeremonies: [],
      tableId: '',
      envelopeAmount: 2000,
      giftDescription: 'ชุดน้ำชา',
      thankYouSent: false,
      notes: '',
    },
  ]);
  assert.equal(summary.attendingHeads, 4);
  assert.equal(summary.attendingChildren, 1);
  assert.equal(summary.totalEnvelopes, 2000);
});
