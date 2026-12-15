import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileCheck2,
  Plus,
  Printer,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  POST_DOC_CATEGORIES,
  PostDocCategory,
  PostDocItem,
  PostDocOwnerParty,
  PostDocStatus,
  PostWeddingItem,
  WeddingDoc,
} from '../../types/wedding';
import { derivePartyNames } from '../../utils/planningLogic';
import {
  computePostDocProgress,
  generateDefaultPostDocItems,
  POST_DOCS_DISCLAIMER,
} from '../../utils/operationsLogic';
import { downloadCsvFile, formatThaiDate, sanitizeUrl } from '../../utils/thaiFormat';
import {
  BTN_GHOST_DANGER,
  BTN_PRIMARY,
  BTN_SECONDARY,
  INPUT_CLASS,
  LABEL_CLASS,
  ModalDialog,
} from '../ui/CommonUI';

const STATUS_LABEL: Record<PostDocStatus, string> = {
  not_prepared: 'ยังไม่เตรียม',
  prepared: 'เตรียมแล้ว',
  done: 'ดำเนินการเสร็จ',
};

const STATUS_STYLE: Record<PostDocStatus, string> = {
  not_prepared: 'bg-[#F3EDE3] text-[#6B6058] border-[#E6DDD1]',
  prepared: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
  done: 'bg-[#EEF3EE] text-[#2F4F32] border-[#C9DBC9]',
};

