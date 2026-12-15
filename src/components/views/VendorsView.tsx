import React, { useMemo, useState } from 'react';
import { CheckSquare, Edit3, Phone, Plus, Square, Trash2 } from 'lucide-react';
import {
  BUDGET_CATEGORIES,
  BudgetCategory,
  VendorBookingStatus,
  VendorItem,
  VendorQuestion,
} from '../../types/wedding';
import { VENDOR_QUESTIONS_BY_CATEGORY } from '../../data/thaiTemplates';
import { formatBaht, generateSecureId, sanitizeUrl } from '../../utils/thaiFormat';
import {
  BTN_GHOST_DANGER,
  BTN_PRIMARY,
  BTN_SECONDARY,
  EmptyState,
  INPUT_CLASS,
  LABEL_CLASS,
  ModalDialog,
  PageHeader,
} from '../ui/CommonUI';

const BOOKING_LABEL: Record<VendorBookingStatus, string> = {
  researching: 'กำลังหาข้อมูล',
  contacted: 'ติดต่อแล้ว',
  quoted: 'ได้ใบเสนอราคา',
  booked: 'จองแล้ว',
  declined: 'ไม่เลือก',
};

export function VendorsView({
  vendors,
  canEdit,
  onSaveVendor,
  onDeleteVendor,
}: {
  vendors: VendorItem[];
  canEdit: boolean;
  onSaveVendor: (
    id: string | null,
    data: Omit<VendorItem, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteVendor: (id: string) => Promise<void>;
}) {
  const [viewMode, setViewMode] = useState<'directory' | 'compare'>('directory');
  const [catFilter, setCatFilter] = useState<'all' | BudgetCategory>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<VendorItem | null>(null);

  // Form
  const [category, setCategory] = useState<BudgetCategory>('สถานที่');
  const [name, setName] = useState('');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [lineId, setLineId] = useState('');
  const [quoteAmount, setQuoteAmount] = useState('0');
  const [depositAmount, setDepositAmount] = useState('0');
  const [bookingStatus, setBookingStatus] = useState<VendorBookingStatus>('researching');
  const [contractUrl, setContractUrl] = useState('');
  const [cancellationPolicy, setCancellationPolicy] = useState('');
  const [packageDetails, setPackageDetails] = useState('');
  const [pros, setPros] = useState('');
  const [cons, setCons] = useState('');
  const [questions, setQuestions] = useState<VendorQuestion[]>([]);
  const [notes, setNotes] = useState('');
  const [newQuestion, setNewQuestion] = useState('');

  const filtered = useMemo(() => {
    if (catFilter === 'all') return vendors;
    return vendors.filter((v) => v.category === catFilter);
  }, [vendors, catFilter]);

  const loadTemplateQuestions = (cat: BudgetCategory) => {
    const tpls = VENDOR_QUESTIONS_BY_CATEGORY[cat] ?? [];
    setQuestions(
      tpls.map((q) => ({
        id: generateSecureId(8),
        question: q,
        answer: '',
        asked: false,
      }))
    );
  };

  const openAdd = () => {
    const initialCat = catFilter === 'all' ? 'สถานที่' : catFilter;
    setEditing(null);
    setCategory(initialCat);
    setName('');
    setContactName('');
    setPhone('');
    setLineId('');
    setQuoteAmount('0');
    setDepositAmount('0');
    setBookingStatus('researching');
    setContractUrl('');
    setCancellationPolicy('');
    setPackageDetails('');
    setPros('');
    setCons('');
    setNotes('');
    loadTemplateQuestions(initialCat);
    setModalOpen(true);
  };

  const openEdit = (v: VendorItem) => {
    setEditing(v);
    setCategory(v.category);
    setName(v.name);
    setContactName(v.contactName);
    setPhone(v.phone);
    setLineId(v.lineId);
    setQuoteAmount(String(v.quoteAmount));
    setDepositAmount(String(v.depositAmount));
    setBookingStatus(v.bookingStatus);
    setContractUrl(v.contractUrl || '');
    setCancellationPolicy(v.cancellationPolicy || '');
    setPackageDetails(v.packageDetails);
    setPros(v.pros);
    setCons(v.cons);
    setQuestions(v.questions);
    setNotes(v.notes);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await onSaveVendor(editing?.id ?? null, {
      category,
      name: name.trim().slice(0, 160),
      contactName: contactName.trim().slice(0, 120),
      phone: phone.trim().slice(0, 40),
      lineId: lineId.trim().slice(0, 80),
      quoteAmount: Math.max(0, Number(quoteAmount) || 0),
      depositAmount: Math.max(0, Number(depositAmount) || 0),
      bookingStatus,
      contractUrl: sanitizeUrl(contractUrl),
      cancellationPolicy: cancellationPolicy.trim().slice(0, 600),
      packageDetails: packageDetails.trim().slice(0, 1500),
      pros: pros.trim().slice(0, 600),
      cons: cons.trim().slice(0, 600),
      questions: questions.slice(0, 30),
      notes: notes.trim().slice(0, 1500),
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="ผู้ให้บริการและร้านค้า"
        subtitle="เก็บข้อมูลติดต่อ ใบเสนอราคา สถานะการจอง ตารางเปรียบเทียบ และคำถามที่ควรถามก่อนเซ็นสัญญา"
        action={
          <div className="flex items-center gap-2">
            <div className="flex p-1 bg-[#F3EDE3] rounded-xl">
              <button
                type="button"
                onClick={() => setViewMode('directory')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                  viewMode === 'directory' ? 'bg-white text-[#2C2623] shadow-sm' : 'text-[#6B6058]'
                }`}
              >
                รายชื่อร้าน
              </button>
              <button
                type="button"
                onClick={() => setViewMode('compare')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                  viewMode === 'compare' ? 'bg-white text-[#2C2623] shadow-sm' : 'text-[#6B6058]'
                }`}
              >
                ตารางเปรียบเทียบ
              </button>
            </div>
            {canEdit && (
              <button type="button" onClick={openAdd} className={BTN_PRIMARY}>
                <Plus className="w-4 h-4" aria-hidden="true" />
                เพิ่มผู้ให้บริการ
              </button>
            )}
          </div>
        }
      />

      {/* Category Filter */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setCatFilter('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap min-h-[36px] ${
            catFilter === 'all' ? 'bg-[#2C2623] text-white' : 'bg-white border border-[#E6DDD1] text-[#5C534C]'
          }`}
        >
          ทุกหมวด ({vendors.length})
        </button>
        {BUDGET_CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCatFilter(c)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap min-h-[36px] ${
              catFilter === c ? 'bg-[#964B5B] text-white' : 'bg-white border border-[#E6DDD1] text-[#5C534C]'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="ยังไม่มีข้อมูลผู้ให้บริการ"
          description="เพิ่มสถานที่ ช่างภาพ ช่างแต่งหน้า ทีมตกแต่ง หรือวงดนตรี พร้อมรายการคำถามมาตรฐานที่ควรถามแต่ละหมวด"
          actionLabel={canEdit ? 'เพิ่มผู้ให้บริการแรก' : undefined}
          onAction={canEdit ? openAdd : undefined}
        />
      ) : viewMode === 'compare' ? (
        /* Comparison Table */
        <div className="bg-white border border-[#E6DDD1] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EFE9DF] bg-[#FAF7F2] text-xs font-medium text-[#6B6058]">
                  <th className="py-3.5 px-4">ผู้ให้บริการ / หมวด</th>
                  <th className="py-3.5 px-4">สถานะ</th>
                  <th className="py-3.5 px-4 text-right">ใบเสนอราคา</th>
                  <th className="py-3.5 px-4 text-right">มัดจำ</th>
                  <th className="py-3.5 px-4">รายละเอียดแพ็กเกจ / สัญญา</th>
                  <th className="py-3.5 px-4">เงื่อนไขยกเลิก / จุดเด่น</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9DF] text-sm align-top">
                {filtered.map((v) => (
                  <tr key={v.id} className="hover:bg-[#FAF7F2]/50">
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-[#2C2623]">{v.name}</p>
                      <p className="text-xs text-[#6B6058]">{v.category}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium">
                      <span className={v.bookingStatus === 'booked' ? 'text-[#5F7A61]' : 'text-[#6B6058]'}>
                        {BOOKING_LABEL[v.bookingStatus]}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums font-medium">{formatBaht(v.quoteAmount)}</td>
                    <td className="py-3.5 px-4 text-right tabular-nums text-[#6B6058]">{formatBaht(v.depositAmount)}</td>
                    <td className="py-3.5 px-4 text-xs text-[#5C534C] max-w-xs space-y-1">
                      <p>{v.packageDetails || '-'}</p>
                      {v.contractUrl && (
                        <a
                          href={v.contractUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-block text-[#964B5B] underline"
                        >
                          เปิดไฟล์สัญญา
                        </a>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs max-w-xs space-y-1">
                      {v.cancellationPolicy && <p className="text-[#92400E]">ยกเลิก: {v.cancellationPolicy}</p>}
                      {v.pros && <p className="text-[#2F4F32]">+ {v.pros}</p>}
                      {v.cons && <p className="text-[#991B1B]">- {v.cons}</p>}
                      {!v.cancellationPolicy && !v.pros && !v.cons && <span className="text-[#9E9287]">-</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Directory Cards */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((v) => {
            const askedCount = v.questions.filter((q) => q.asked).length;
            return (
              <article key={v.id} className="bg-white border border-[#E6DDD1] rounded-2xl p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#6B6058]">
                        {v.category} ·{' '}
                        <span className={v.bookingStatus === 'booked' ? 'text-[#5F7A61] font-semibold' : ''}>
                          {BOOKING_LABEL[v.bookingStatus]}
                        </span>
                      </p>
                      <h2 className="font-serif text-lg font-semibold text-[#2C2623] mt-0.5">{v.name}</h2>
                    </div>
                    {canEdit && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(v)}
                          aria-label={`แก้ไขผู้ให้บริการ ${v.name}`}
                          className="p-2 rounded-lg text-[#6B6058] hover:bg-[#F3EDE3]"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteVendor(v.id)}
                          aria-label={`ลบผู้ให้บริการ ${v.name}`}
                          className="p-2 rounded-lg text-[#991B1B] hover:bg-[#FEF2F2]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-3 py-3 border-y border-[#EFE9DF] text-sm">
                    <div>
                      <p className="text-xs text-[#6B6058]">ใบเสนอราคา</p>
                      <p className="font-semibold text-[#2C2623] tabular-nums">{formatBaht(v.quoteAmount)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-[#6B6058]">มัดจำ</p>
                      <p className="font-semibold text-[#964B5B] tabular-nums">{formatBaht(v.depositAmount)}</p>
                    </div>
                  </div>

                  <div className="mt-3 space-y-1 text-xs text-[#5C534C]">
                    {v.contactName && <p>ผู้ติดต่อ: {v.contactName}</p>}
                    {v.phone && (
                      <p className="inline-flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-[#5F7A61]" aria-hidden="true" />
                        <a href={`tel:${v.phone}`} className="underline">{v.phone}</a>
                        {v.lineId ? ` · LINE: ${v.lineId}` : ''}
                      </p>
                    )}
                    {!v.phone && v.lineId && <p>LINE: {v.lineId}</p>}
                    {v.cancellationPolicy && (
                      <p className="text-[#92400E]">เงื่อนไขยกเลิก: {v.cancellationPolicy}</p>
                    )}
                    {v.contractUrl && (
                      <a
                        href={v.contractUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block text-[#964B5B] underline font-medium"
                      >
                        เปิดลิงก์สัญญา
                      </a>
                    )}
                    {v.packageDetails && <p className="pt-1 text-[#6B6058] line-clamp-2">{v.packageDetails}</p>}
                  </div>
                </div>

                <div className="pt-3 border-t border-[#EFE9DF] flex items-center justify-between text-xs text-[#6B6058]">
                  <span>คำถามที่ถามแล้ว {askedCount}/{v.questions.length} ข้อ</span>
                  {canEdit && (
                    <button type="button" onClick={() => openEdit(v)} className="text-[#964B5B] font-medium hover:underline">
                      ดูคำถามและรายละเอียด
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add/Edit Vendor Modal */}
      <ModalDialog
        open={modalOpen}
        title={editing ? 'รายละเอียดและคำถามผู้ให้บริการ' : 'เพิ่มผู้ให้บริการใหม่'}
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="vnd-cat" className={LABEL_CLASS}>หมวดหมู่</label>
              <select
                id="vnd-cat"
                value={category}
                onChange={(e) => {
                  const nextCat = e.target.value as BudgetCategory;
                  setCategory(nextCat);
                  if (!editing) loadTemplateQuestions(nextCat);
                }}
                className={INPUT_CLASS}
              >
                {BUDGET_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="vnd-name" className={LABEL_CLASS}>
                ชื่อร้าน / ผู้ให้บริการ <span className="text-[#964B5B]">*</span>
              </label>
              <input
                id="vnd-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={160}
                required
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="vnd-contact" className={LABEL_CLASS}>ชื่อผู้ติดต่อ</label>
              <input
                id="vnd-contact"
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                maxLength={120}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="vnd-status" className={LABEL_CLASS}>สถานะการจอง</label>
              <select
                id="vnd-status"
                value={bookingStatus}
                onChange={(e) => setBookingStatus(e.target.value as VendorBookingStatus)}
                className={INPUT_CLASS}
              >
                {Object.entries(BOOKING_LABEL).map(([k, lbl]) => (
                  <option key={k} value={k}>{lbl}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="vnd-phone" className={LABEL_CLASS}>เบอร์โทร</label>
              <input
                id="vnd-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={40}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="vnd-line" className={LABEL_CLASS}>LINE ID / ช่องทางติดต่อ</label>
              <input
                id="vnd-line"
                type="text"
                value={lineId}
                onChange={(e) => setLineId(e.target.value)}
                maxLength={80}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="vnd-quote" className={LABEL_CLASS}>ใบเสนอราคา (บาท)</label>
              <input
                id="vnd-quote"
                type="number"
                min={0}
                value={quoteAmount}
                onChange={(e) => setQuoteAmount(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="vnd-deposit" className={LABEL_CLASS}>มัดจำ (บาท)</label>
              <input
                id="vnd-deposit"
                type="number"
                min={0}
                value={depositAmount}
                onChange={(e) => setDepositAmount(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="vnd-contract" className={LABEL_CLASS}>ลิงก์ไฟล์สัญญา (Google Drive / PDF)</label>
              <input
                id="vnd-contract"
                type="url"
                value={contractUrl}
                onChange={(e) => setContractUrl(e.target.value)}
                placeholder="https://..."
                maxLength={600}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="vnd-cancel" className={LABEL_CLASS}>เงื่อนไขการยกเลิก / เลื่อนวัน</label>
              <input
                id="vnd-cancel"
                type="text"
                value={cancellationPolicy}
                onChange={(e) => setCancellationPolicy(e.target.value)}
                placeholder="เช่น เลื่อนวันฟรี 1 ครั้ง แจ้งล่วงหน้า 30 วัน"
                maxLength={600}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label htmlFor="vnd-pkg" className={LABEL_CLASS}>รายละเอียดแพ็กเกจ</label>
            <textarea
              id="vnd-pkg"
              rows={2}
              value={packageDetails}
              onChange={(e) => setPackageDetails(e.target.value)}
              maxLength={1500}
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="vnd-pros" className={LABEL_CLASS}>จุดเด่น</label>
              <input
                id="vnd-pros"
                type="text"
                value={pros}
                onChange={(e) => setPros(e.target.value)}
                maxLength={600}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="vnd-cons" className={LABEL_CLASS}>ข้อควรพิจารณา</label>
              <input
                id="vnd-cons"
                type="text"
                value={cons}
                onChange={(e) => setCons(e.target.value)}
                maxLength={600}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          {/* Checklist of Questions to Ask */}
          <div className="pt-3 border-t border-[#E6DDD1] space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-[#2C2623]">คำถามที่ควรถามผู้ให้บริการ</p>
              <button
                type="button"
                onClick={() => loadTemplateQuestions(category)}
                className="text-xs text-[#964B5B] hover:underline"
              >
                โหลดคำถามแนะนำหมวด{category}
              </button>
            </div>
            <div className="space-y-2">
              {questions.map((q) => (
                <div key={q.id} className="bg-white border border-[#E6DDD1] rounded-xl p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setQuestions((prev) =>
                          prev.map((x) => (x.id === q.id ? { ...x, asked: !x.asked } : x))
                        )
                      }
                      className="flex items-start gap-2 text-left text-xs font-medium text-[#2C2623]"
                    >
                      {q.asked ? (
                        <CheckSquare className="w-4 h-4 text-[#5F7A61] shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-[#B8ABA0] shrink-0" />
                      )}
                      <span>{q.question}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`ลบคำถาม ${q.question}`}
                      onClick={() => setQuestions((prev) => prev.filter((x) => x.id !== q.id))}
                      className="text-[#8C7F75] hover:text-[#991B1B]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={q.answer}
                    onChange={(e) =>
                      setQuestions((prev) =>
                        prev.map((x) => (x.id === q.id ? { ...x, answer: e.target.value.slice(0, 400) } : x))
                      )
                    }
                    placeholder="จดคำตอบที่ได้จากผู้ให้บริการ..."
                    className="w-full rounded-lg border border-[#EFE9DF] bg-[#FAF7F2] px-2.5 py-1.5 text-xs"
                  />
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newQuestion}
                onChange={(e) => setNewQuestion(e.target.value)}
                placeholder="เพิ่มคำถามเพิ่มเติม..."
                aria-label="เพิ่มคำถามผู้ให้บริการ"
                className={INPUT_CLASS}
              />
              <button
                type="button"
                onClick={() => {
                  if (!newQuestion.trim()) return;
                  setQuestions((prev) => [
                    ...prev.slice(0, 29),
                    { id: generateSecureId(8), question: newQuestion.trim().slice(0, 300), answer: '', asked: false },
                  ]);
                  setNewQuestion('');
                }}
                className={BTN_SECONDARY}
              >
                เพิ่ม
              </button>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-between gap-3">
            {editing ? (
              <button
                type="button"
                onClick={async () => {
                  await onDeleteVendor(editing.id);
                  setModalOpen(false);
                }}
                className={BTN_GHOST_DANGER}
              >
                <Trash2 className="w-4 h-4" /> ลบผู้ให้บริการ
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className={BTN_SECONDARY}>
                ยกเลิก
              </button>
              <button type="submit" className={BTN_PRIMARY}>
                บันทึก
              </button>
            </div>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
