import React, { useEffect, useState } from 'react';
import { CheckSquare, Download, FileCheck2, FileText, Plus, Printer, Square, Trash2 } from 'lucide-react';
import {
  BudgetItem,
  GuestItem,
  OutboundEnvelopeItem,
  PostDocItem,
  PostWeddingItem,
  PostWeddingKind,
  ScheduleItem,
  SeatingTable,
  TaskItem,
  WeddingDoc,
} from '../../types/wedding';
import {
  computeBudgetSummary,
  computeGuestSummary,
  downloadCsvFile,
  formatBaht,
  formatThaiDate,
  getGuestSeatCount,
} from '../../utils/thaiFormat';
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  INPUT_CLASS,
  LABEL_CLASS,
  ModalDialog,
  PageHeader,
} from '../ui/CommonUI';
import { PostWeddingDocsTab } from './PostWeddingDocsTab';

const POST_SECTIONS: { kind: PostWeddingKind; title: string; addLabel: string }[] = [
  { kind: 'rental', title: 'คืนชุดและของเช่า / รับมัดจำคืน', addLabel: 'เพิ่มรายการคืนของ' },
  { kind: 'settlement', title: 'เคลียร์ยอดค้างชำระและปิดงบ', addLabel: 'เพิ่มรายการเคลียร์ยอด' },
  { kind: 'thankyou', title: 'ส่งคำขอบคุณแขก ผู้ใหญ่ และทีมงาน', addLabel: 'เพิ่มรายการขอบคุณ' },
  { kind: 'media', title: 'ติดตามไฟล์รูปภาพ วิดีโอ และอัลบั้ม', addLabel: 'เพิ่มรายการรูป/วิดีโอ' },
];

type ReportScope = 'all' | 'checklist' | 'budget' | 'guests' | 'seating' | 'schedule';