export function PostWeddingDocsTab({
  wedding,
  postDocItems,
  registrationItems,
  hiddenCategories,
  canEdit,
  onSavePostDoc,
  onDeletePostDoc,
  onBatchAddPostDocs,
  onUpdateHiddenCategories,
  onNavigateToRegistration,
}: {
  wedding: WeddingDoc;
  postDocItems: PostDocItem[];
  registrationItems: PostWeddingItem[];
  hiddenCategories: string[];
  canEdit: boolean;
  onSavePostDoc: (
    id: string | null,
    data: Omit<PostDocItem, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeletePostDoc: (id: string) => Promise<void>;
  onBatchAddPostDocs: (
    items: Omit<PostDocItem, 'id' | 'createdAt' | 'updatedAt'>[]
  ) => Promise<void>;
  onUpdateHiddenCategories: (hidden: string[]) => Promise<void>;
  onNavigateToRegistration: () => void;
}) {
  const { party1Name, party2Name } = useMemo(() => derivePartyNames(wedding), [wedding]);

  const [statusFilter, setStatusFilter] = useState<'all' | PostDocStatus>('all');
  const [partyFilter, setPartyFilter] = useState<'all' | PostDocOwnerParty>('all');
  const [categoryPanelOpen, setCategoryPanelOpen] = useState(false);
  const [loadingTemplate, setLoadingTemplate] = useState(false);

  // Modal state (STRICTLY NO ID card numbers, NO passport numbers, NO file uploads)
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PostDocItem | null>(null);
  const [category, setCategory] = useState<PostDocCategory>(POST_DOC_CATEGORIES[0]);
  const [title, setTitle] = useState('');
  const [ownerParty, setOwnerParty] = useState<PostDocOwnerParty>('both');
  const [agency, setAgency] = useState('');
  const [requiredDocsText, setRequiredDocsText] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [status, setStatus] = useState<PostDocStatus>('not_prepared');
  const [officialUrl, setOfficialUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const todayIso = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
  }, []);

  const progress = useMemo(
    () => computePostDocProgress(postDocItems, hiddenCategories, todayIso),
    [postDocItems, hiddenCategories, todayIso]
  );

  const overdueIdSet = useMemo(
    () => new Set(progress.overdueItems.map((i) => i.id)),
    [progress.overdueItems]
  );

  const regDoneCount = useMemo(
    () => registrationItems.filter((r) => r.done).length,
    [registrationItems]
  );

  const filteredItems = useMemo(
    () =>
      progress.visibleItems.filter((item) => {
        if (statusFilter !== 'all' && item.status !== statusFilter) return false;
        if (partyFilter !== 'all' && item.ownerParty !== partyFilter) return false;
        return true;
      }),
    [progress.visibleItems, statusFilter, partyFilter]
  );

  const partyLabel = (p: PostDocOwnerParty) => {
    if (p === 'party1') return party1Name;
    if (p === 'party2') return party2Name;
    return 'ทั้งสองฝ่าย';
  };

  const openAdd = (presetCategory?: PostDocCategory) => {
    setEditing(null);
    setCategory(presetCategory || progress.visibleCategories[0] || POST_DOC_CATEGORIES[0]);
    setTitle('');
    setOwnerParty('both');
    setAgency('');
    setRequiredDocsText('');
    setDueDate('');
    setStatus('not_prepared');
    setOfficialUrl('');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (item: PostDocItem) => {
    setEditing(item);
    setCategory(item.category);
    setTitle(item.title);
    setOwnerParty(item.ownerParty);
    setAgency(item.agency || '');
    setRequiredDocsText(item.requiredDocsText || '');
    setDueDate(item.dueDate || '');
    setStatus(item.status);
    setOfficialUrl(item.officialUrl || '');
    setNotes(item.notes || '');
    setModalOpen(true);
  };

  const handleLoadDefaults = async () => {
    setLoadingTemplate(true);
    try {
      await onBatchAddPostDocs(generateDefaultPostDocItems());
    } finally {
      setLoadingTemplate(false);
    }
  };

  const toggleCategoryVisibility = async (cat: PostDocCategory) => {
    const current = new Set(hiddenCategories);
    if (current.has(cat)) {
      current.delete(cat);
    } else {
      current.add(cat);
    }
    await onUpdateHiddenCategories(Array.from(current));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onSavePostDoc(editing?.id ?? null, {
        category,
        title: title.trim().slice(0, 240),
        ownerParty,
        agency: agency.trim().slice(0, 160),
        requiredDocsText: requiredDocsText.trim().slice(0, 500),
        dueDate,
        status,
        officialUrl: officialUrl.trim().slice(0, 500),
        notes: notes.trim().slice(0, 1000),
      });
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (item: PostDocItem, nextStatus: PostDocStatus) => {
    await onSavePostDoc(item.id, {
      category: item.category,
      title: item.title,
      ownerParty: item.ownerParty,
      agency: item.agency,
      requiredDocsText: item.requiredDocsText,
      dueDate: item.dueDate,
      status: nextStatus,
      officialUrl: item.officialUrl,
      notes: item.notes,
    });
  };

  const handleExportCsv = () => {
    downloadCsvFile(
      'เอกสารและธุรการหลังแต่งงาน.csv',
      [
        'หมวดหมู่',
        'รายการ',
        'ผู้ดำเนินการ',
        'หน่วยงาน',
        'เอกสารที่ต้องเตรียม',
        'กำหนดวัน (พ.ศ.)',
        'สถานะ',
        'ลิงก์หน่วยงาน',
        'หมายเหตุ',
      ],
      progress.visibleItems.map((i) => [
        i.category,
        i.title,
        partyLabel(i.ownerParty),
        i.agency || '',
        i.requiredDocsText || '',
        i.dueDate ? formatThaiDate(i.dueDate) : '',
        STATUS_LABEL[i.status],
        i.officialUrl || '',
        i.notes || '',
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="no-print space-y-6">
        {/* Mandatory Disclaimer Banner */}
        <div
          role="note"
          className="flex items-start gap-3 px-5 py-4 rounded-2xl bg-[#FFFBEB] border-2 border-[#F59E0B]/60 text-[#92400E]"
        >
          <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0 text-[#D97706]" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-sm font-semibold">{POST_DOCS_DISCLAIMER}</p>
            <p className="text-xs text-[#78350F] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              เพื่อความปลอดภัยของข้อมูลส่วนบุคคล ระบบนี้เก็บเฉพาะสถานะการเตรียมและบันทึกช่วยจำ ไม่มีช่องเก็บเลขบัตรประชาชน เลขหนังสือเดินทาง หรือการอัปโหลดสำเนาเอกสาร
            </p>
          </div>
        </div>

        {/* Link to RegistrationView (No duplicate registration items) */}
        <section className="bg-white border border-[#E6DDD1] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FDF6F7] text-[#964B5B] flex items-center justify-center shrink-0">
              <Scale className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-serif text-base font-semibold text-[#2C2623]">
                ขั้นตอนการจดทะเบียนสมรส (เชื่อมกับหน้าจดทะเบียนสมรสเดิม)
              </h2>
              <p className="text-xs text-[#6B6058] mt-0.5 tabular-nums">
                ความคืบหน้าหน้าจดทะเบียนสมรสปัจจุบัน: เสร็จแล้ว {regDoneCount} / {registrationItems.length} รายการ (แยกจัดการในหน้าจดทะเบียนเพื่อไม่ให้รายการซ้ำซ้อน)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onNavigateToRegistration}
            className={`${BTN_SECONDARY} shrink-0`}
          >
            เปิดหน้าจดทะเบียนสมรส
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </section>

        {/* Action & Progress Header */}
        <div className="bg-white border border-[#E6DDD1] rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-lg font-semibold text-[#2C2623]">
                ความคืบหน้าเอกสารและธุรการหลังแต่ง
              </h2>
              <p className="text-xs text-[#6B6058] mt-0.5 tabular-nums">
                เสร็จสิ้น {progress.done} จาก {progress.total} รายการ ({progress.percent}%) · เตรียมแล้ว {progress.prepared} · ยังไม่เตรียม {progress.notPrepared}
                {hiddenCategories.length > 0 && ` · ซ่อนอยู่ ${hiddenCategories.length} หมวด`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCategoryPanelOpen((v) => !v)}
                className={BTN_SECONDARY}
              >
                <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
                ซ่อน/แสดงหมวด ({progress.visibleCategories.length}/{POST_DOC_CATEGORIES.length})
              </button>
              <button type="button" onClick={handleExportCsv} className={BTN_SECONDARY}>
                <Download className="w-4 h-4" aria-hidden="true" />
                CSV
              </button>
              <button type="button" onClick={() => window.print()} className={BTN_SECONDARY}>
                <Printer className="w-4 h-4" aria-hidden="true" />
                พิมพ์
              </button>
              {canEdit && (
                <button type="button" onClick={() => openAdd()} className={BTN_PRIMARY}>
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  เพิ่มรายการเอกสาร
                </button>
              )}
            </div>
          </div>

          <div className="w-full h-2.5 bg-[#EFE9DF] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#5F7A61] transition-all duration-300"
              style={{ width: `${progress.percent}%` }}
            />
          </div>

          {/* Overdue Warning */}
          {progress.overdueItems.length > 0 && (
            <div
              role="alert"
              className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 text-xs text-[#991B1B] space-y-1"
            >
              <p className="font-semibold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                มีรายการเลยกำหนดวันแล้ว {progress.overdueItems.length} รายการ
              </p>
              <ul className="list-disc pl-5 space-y-0.5">
                {progress.overdueItems.slice(0, 5).map((item) => (
                  <li key={item.id}>
                    {item.title} ({item.category}) — กำหนด {formatThaiDate(item.dueDate)}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Collapsible Category Show/Hide Panel */}
          {categoryPanelOpen && (
            <div className="pt-4 border-t border-[#EFE9DF] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#2C2623]">
                  เลือกซ่อนหมวดที่ไม่เกี่ยวข้องกับคู่ของคุณ (สามารถเปิดกลับมาได้ตลอดเวลา)
                </p>
                {hiddenCategories.length > 0 && canEdit && (
                  <button
                    type="button"
                    onClick={() => onUpdateHiddenCategories([])}
                    className="text-xs text-[#964B5B] hover:underline"
                  >
                    แสดงครบทุกหมวด
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {POST_DOC_CATEGORIES.map((cat) => {
                  const isHidden = hiddenCategories.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => toggleCategoryVisibility(cat)}
                      className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-left text-xs font-medium transition-colors min-h-[42px] ${
                        isHidden
                          ? 'bg-[#FAF7F2] border-[#E6DDD1] text-[#8C7F75]'
                          : 'bg-[#FDF6F7] border-[#964B5B]/40 text-[#2C2623]'
                      }`}
                    >
                      <span className="truncate">{cat}</span>
                      {isHidden ? (
                        <EyeOff className="w-3.5 h-3.5 shrink-0 text-[#8C7F75]" aria-hidden="true" />
                      ) : (
                        <Eye className="w-3.5 h-3.5 shrink-0 text-[#964B5B]" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Empty State or Filters + Grouped Checklist */}
        {postDocItems.length === 0 ? (
          <div className="bg-white border border-dashed border-[#D8CEC0] rounded-2xl p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#FDF6F7] text-[#964B5B] mx-auto flex items-center justify-center">
              <FileCheck2 className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="max-w-md mx-auto space-y-1">
              <h3 className="font-serif text-lg font-semibold text-[#2C2623]">
                ยังไม่มีรายการเอกสารและธุรการหลังแต่ง
              </h3>
              <p className="text-xs text-[#6B6058] leading-relaxed">
                คุณสามารถโหลดเช็กลิสต์ตั้งต้น 11 หมวดเพื่อนำไปปรับแก้ ลบ หรือซ่อนหมวดที่ไม่ใช้ หรือเริ่มเพิ่มรายการเองทีละข้อได้
              </p>
            </div>
            {canEdit && (
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={loadingTemplate}
                  onClick={handleLoadDefaults}
                  className={BTN_PRIMARY}
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  {loadingTemplate ? 'กำลังสร้าง...' : 'โหลดเช็กลิสต์ตั้งต้น 11 หมวด (แก้ไขได้)'}
                </button>
                <button type="button" onClick={() => openAdd()} className={BTN_SECONDARY}>
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  เพิ่มรายการเอง
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Filters */}
            <div className="flex flex-wrap items-center gap-3">
              <select
                aria-label="กรองตามสถานะเอกสาร"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | PostDocStatus)}
                className="min-h-[40px] rounded-xl border border-[#DDD3C5] bg-white px-3 text-xs text-[#2C2623]"
              >
                <option value="all">ทุกสถานะ</option>
                <option value="not_prepared">ยังไม่เตรียม</option>
                <option value="prepared">เตรียมแล้ว</option>
                <option value="done">ดำเนินการเสร็จ</option>
              </select>

              <select
                aria-label="กรองตามผู้ดำเนินการ"
                value={partyFilter}
                onChange={(e) => setPartyFilter(e.target.value as 'all' | PostDocOwnerParty)}
                className="min-h-[40px] rounded-xl border border-[#DDD3C5] bg-white px-3 text-xs text-[#2C2623]"
              >
                <option value="all">ทุกฝ่าย</option>
                <option value="both">ทั้งสองฝ่าย</option>
                <option value="party1">{party1Name}</option>
                <option value="party2">{party2Name}</option>
              </select>
            </div>

            {/* Grouped by Visible Categories */}
            <div className="space-y-4">
              {progress.visibleCategories.map((cat) => {
                const catItems = filteredItems.filter((i) => i.category === cat);
                const totalInCat = postDocItems.filter((i) => i.category === cat).length;
                if (statusFilter !== 'all' || partyFilter !== 'all') {
                  if (catItems.length === 0) return null;
                }
                return (
                  <section
                    key={cat}
                    className="bg-white border border-[#E6DDD1] rounded-2xl p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#EFE9DF]">
                      <div>
                        <h3 className="font-serif text-base font-semibold text-[#2C2623]">
                          {cat}
                        </h3>
                        <p className="text-xs text-[#8C7F75] tabular-nums">
                          {totalInCat} รายการ
                        </p>
                      </div>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => openAdd(cat)}
                          className={`${BTN_SECONDARY} px-3 min-h-[36px] text-xs`}
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          เพิ่มในหมวดนี้
                        </button>
                      )}
                    </div>

                    {catItems.length === 0 ? (
                      <p className="py-3 text-xs text-[#8C7F75]">ยังไม่มีรายการในหมวดนี้</p>
                    ) : (
                      <ul className="divide-y divide-[#EFE9DF]">
                        {catItems.map((item) => {
                          const isOverdue = overdueIdSet.has(item.id);
                          const safeUrl = sanitizeUrl(item.officialUrl || '');
                          return (
                            <li
                              key={item.id}
                              className="py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                            >
                              <div className="space-y-1.5 min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p
                                    className={`text-sm font-semibold ${
                                      item.status === 'done'
                                        ? 'line-through text-[#8C7F75]'
                                        : 'text-[#2C2623]'
                                    }`}
                                  >
                                    {item.title}
                                  </p>
                                  <span className="px-2 py-0.5 rounded-lg text-[11px] bg-[#FAF7F2] border border-[#E6DDD1] text-[#5C534C]">
                                    {partyLabel(item.ownerParty)}
                                  </span>
                                  {isOverdue && (
                                    <span className="px-2 py-0.5 rounded-lg text-[11px] font-medium bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B]">
                                      เลยกำหนด
                                    </span>
                                  )}
                                </div>

                                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#6B6058]">
                                  {item.agency && <span>หน่วยงาน: {item.agency}</span>}
                                  {item.dueDate && (
                                    <span className={isOverdue ? 'text-[#991B1B] font-medium' : ''}>
                                      กำหนด: {formatThaiDate(item.dueDate)}
                                    </span>
                                  )}
                                  {safeUrl && (
                                    <a
                                      href={safeUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-[#964B5B] hover:underline"
                                    >
                                      ลิงก์หน่วยงาน
                                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                                    </a>
                                  )}
                                </div>

                                {item.requiredDocsText && (
                                  <p className="text-xs text-[#4F4742]">
                                    <span className="font-medium text-[#2C2623]">
                                      เอกสารที่ต้องเตรียม:{' '}
                                    </span>
                                    {item.requiredDocsText}
                                  </p>
                                )}

                                {item.notes && (
                                  <p className="text-xs text-[#6B6058] leading-relaxed">
                                    หมายเหตุ: {item.notes}
                                  </p>
                                )}
                              </div>

                              <div className="flex items-center gap-2 shrink-0 self-start">
                                <select
                                  aria-label={`เปลี่ยนสถานะ ${item.title}`}
                                  disabled={!canEdit}
                                  value={item.status}
                                  onChange={(e) =>
                                    handleQuickStatus(item, e.target.value as PostDocStatus)
                                  }
                                  className={`min-h-[36px] rounded-xl border px-2.5 text-xs font-medium ${STATUS_STYLE[item.status]}`}
                                >
                                  <option value="not_prepared">ยังไม่เตรียม</option>
                                  <option value="prepared">เตรียมแล้ว</option>
                                  <option value="done">ดำเนินการเสร็จ</option>
                                </select>
                                {canEdit && (
                                  <>
                                    <button
                                      type="button"
                                      aria-label={`แก้ไข ${item.title}`}
                                      onClick={() => openEdit(item)}
                                      className="p-2 rounded-lg text-[#6B6058] hover:bg-[#F3EDE3]"
                                    >
                                      <Edit3 className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={`ลบ ${item.title}`}
                                      onClick={() => onDeletePostDoc(item.id)}
                                      className="p-2 rounded-lg text-[#991B1B] hover:bg-[#FEF2F2]"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </section>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Print Sheet (Only Post-Wedding Docs) */}
      <div className="hidden print-only space-y-4">
        <div className="border-b-2 border-[#2C2623] pb-3">
          <h1 className="font-serif text-2xl font-bold">
            เช็กลิสต์เอกสารและธุรการหลังแต่งงาน — {wedding.coupleNames}
          </h1>
          <p className="text-xs mt-1">{POST_DOCS_DISCLAIMER}</p>
        </div>

        <table className="w-full text-xs border-collapse border border-gray-300">
          <thead>
            <tr className="bg-gray-100">
              <th className="border border-gray-300 p-2 text-left">หมวด</th>
              <th className="border border-gray-300 p-2 text-left">รายการ</th>
              <th className="border border-gray-300 p-2 text-left">ผู้ดำเนินการ</th>
              <th className="border border-gray-300 p-2 text-left">หน่วยงาน</th>
              <th className="border border-gray-300 p-2 text-left">เอกสารที่ต้องเตรียม</th>
              <th className="border border-gray-300 p-2 text-left">กำหนดวัน</th>
              <th className="border border-gray-300 p-2 text-left">สถานะ</th>
            </tr>
          </thead>
          <tbody>
            {progress.visibleItems.map((i) => (
              <tr key={i.id}>
                <td className="border border-gray-300 p-2">{i.category}</td>
                <td className="border border-gray-300 p-2">{i.title}</td>
                <td className="border border-gray-300 p-2">{partyLabel(i.ownerParty)}</td>
                <td className="border border-gray-300 p-2">{i.agency || '-'}</td>
                <td className="border border-gray-300 p-2">{i.requiredDocsText || '-'}</td>
                <td className="border border-gray-300 p-2">
                  {i.dueDate ? formatThaiDate(i.dueDate) : '-'}
                </td>
                <td className="border border-gray-300 p-2">{STATUS_LABEL[i.status]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add/Edit Modal — STRICTLY NO ID/Passport Number Inputs or File Uploads */}
      <ModalDialog
        open={modalOpen}
        title={editing ? 'แก้ไขรายการเอกสารหลังแต่ง' : 'เพิ่มรายการเอกสารและธุรการหลังแต่ง'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="postdoc-cat" className={LABEL_CLASS}>
                หมวดหมู่ *
              </label>
              <select
                id="postdoc-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as PostDocCategory)}
                className={INPUT_CLASS}
              >
                {POST_DOC_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="postdoc-party" className={LABEL_CLASS}>
                ผู้ดำเนินการ
              </label>
              <select
                id="postdoc-party"
                value={ownerParty}
                onChange={(e) => setOwnerParty(e.target.value as PostDocOwnerParty)}
                className={INPUT_CLASS}
              >
                <option value="both">ทั้งสองฝ่าย</option>
                <option value="party1">{party1Name}</option>
                <option value="party2">{party2Name}</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="postdoc-title" className={LABEL_CLASS}>
              ชื่อรายการ *
            </label>
            <input
              id="postdoc-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              maxLength={240}
              placeholder="เช่น อัปเดตชื่อผู้รับผลประโยชน์ประกันชีวิต"
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="postdoc-agency" className={LABEL_CLASS}>
                หน่วยงานที่ติดต่อ
              </label>
              <input
                id="postdoc-agency"
                type="text"
                value={agency}
                onChange={(e) => setAgency(e.target.value)}
                maxLength={160}
                placeholder="เช่น สำนักงานเขต / สาขาธนาคาร / HR"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="postdoc-due" className={LABEL_CLASS}>
                กำหนดวันดำเนินการ
              </label>
              <input
                id="postdoc-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label htmlFor="postdoc-docs" className={LABEL_CLASS}>
              รายการเอกสารที่ต้องเตรียม (ข้อความช่วยจำ)
            </label>
            <textarea
              id="postdoc-docs"
              rows={2}
              value={requiredDocsText}
              onChange={(e) => setRequiredDocsText(e.target.value)}
              maxLength={500}
              placeholder="เช่น ใบสำคัญการสมรสตัวจริง ทะเบียนบ้าน (ห้ามกรอกเลขบัตรประชาชนหรือเลขหนังสือเดินทาง)"
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="postdoc-status" className={LABEL_CLASS}>
                สถานะการเตรียม
              </label>
              <select
                id="postdoc-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as PostDocStatus)}
                className={INPUT_CLASS}
              >
                <option value="not_prepared">ยังไม่เตรียม</option>
                <option value="prepared">เตรียมแล้ว</option>
                <option value="done">ดำเนินการเสร็จ</option>
              </select>
            </div>

            <div>
              <label htmlFor="postdoc-url" className={LABEL_CLASS}>
                ลิงก์ข้อมูลหน่วยงาน (ถ้ามี)
              </label>
              <input
                id="postdoc-url"
                type="url"
                value={officialUrl}
                onChange={(e) => setOfficialUrl(e.target.value)}
                maxLength={500}
                placeholder="https://..."
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label htmlFor="postdoc-notes" className={LABEL_CLASS}>
              หมายเหตุ
            </label>
            <textarea
              id="postdoc-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={1000}
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-2">
            {editing ? (
              <button
                type="button"
                onClick={async () => {
                  await onDeletePostDoc(editing.id);
                  setModalOpen(false);
                }}
                className={BTN_GHOST_DANGER}
              >
                <Trash2 className="w-4 h-4" />
                ลบรายการ
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className={BTN_SECONDARY}
              >
                ยกเลิก
              </button>
              <button type="submit" disabled={saving} className={BTN_PRIMARY}>
                {saving ? 'กำลังบันทึก...' : 'บันทึก'}
              </button>
            </div>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