export function PostWeddingView({
  wedding,
  postItems,
  postDocItems = [],
  tasks,
  budgetItems,
  outboundEnvelopes = [],
  guests,
  tables,
  scheduleItems,
  initialTab = 'overview',
  canEdit,
  onSavePostItem,
  onDeletePostItem,
  onSavePostDoc,
  onDeletePostDoc,
  onBatchAddPostDocs,
  onUpdateHiddenPostDocCategories,
  onNavigateToRegistration,
}: {
  wedding: WeddingDoc;
  postItems: PostWeddingItem[];
  postDocItems?: PostDocItem[];
  tasks: TaskItem[];
  budgetItems: BudgetItem[];
  outboundEnvelopes?: OutboundEnvelopeItem[];
  guests: GuestItem[];
  tables: SeatingTable[];
  scheduleItems: ScheduleItem[];
  initialTab?: 'overview' | 'docs';
  canEdit: boolean;
  onSavePostItem: (
    id: string | null,
    data: Omit<PostWeddingItem, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeletePostItem: (id: string) => Promise<void>;
  onSavePostDoc: (
    id: string | null,
    data: Omit<PostDocItem, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeletePostDoc: (id: string) => Promise<void>;
  onBatchAddPostDocs: (
    items: Omit<PostDocItem, 'id' | 'createdAt' | 'updatedAt'>[]
  ) => Promise<void>;
  onUpdateHiddenPostDocCategories: (hidden: string[]) => Promise<void>;
  onNavigateToRegistration: () => void;
}) {
  const [activeTab, setActiveTab] = useState<'overview' | 'docs'>(initialTab);
  const [modalOpen, setModalOpen] = useState(false);
  const [kind, setKind] = useState<PostWeddingKind>('rental');
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [assignee, setAssignee] = useState('คู่บ่าวสาว');
  const [notes, setNotes] = useState('');
  const [printScope, setPrintScope] = useState<ReportScope>('all');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const budgetSummary = computeBudgetSummary(
    budgetItems,
    wedding.totalBudget,
    new Date(),
    outboundEnvelopes
  );
  const guestSummary = computeGuestSummary(guests);
  const guestsNotThanked = guests.filter((g) => !g.thankYouSent).length;
  const sortedTables = [...tables].sort((a, b) => a.order - b.order);
  const sortedSchedule = [...scheduleItems].sort((a, b) => a.timeStart.localeCompare(b.timeStart));

  const openAdd = (targetKind: PostWeddingKind) => {
    setKind(targetKind);
    setTitle('');
    setDueDate('');
    setAssignee('คู่บ่าวสาว');
    setNotes('');
    setModalOpen(true);
  };

  const triggerPrint = (scope: ReportScope) => {
    setPrintScope(scope);
    setTimeout(() => window.print(), 60);
  };

  const exportChecklistCsv = () => {
    downloadCsvFile(
      'เช็กลิสต์งานแต่ง.csv',
      ['ช่วงเวลา', 'รายการงาน', 'กำหนดส่ง', 'ผู้รับผิดชอบ', 'สถานะ', 'โน้ต'],
      tasks.map((t) => [
        t.phase,
        t.title,
        t.dueDate ? formatThaiDate(t.dueDate) : '',
        t.assignee,
        t.status === 'done' ? 'เสร็จแล้ว' : t.status === 'in_progress' ? 'กำลังดำเนินการ' : 'ยังไม่เริ่ม',
        t.notes,
      ])
    );
  };

  const exportBudgetCsv = () => {
    downloadCsvFile(
      'สรุปงบประมาณงานแต่ง.csv',
      ['หมวดหมู่', 'รายการ', 'งบตั้งไว้ (บาท)', 'ราคาจริง (บาท)', 'จ่ายแล้ว (บาท)', 'ผู้จ่าย', 'วันครบกำหนด', 'ผู้ให้บริการ'],
      budgetItems.map((b) => [
        b.category,
        b.title,
        b.estimatedAmount,
        b.actualAmount,
        b.paidAmount,
        b.payer,
        b.dueDate ? formatThaiDate(b.dueDate) : '',
        b.vendorName,
      ])
    );
  };

  const exportGuestsCsv = () => {
    const tableMap = new Map(tables.map((t) => [t.id, t.name]));
    downloadCsvFile(
      'รายชื่อแขกและเงินซอง.csv',
      ['ชื่อ-นามสกุล', 'ครอบครัว', 'กลุ่ม', 'ประเภท', 'ที่นั่งรวม', 'การตอบรับ', 'โต๊ะ', 'เงินซอง (บาท)', 'ของขวัญ', 'ขอบคุณแล้ว'],
      guests.map((g) => [
        g.name,
        g.familyName || '',
        g.group,
        g.tier === 'waitlist' ? 'สำรอง' : 'หลัก',
        getGuestSeatCount(g),
        g.rsvpStatus === 'attending' ? 'ร่วมงาน' : g.rsvpStatus === 'declined' ? 'ไม่สะดวก' : 'รอตอบรับ',
        tableMap.get(g.tableId) || 'ยังไม่จัดโต๊ะ',
        g.envelopeAmount,
        g.giftDescription,
        g.thankYouSent ? 'ใช่' : 'ยัง',
      ])
    );
  };

  const exportSeatingCsv = () => {
    const rows: (string | number | boolean)[][] = [];
    for (const t of sortedTables) {
      const assigned = guests.filter((g) => g.tableId === t.id);
      if (assigned.length === 0) {
        rows.push([t.name, t.zone, t.capacity, '-', 0, '']);
      } else {
        for (const g of assigned) {
          rows.push([t.name, t.zone, t.capacity, g.name, getGuestSeatCount(g), g.dietaryRestrictions]);
        }
      }
    }
    const unassigned = guests.filter((g) => !g.tableId && g.rsvpStatus !== 'declined');
    for (const g of unassigned) {
      rows.push(['ยังไม่จัดโต๊ะ', '-', 0, g.name, getGuestSeatCount(g), g.dietaryRestrictions]);
    }
    downloadCsvFile(
      'ผังโต๊ะและที่นั่งงานแต่ง.csv',
      ['โต๊ะ', 'โซน', 'ความจุโต๊ะ', 'ชื่อแขก', 'จำนวนที่นั่ง', 'อาหารที่แพ้'],
      rows
    );
  };

  const exportScheduleCsv = () => {
    downloadCsvFile(
      'คิวงานวันแต่ง.csv',
      ['เวลาเริ่ม', 'เวลาสิ้นสุด', 'กิจกรรม', 'สถานที่', 'ผู้รับผิดชอบ', 'หมายเหตุ'],
      sortedSchedule.map((s) => [s.timeStart, s.timeEnd, s.title, s.location, s.owner, s.notes])
    );
  };

  const registrationItems = postItems.filter((p) => p.kind === 'registration');

  return (
    <div className="space-y-6">
      <div className="no-print space-y-5">
        <PageHeader
          title="หลังงานและรายงานส่งออก"
          subtitle="ติดตามการคืนของเช่า เคลียร์ยอดค้าง ส่งคำขอบคุณ เอกสารหลังแต่ง พร้อมส่งออก CSV และพิมพ์ PDF"
          action={
            activeTab === 'overview' ? (
              <button type="button" onClick={() => triggerPrint('all')} className={BTN_PRIMARY}>
                <Printer className="w-4 h-4" aria-hidden="true" />
                พิมพ์รายงานรวมทั้งหมด (PDF)
              </button>
            ) : undefined
          }
        />

        {/* Sub-tabs: Post-Wedding Operations vs Documents & Admin */}
        <div className="inline-flex flex-wrap p-1 bg-[#F3EDE3] rounded-xl gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors min-h-[38px] ${
              activeTab === 'overview'
                ? 'bg-white text-[#964B5B] shadow-xs'
                : 'text-[#6B6058] hover:text-[#2C2623]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            งานหลังแต่งและรายงาน
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('docs')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors min-h-[38px] ${
              activeTab === 'docs'
                ? 'bg-white text-[#964B5B] shadow-xs'
                : 'text-[#6B6058] hover:text-[#2C2623]'
            }`}
          >
            <FileCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
            เอกสารและธุรการหลังแต่ง ({postDocItems.length})
          </button>
        </div>
      </div>

      {activeTab === 'docs' ? (
        <PostWeddingDocsTab
          wedding={wedding}
          postDocItems={postDocItems}
          registrationItems={registrationItems}
          hiddenCategories={wedding.hiddenPostDocCategories || []}
          canEdit={canEdit}
          onSavePostDoc={onSavePostDoc}
          onDeletePostDoc={onDeletePostDoc}
          onBatchAddPostDocs={onBatchAddPostDocs}
          onUpdateHiddenCategories={onUpdateHiddenPostDocCategories}
          onNavigateToRegistration={onNavigateToRegistration}
        />
      ) : (
        <>
          <div className="no-print space-y-6">
            {/* Quick Post-Wedding Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-[#E6DDD1] rounded-2xl p-5">
            <p className="text-xs text-[#6B6058]">ยอดค้างจ่ายผู้ให้บริการ</p>
            <p className="mt-1.5 font-serif text-2xl font-semibold text-[#964B5B] tabular-nums">
              {formatBaht(budgetSummary.totalRemainingToPay)}
            </p>
            <p className="text-xs text-[#8C7F75] mt-1 tabular-nums">
              งวดรอเคลียร์ {budgetSummary.upcomingInstallments.length} รายการ
            </p>
          </div>
          <div className="bg-white border border-[#E6DDD1] rounded-2xl p-5">
            <p className="text-xs text-[#6B6058]">ยอดเงินซองรวมที่บันทึก</p>
            <p className="mt-1.5 font-serif text-2xl font-semibold text-[#5F7A61] tabular-nums">
              {formatBaht(guestSummary.totalEnvelopes)}
            </p>
            <p className="text-xs text-[#8C7F75] mt-1 tabular-nums">
              ของขวัญ {guestSummary.giftCount} รายการ
            </p>
          </div>
          <div className="bg-white border border-[#E6DDD1] rounded-2xl p-5">
            <p className="text-xs text-[#6B6058]">แขกที่ยังไม่ได้ส่งคำขอบคุณ</p>
            <p className="mt-1.5 font-serif text-2xl font-semibold text-[#2C2623] tabular-nums">
              {guestsNotThanked} / {guests.length} ท่าน
            </p>
            <p className="text-xs text-[#8C7F75] mt-1">อัปเดตสถานะได้ที่หน้าแขก & เงินซอง</p>
          </div>
        </div>

        {/* Export Center (All 5 Reports: CSV + Print PDF) */}
        <section className="bg-white border border-[#E6DDD1] rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#964B5B]" aria-hidden="true" />
            <h2 className="font-serif text-lg font-semibold text-[#2C2623]">ศูนย์ส่งออกรายงาน (CSV & พิมพ์ PDF)</h2>
          </div>
          <p className="text-xs text-[#6B6058]">
            รองรับไฟล์ CSV (UTF-8 เปิดด้วย Excel ภาษาไทยไม่เพี้ยน) และการพิมพ์เป็น PDF คมชัดครบทั้ง 5 รายงาน
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              { key: 'checklist' as const, label: '1. เช็กลิสต์เตรียมงาน', count: `${tasks.length} รายการ`, onCsv: exportChecklistCsv },
              { key: 'budget' as const, label: '2. งบประมาณและยอดจ่าย', count: `${budgetItems.length} รายการ`, onCsv: exportBudgetCsv },
              { key: 'guests' as const, label: '3. รายชื่อแขกและเงินซอง', count: `${guests.length} รายชื่อ`, onCsv: exportGuestsCsv },
              { key: 'seating' as const, label: '4. ผังโต๊ะและที่นั่ง', count: `${tables.length} โต๊ะ`, onCsv: exportSeatingCsv },
              { key: 'schedule' as const, label: '5. คิวงานวันแต่ง', count: `${scheduleItems.length} ช่วงเวลา`, onCsv: exportScheduleCsv },
            ].map((rep) => (
              <div key={rep.key} className="p-4 rounded-xl bg-[#FAF7F2] border border-[#E6DDD1] flex flex-col justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#2C2623]">{rep.label}</p>
                  <p className="text-xs text-[#6B6058] mt-0.5 tabular-nums">{rep.count}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={rep.onCsv} className={`${BTN_SECONDARY} flex-1 px-3`}>
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    CSV
                  </button>
                  <button type="button" onClick={() => triggerPrint(rep.key)} className={`${BTN_SECONDARY} flex-1 px-3`}>
                    <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                    PDF
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Four Post-Wedding Checklists */}
        <div className="space-y-5">
          {POST_SECTIONS.map((sec) => {
            const list = postItems.filter((p) => p.kind === sec.kind);
            return (
              <section key={sec.kind} className="bg-white border border-[#E6DDD1] rounded-2xl p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#EFE9DF]">
                  <h2 className="font-serif text-lg font-semibold text-[#2C2623]">{sec.title}</h2>
                  {canEdit && (
                    <button type="button" onClick={() => openAdd(sec.kind)} className={BTN_SECONDARY}>
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      {sec.addLabel}
                    </button>
                  )}
                </div>

                {list.length === 0 ? (
                  <p className="py-6 text-sm text-[#8C7F75] text-center">ยังไม่มีรายการในหมวดนี้</p>
                ) : (
                  <ul className="divide-y divide-[#EFE9DF]">
                    {list.map((item) => (
                      <li key={item.id} className="py-3.5 flex items-start justify-between gap-3">
                        <button
                          type="button"
                          disabled={!canEdit}
                          onClick={() =>
                            onSavePostItem(item.id, {
                              kind: item.kind,
                              title: item.title,
                              dueDate: item.dueDate,
                              assignee: item.assignee,
                              done: !item.done,
                              notes: item.notes,
                            })
                          }
                          className="flex items-start gap-3 text-left flex-1"
                        >
                          {item.done ? (
                            <CheckSquare className="w-5 h-5 text-[#5F7A61] mt-0.5 shrink-0" />
                          ) : (
                            <Square className="w-5 h-5 text-[#B8ABA0] mt-0.5 shrink-0" />
                          )}
                          <div>
                            <p className={`text-sm font-medium ${item.done ? 'line-through text-[#8C7F75]' : 'text-[#2C2623]'}`}>
                              {item.title}
                            </p>
                            <p className="text-xs text-[#6B6058] mt-0.5">
                              {item.dueDate ? `กำหนด: ${formatThaiDate(item.dueDate)}` : ''}
                              {item.dueDate && item.assignee ? ' · ' : ''}
                              {item.assignee ? `ผู้รับผิดชอบ: ${item.assignee}` : ''}
                            </p>
                            {item.notes && <p className="text-xs text-[#6B6058] mt-1 leading-relaxed">{item.notes}</p>}
                          </div>
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            aria-label={`ลบรายการ ${item.title}`}
                            onClick={() => onDeletePostItem(item.id)}
                            className="p-2 text-[#991B1B] hover:bg-[#FEF2F2] rounded-lg shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      </div>

      {/* Printable Thai PDF Report (All 5 Modules Supported) */}
      <div className="hidden print-only space-y-6">
        <div className="border-b-2 border-[#2C2623] pb-4">
          <h1 className="font-serif text-2xl font-bold">รายงานสรุปงานแต่งงาน — {wedding.coupleNames}</h1>
          <p className="text-sm mt-1">
            วันงาน: {wedding.weddingDateTBD ? 'ยังไม่กำหนดวัน' : formatThaiDate(wedding.weddingDate, true)} · สถานที่:{' '}
            {wedding.venueName || '-'}
          </p>
        </div>

        {(printScope === 'all' || printScope === 'checklist') && (
          <div className="print-break-inside-avoid">
            <h2 className="font-serif text-lg font-bold mb-2">เช็กลิสต์เตรียมงาน ({tasks.length} รายการ)</h2>
            <table className="w-full text-xs border-collapse border border-gray-300">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-gray-300 p-2 text-left">ช่วงเวลา</th>
                  <th className="border border-gray-300 p-2 text-left">รายการ</th>
                  <th className="border border-gray-300 p-2 text-left">กำหนดส่ง</th>
                  <th className="border border-gray-300 p-2 text-left">สถานะ</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((t) => (
                  <tr key={t.id}>
                    <td className="border border-gray-300 p-2">{t.phase}</td>
                    <td className="border border-gray-300 p-2">{t.title}</td>
                    <td className="border border-gray-300 p-2">{t.dueDate ? formatThaiDate(t.dueDate) : '-'}</td>
                    <td className="border border-gray-300 p-2">
                      {t.status === 'done' ? 'เสร็จแล้ว' : t.status === 'in_progress' ? 'กำลังดำเนินการ' : 'ยังไม่เริ่ม'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {(printScope === 'all' || printScope === 'budget') && (
          <div className="print-break-inside-avoid">
            <h2 className="font-serif text-lg font-bold mb-2">สรุปงบประมาณ</h2>
            <table className="w-full text-xs border-collapse border border-gray-300">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-gray-300 p-2 text-left">หมวด / รายการ</th>
                  <th className="border border-gray-300 p-2 text-right">งบตั้งไว้</th>
                  <th className="border border-gray-300 p-2 text-right">ราคาจริง</th>
                  <th className="border border-gray-300 p-2 text-right">จ่ายแล้ว</th>
                </tr>
              </thead>
              <tbody>
                {budgetItems.map((b) => (
                  <tr key={b.id}>
                    <td className="border border-gray-300 p-2">{b.category}: {b.title}</td>
                    <td className="border border-gray-300 p-2 text-right tabular-nums">{formatBaht(b.estimatedAmount)}</td>
                    <td className="border border-gray-300 p-2 text-right tabular-nums">{formatBaht(b.actualAmount)}</td>
                    <td className="border border-gray-300 p-2 text-right tabular-nums">{formatBaht(b.paidAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {(printScope === 'all' || printScope === 'guests') && (
          <div className="print-break-inside-avoid">
            <h2 className="font-serif text-lg font-bold mb-2">รายชื่อแขก ({guests.length} รายชื่อ)</h2>
            <table className="w-full text-xs border-collapse border border-gray-300">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-gray-300 p-2 text-left">ชื่อแขก</th>
                  <th className="border border-gray-300 p-2 text-left">กลุ่ม</th>
                  <th className="border border-gray-300 p-2 text-center">ที่นั่ง</th>
                  <th className="border border-gray-300 p-2 text-left">RSVP</th>
                  <th className="border border-gray-300 p-2 text-right">เงินซอง</th>
                </tr>
              </thead>
              <tbody>
                {guests.map((g) => (
                  <tr key={g.id}>
                    <td className="border border-gray-300 p-2">{g.name}</td>
                    <td className="border border-gray-300 p-2">{g.group}</td>
                    <td className="border border-gray-300 p-2 text-center">{getGuestSeatCount(g)}</td>
                    <td className="border border-gray-300 p-2">{g.rsvpStatus}</td>
                    <td className="border border-gray-300 p-2 text-right">{formatBaht(g.envelopeAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {(printScope === 'all' || printScope === 'seating') && (
          <div className="print-break-inside-avoid">
            <h2 className="font-serif text-lg font-bold mb-2">ผังโต๊ะและที่นั่ง ({sortedTables.length} โต๊ะ)</h2>
            <table className="w-full text-xs border-collapse border border-gray-300">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-gray-300 p-2 text-left">โต๊ะ (โซน)</th>
                  <th className="border border-gray-300 p-2 text-left">รายชื่อแขกบนโต๊ะ</th>
                  <th className="border border-gray-300 p-2 text-right">ที่นั่งใช้/ความจุ</th>
                </tr>
              </thead>
              <tbody>
                {sortedTables.map((t) => {
                  const seated = guests.filter((g) => g.tableId === t.id);
                  const used = seated.reduce((s, g) => s + getGuestSeatCount(g), 0);
                  return (
                    <tr key={t.id}>
                      <td className="border border-gray-300 p-2">{t.name} ({t.zone || '-'})</td>
                      <td className="border border-gray-300 p-2">
                        {seated.map((g) => `${g.name} (${getGuestSeatCount(g)})`).join(', ') || '-'}
                      </td>
                      <td className="border border-gray-300 p-2 text-right">{used}/{t.capacity}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {(printScope === 'all' || printScope === 'schedule') && (
          <div className="print-break-inside-avoid">
            <h2 className="font-serif text-lg font-bold mb-2">คิวงานวันแต่ง</h2>
            <table className="w-full text-xs border-collapse border border-gray-300">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-gray-300 p-2 text-left">เวลา</th>
                  <th className="border border-gray-300 p-2 text-left">กิจกรรม</th>
                  <th className="border border-gray-300 p-2 text-left">สถานที่ / ผู้รับผิดชอบ</th>
                </tr>
              </thead>
              <tbody>
                {sortedSchedule.map((s) => (
                  <tr key={s.id}>
                    <td className="border border-gray-300 p-2 tabular-nums">{s.timeStart} – {s.timeEnd}</td>
                    <td className="border border-gray-300 p-2">{s.title}</td>
                    <td className="border border-gray-300 p-2">{s.location || '-'} / {s.owner || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
        </>
      )}

      {/* Add Post Item Modal */}
      <ModalDialog
        open={modalOpen}
        title={POST_SECTIONS.find((s) => s.kind === kind)?.addLabel ?? 'เพิ่มรายการหลังงาน'}
        onClose={() => setModalOpen(false)}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!title.trim()) return;
            await onSavePostItem(null, {
              kind,
              title: title.trim().slice(0, 240),
              dueDate,
              assignee: assignee.trim().slice(0, 120),
              done: false,
              notes: notes.trim().slice(0, 1000),
            });
            setModalOpen(false);
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="post-title" className={LABEL_CLASS}>ชื่อรายการ</label>
            <input
              id="post-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              maxLength={240}
              className={INPUT_CLASS}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="post-due" className={LABEL_CLASS}>กำหนดวัน</label>
              <input
                id="post-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="post-assignee" className={LABEL_CLASS}>ผู้รับผิดชอบ</label>
              <input
                id="post-assignee"
                type="text"
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                maxLength={120}
                className={INPUT_CLASS}
              />
            </div>
          </div>
          <div>
            <label htmlFor="post-notes" className={LABEL_CLASS}>หมายเหตุ</label>
            <textarea
              id="post-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={1000}
              className={INPUT_CLASS}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className={BTN_SECONDARY}>
              ยกเลิก
            </button>
            <button type="submit" className={BTN_PRIMARY}>
              บันทึก
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
