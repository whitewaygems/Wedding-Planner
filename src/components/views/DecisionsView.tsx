import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  MessageSquarePlus,
  Pencil,
  Plus,
  Printer,
  Scale,
  Trash2,
} from 'lucide-react';
import {
  BudgetItem,
  DecisionCategory,
  DecisionImpact,
  DecisionItem,
  DecisionOption,
  DecisionStatus,
  HelperItem,
  TaskItem,
} from '../../types/wedding';
import {
  buildFollowUpBudgetFromDecision,
  buildFollowUpTaskFromDecision,
  DECISION_CATEGORIES,
  DECISION_IMPACTS,
  DECISION_STATUS_LABELS,
  summarizeDecisions,
} from '../../utils/weddingUpgradesV3';
import {
  daysUntilDate,
  formatBaht,
  formatThaiDate,
  generateSecureId,
  sanitizeUrl,
  toIsoDate,
} from '../../utils/thaiFormat';
import {
  BTN_GHOST_DANGER,
  BTN_PRIMARY,
  BTN_SECONDARY,
  EmptyState,
  InlineAlert,
  INPUT_CLASS,
  LABEL_CLASS,
  ModalDialog,
  PageHeader,
} from '../ui/CommonUI';

interface DecisionsViewProps {
  decisions: DecisionItem[];
  helpers: HelperItem[];
  canEdit: boolean;
  actorName: string;
  onSaveDecision: (
    itemId: string | null,
    data: Omit<DecisionItem, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteDecision: (itemId: string) => Promise<void>;
  onResolve: (data: {
    decision: DecisionItem;
    task?: Omit<TaskItem, 'id' | 'createdAt' | 'updatedAt'>;
    budget?: Omit<BudgetItem, 'id' | 'createdAt' | 'updatedAt'>;
  }) => Promise<void>;
}

const STATUS_BADGE: Record<DecisionStatus, string> = {
  not_started: 'bg-[#F3EDE3] text-[#5C514B] border-[#DFD5C7]',
  waiting: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
  decided: 'bg-[#EEF3EE] text-[#2F4F32] border-[#C9DBC9]',
  cancelled: 'bg-[#F3F4F6] text-[#6B7280] border-[#E5E7EB]',
};

const EMPTY_FORM: Omit<DecisionItem, 'id' | 'createdAt' | 'updatedAt'> = {
  title: '',
  description: '',
  category: 'สถานที่',
  waitingOn: '',
  owner: 'คู่บ่าวสาว',
  dueDate: '',
  priority: 'medium',
  impacts: [],
  options: [],
  status: 'waiting',
  resolutionSummary: '',
  decidedDate: '',
  decidedBy: '',
  followUpCreatedRef: '',
  updates: [],
};

export function DecisionsView({
  decisions,
  helpers,
  canEdit,
  actorName,
  onSaveDecision,
  onDeleteDecision,
  onResolve,
}: DecisionsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | DecisionStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | DecisionCategory>('all');
  const [waitingFilter, setWaitingFilter] = useState<string>('all');
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null
  );

  // Add/Edit Modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<DecisionItem, 'id' | 'createdAt' | 'updatedAt'>>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  // Resolution Modal
  const [resolvingItem, setResolvingItem] = useState<DecisionItem | null>(null);
  const [resSummary, setResSummary] = useState('');
  const [resDate, setResDate] = useState(toIsoDate(new Date()));
  const [resDecidedBy, setResDecidedBy] = useState('');
  const [resCreateTask, setResCreateTask] = useState(false);
  const [resCreateBudget, setResCreateBudget] = useState(false);
  const [resBudgetCost, setResBudgetCost] = useState(0);
  const [resolvingBusy, setResolvingBusy] = useState(false);

  // Quick update note per card
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  const summary = useMemo(() => summarizeDecisions(decisions), [decisions]);

  const waitingOptions = useMemo(() => {
    const set = new Set<string>();
    for (const d of decisions) {
      if (d.waitingOn.trim()) set.add(d.waitingOn.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'th'));
  }, [decisions]);

  const filtered = useMemo(() => {
    return [...decisions]
      .filter((d) => {
        if (statusFilter !== 'all' && d.status !== statusFilter) return false;
        if (categoryFilter !== 'all' && d.category !== categoryFilter) return false;
        if (waitingFilter !== 'all' && d.waitingOn.trim() !== waitingFilter) return false;
        return true;
      })
      .sort((a, b) => {
        const aOpen = a.status === 'not_started' || a.status === 'waiting' ? 0 : 1;
        const bOpen = b.status === 'not_started' || b.status === 'waiting' ? 0 : 1;
        if (aOpen !== bOpen) return aOpen - bOpen;
        return (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
      });
  }, [decisions, statusFilter, categoryFilter, waitingFilter]);

  const openCreate = () => {
    setFeedback(null);
    setEditingId(null);
    setForm({ ...EMPTY_FORM, owner: actorName || 'คู่บ่าวสาว' });
    setEditorOpen(true);
  };

  const openEdit = (item: DecisionItem) => {
    setFeedback(null);
    setEditingId(item.id);
    setForm({
      title: item.title,
      description: item.description,
      category: item.category,
      waitingOn: item.waitingOn,
      owner: item.owner,
      dueDate: item.dueDate,
      priority: item.priority,
      impacts: [...(item.impacts || [])],
      options: (item.options || []).map((o) => ({ ...o })),
      status: item.status,
      resolutionSummary: item.resolutionSummary || '',
      decidedDate: item.decidedDate || '',
      decidedBy: item.decidedBy || '',
      followUpCreatedRef: item.followUpCreatedRef || '',
      updates: [...(item.updates || [])],
    });
    setEditorOpen(true);
  };

  const toggleImpact = (impact: DecisionImpact) => {
    setForm((prev) => ({
      ...prev,
      impacts: prev.impacts.includes(impact)
        ? prev.impacts.filter((i) => i !== impact)
        : [...prev.impacts, impact],
    }));
  };

  const addOptionRow = () => {
    if (form.options.length >= 10) return;
    setForm((prev) => ({
      ...prev,
      options: [
        ...prev.options,
        { id: generateSecureId(8), name: '', pros: '', cons: '', estimatedCost: 0, link: '' },
      ],
    }));
  };

  const updateOption = (idx: number, patch: Partial<DecisionOption>) => {
    setForm((prev) => ({
      ...prev,
      options: prev.options.map((o, i) => (i === idx ? { ...o, ...patch } : o)),
    }));
  };

  const removeOption = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      options: prev.options.filter((_, i) => i !== idx),
    }));
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    if (form.status === 'decided' && !form.resolutionSummary.trim()) {
      setFeedback({ tone: 'error', text: 'เมื่อตั้งสถานะเป็น "ตัดสินใจแล้ว" กรุณาระบุข้อสรุปด้วย' });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const cleanOptions = form.options
        .filter((o) => o.name.trim())
        .map((o) => ({
          ...o,
          name: o.name.trim().slice(0, 120),
          pros: o.pros.trim().slice(0, 300),
          cons: o.cons.trim().slice(0, 300),
          estimatedCost: Math.max(0, Math.round(Number(o.estimatedCost) || 0)),
          link: sanitizeUrl(o.link),
        }));

      await onSaveDecision(editingId, {
        ...form,
        title: form.title.trim().slice(0, 200),
        description: form.description.trim().slice(0, 1500),
        waitingOn: form.waitingOn.trim().slice(0, 120),
        owner: form.owner.trim().slice(0, 120),
        resolutionSummary: form.resolutionSummary.trim().slice(0, 1000),
        decidedBy: form.decidedBy.trim().slice(0, 120),
        options: cleanOptions,
      });
      setEditorOpen(false);
      setFeedback({
        tone: 'success',
        text: editingId ? 'บันทึกการแก้ไขเรื่องรอตัดสินใจแล้ว' : 'เพิ่มเรื่องที่ยังไม่ตัดสินใจแล้ว',
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลได้',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAddActivityNote = async (item: DecisionItem) => {
    const text = (noteDrafts[item.id] || '').trim();
    if (!text) return;
    try {
      const prefix = actorName ? `${actorName}: ` : '';
      const nextUpdates = [
        ...(item.updates || []),
        {
          id: generateSecureId(8),
          date: toIsoDate(new Date()),
          note: `${prefix}${text}`.slice(0, 400),
        },
      ].slice(-30);
      await onSaveDecision(item.id, {
        title: item.title,
        description: item.description,
        category: item.category,
        waitingOn: item.waitingOn,
        owner: item.owner,
        dueDate: item.dueDate,
        priority: item.priority,
        impacts: item.impacts || [],
        options: item.options || [],
        status: item.status,
        resolutionSummary: item.resolutionSummary || '',
        decidedDate: item.decidedDate || '',
        decidedBy: item.decidedBy || '',
        followUpCreatedRef: item.followUpCreatedRef || '',
        updates: nextUpdates,
      });
      setNoteDrafts((prev) => ({ ...prev, [item.id]: '' }));
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'ไม่สามารถเพิ่มบันทึกความคืบหน้าได้',
      });
    }
  };

  const openResolveModal = (item: DecisionItem) => {
    setFeedback(null);
    setResolvingItem(item);
    setResSummary(item.resolutionSummary || '');
    setResDate(item.decidedDate || toIsoDate(new Date()));
    setResDecidedBy(item.decidedBy || actorName || 'คู่บ่าวสาว');
    setResCreateTask(false);
    setResCreateBudget(false);
    const firstCost = item.options?.[0]?.estimatedCost || 0;
    setResBudgetCost(firstCost);
  };

  const handleConfirmResolve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvingItem || !resSummary.trim()) return;
    setResolvingBusy(true);
    setFeedback(null);
    try {
      const followUpTags: string[] = [];
      if (resCreateTask) followUpTags.push('checklist');
      if (resCreateBudget) followUpTags.push('budget');

      const updatedDecision: Omit<DecisionItem, 'id' | 'createdAt' | 'updatedAt'> = {
        title: resolvingItem.title,
        description: resolvingItem.description,
        category: resolvingItem.category,
        waitingOn: resolvingItem.waitingOn,
        owner: resolvingItem.owner,
        dueDate: resolvingItem.dueDate,
        priority: resolvingItem.priority,
        impacts: resolvingItem.impacts || [],
        options: resolvingItem.options || [],
        status: 'decided',
        resolutionSummary: resSummary.trim().slice(0, 1000),
        decidedDate: resDate,
        decidedBy: resDecidedBy.trim().slice(0, 120),
        followUpCreatedRef: [...new Set([...(resolvingItem.followUpCreatedRef || '').split(','), ...followUpTags].filter(Boolean))].join(','),
        updates: resolvingItem.updates || [],
      };

      const fullDecision: DecisionItem = { id: resolvingItem.id, ...updatedDecision };
      await onResolve({
        decision: fullDecision,
        task: resCreateTask ? buildFollowUpTaskFromDecision(fullDecision) : undefined,
        budget: resCreateBudget ? buildFollowUpBudgetFromDecision(fullDecision, resBudgetCost) : undefined,
      });
      const followUps = [resCreateTask && 'เช็กลิสต์', resCreateBudget && 'งบประมาณ'].filter(Boolean);

      setResolvingItem(null);
      setFeedback({
        tone: 'success',
        text:
          followUps.length > 0
            ? `บันทึกข้อสรุปเรียบร้อยแล้ว และเพิ่มรายการติดตามลงใน${followUps.join('และ')}ตามที่คุณเลือก`
            : 'บันทึกข้อสรุปการตัดสินใจเรียบร้อยแล้ว',
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อสรุปได้',
      });
    } finally {
      setResolvingBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="เรื่องที่ยังไม่ตัดสินใจ"
        subtitle="รวบรวมหัวข้อที่รอคำตอบจากผู้ใหญ่หรือร้านค้า เปรียบเทียบตัวเลือก และบันทึกข้อสรุปชัดเจน"
        action={
          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className={BTN_SECONDARY}
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              พิมพ์สรุปคุยผู้ใหญ่
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={openCreate}
                className={BTN_PRIMARY}
                data-testid="add-decision-btn"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                เพิ่มหัวข้อ
              </button>
            )}
          </div>
        }
      />

      {feedback && (
        <InlineAlert
          tone={feedback.tone}
          message={feedback.text}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* Summary Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-[#E6DDD1] p-4">
          <p className="text-xs text-[#6B6058]">ยังไม่ตัดสินใจ</p>
          <p className="mt-1 text-2xl font-semibold text-[#2C2623]">{summary.openCount}</p>
        </div>
        <div className="bg-white rounded-2xl border border-[#E6DDD1] p-4">
          <p className="text-xs text-[#6B6058]">รอคำตอบ</p>
          <p className="mt-1 text-2xl font-semibold text-[#92400E]">{summary.waitingCount}</p>
        </div>
        <div className="bg-white rounded-2xl border border-[#E6DDD1] p-4">
          <p className="text-xs text-[#6B6058]">เลยกำหนด / ใกล้ครบ (≤ 7 วัน)</p>
          <p className="mt-1 text-2xl font-semibold text-[#991B1B]">
            {summary.overdueCount + summary.dueSoonCount}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-[#E6DDD1] p-4">
          <p className="text-xs text-[#6B6058]">ตัดสินใจแล้ว</p>
          <p className="mt-1 text-2xl font-semibold text-[#2F4F32]">{summary.decidedCount}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-[#E6DDD1] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 no-print">
        <div>
          <label htmlFor="dec-status-filter" className={LABEL_CLASS}>
            สถานะ
          </label>
          <select
            id="dec-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | DecisionStatus)}
            className={INPUT_CLASS}
          >
            <option value="all">ทุกสถานะ</option>
            {(Object.keys(DECISION_STATUS_LABELS) as DecisionStatus[]).map((st) => (
              <option key={st} value={st}>
                {DECISION_STATUS_LABELS[st]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="dec-cat-filter" className={LABEL_CLASS}>
            หมวดหมู่
          </label>
          <select
            id="dec-cat-filter"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | DecisionCategory)}
            className={INPUT_CLASS}
          >
            <option value="all">ทุกหมวด</option>
            {DECISION_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="dec-wait-filter" className={LABEL_CLASS}>
            รอคำตอบจาก
          </label>
          <select
            id="dec-wait-filter"
            value={waitingFilter}
            onChange={(e) => setWaitingFilter(e.target.value)}
            className={INPUT_CLASS}
          >
            <option value="all">ทุกคน</option>
            {waitingOptions.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Decision Cards */}
      {filtered.length === 0 ? (
        <EmptyState
          title="ยังไม่มีหัวข้อรอตัดสินใจ"
          description="เพิ่มเรื่องที่ต้องรอปรึกษาผู้ใหญ่ รอใบเสนอราคา หรือเปรียบเทียบตัวเลือก เพื่อให้ไม่ตกหล่น"
          actionLabel={canEdit ? 'เพิ่มหัวข้อแรก' : undefined}
          onAction={canEdit ? openCreate : undefined}
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => {
            const isOpen = item.status === 'not_started' || item.status === 'waiting';
            const diffDays = item.dueDate ? daysUntilDate(item.dueDate) : null;
            const isOverdue = isOpen && diffDays !== null && diffDays < 0;
            const isDueSoon = isOpen && diffDays !== null && diffDays >= 0 && diffDays <= 7;

            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-[#E6DDD1] p-5 space-y-4"
              >
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-lg border text-xs font-semibold ${
                          STATUS_BADGE[item.status]
                        }`}
                      >
                        {DECISION_STATUS_LABELS[item.status]}
                      </span>
                      <span className="text-xs px-2.5 py-0.5 rounded-lg bg-[#FAF7F2] border border-[#E6DDD1] text-[#6B6058]">
                        {item.category}
                      </span>
                      {isOverdue && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-lg bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]">
                          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                          เลยกำหนด {Math.abs(diffDays || 0)} วัน
                        </span>
                      )}
                      {isDueSoon && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-lg bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          ครบกำหนดใน {diffDays} วัน
                        </span>
                      )}
                    </div>
                    <h3 className="font-serif text-lg font-semibold text-[#2C2623]">
                      {item.title}
                    </h3>
                    {item.description && (
                      <p className="text-sm text-[#5C514B] leading-relaxed">{item.description}</p>
                    )}
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#6B6058] pt-1">
                      {item.waitingOn && (
                        <span>
                          รอคำตอบจาก: <strong className="text-[#2C2623]">{item.waitingOn}</strong>
                        </span>
                      )}
                      {item.owner && (
                        <span>
                          ผู้ติดตาม: <strong className="text-[#2C2623]">{item.owner}</strong>
                        </span>
                      )}
                      {item.dueDate && (
                        <span>
                          กำหนดตัดสินใจ:{' '}
                          <strong className="text-[#2C2623]">{formatThaiDate(item.dueDate)}</strong>
                        </span>
                      )}
                      {item.impacts && item.impacts.length > 0 && (
                        <span>
                          กระทบ: <strong className="text-[#964B5B]">{item.impacts.join(', ')}</strong>
                        </span>
                      )}
                    </div>
                  </div>

                  {canEdit && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
                      {item.status !== 'decided' && (
                        <button
                          type="button"
                          onClick={() => openResolveModal(item)}
                          className={BTN_PRIMARY}
                        >
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          บันทึกข้อสรุป
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        className={BTN_SECONDARY}
                        aria-label={`แก้ไข ${item.title}`}
                      >
                        <Pencil className="w-4 h-4" aria-hidden="true" />
                        แก้ไข
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteDecision(item.id)}
                        className={BTN_GHOST_DANGER}
                        aria-label={`ลบ ${item.title}`}
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Options Comparison */}
                {item.options && item.options.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[#6B6058] flex items-center gap-1.5">
                      <Scale className="w-3.5 h-3.5 text-[#964B5B]" aria-hidden="true" />
                      เปรียบเทียบตัวเลือก ({item.options.length})
                    </p>
                    <div className="overflow-x-auto rounded-xl border border-[#EDE6DC]">
                      <table className="w-full text-xs sm:text-sm">
                        <thead className="bg-[#FAF7F2] text-[#6B6058] text-xs">
                          <tr>
                            <th className="text-left px-3 py-2 font-medium">ตัวเลือก</th>
                            <th className="text-left px-3 py-2 font-medium">ข้อดี</th>
                            <th className="text-left px-3 py-2 font-medium">ข้อเสีย / ข้อควรระวัง</th>
                            <th className="text-right px-3 py-2 font-medium">ราคาประมาณ</th>
                            <th className="text-right px-3 py-2 font-medium no-print">ลิงก์</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EDE6DC]">
                          {item.options.map((opt) => (
                            <tr key={opt.id}>
                              <td className="px-3 py-2 font-medium text-[#2C2623]">{opt.name}</td>
                              <td className="px-3 py-2 text-[#2F4F32]">{opt.pros || '—'}</td>
                              <td className="px-3 py-2 text-[#991B1B]">{opt.cons || '—'}</td>
                              <td className="px-3 py-2 text-right font-medium text-[#2C2623]">
                                {opt.estimatedCost > 0 ? formatBaht(opt.estimatedCost) : '—'}
                              </td>
                              <td className="px-3 py-2 text-right no-print">
                                {opt.link ? (
                                  <a
                                    href={opt.link}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[#964B5B] hover:underline"
                                  >
                                    เปิดดู
                                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                                  </a>
                                ) : (
                                  '—'
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Resolution Box */}
                {item.status === 'decided' && item.resolutionSummary && (
                  <div className="rounded-xl border border-[#C9DBC9] bg-[#EEF3EE] p-3.5 text-sm text-[#2F4F32] space-y-1">
                    <p className="font-semibold">ข้อสรุป: {item.resolutionSummary}</p>
                    <p className="text-xs opacity-90">
                      ตัดสินใจเมื่อ {formatThaiDate(item.decidedDate)}
                      {item.decidedBy ? ` · โดย ${item.decidedBy}` : ''}
                    </p>
                  </div>
                )}

                {/* Activity Updates Timeline */}
                <div className="border-t border-[#EDE6DC] pt-3 space-y-2">
                  <p className="text-xs font-semibold text-[#6B6058]">
                    ความคืบหน้า ({(item.updates || []).length})
                  </p>
                  {(item.updates || []).length > 0 && (
                    <ul className="space-y-1.5 text-xs text-[#5C514B]">
                      {item.updates.map((u) => (
                        <li
                          key={u.id}
                          className="bg-[#FAF7F2] rounded-lg px-3 py-2 border border-[#EDE6DC]"
                        >
                          <span className="font-medium text-[#2C2623]">
                            {formatThaiDate(u.date)}
                          </span>
                          : {u.note}
                        </li>
                      ))}
                    </ul>
                  )}

                  {canEdit && (
                    <div className="flex flex-col sm:flex-row gap-2 no-print">
                      <input
                        type="text"
                        value={noteDrafts[item.id] || ''}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        placeholder="เพิ่มบันทึกความคืบหน้า เช่น โทรถามแม่แล้ว รอคำตอบวันอาทิตย์..."
                        className={INPUT_CLASS}
                      />
                      <button
                        type="button"
                        onClick={() => handleAddActivityNote(item)}
                        disabled={!(noteDrafts[item.id] || '').trim()}
                        className={BTN_SECONDARY}
                      >
                        <MessageSquarePlus className="w-4 h-4" aria-hidden="true" />
                        บันทึกความคืบหน้า
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Decision Modal */}
      <ModalDialog
        open={editorOpen}
        title={editingId ? 'แก้ไขเรื่องรอตัดสินใจ' : 'เพิ่มเรื่องที่ยังไม่ตัดสินใจ'}
        onClose={() => !saving && setEditorOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmitForm} className="space-y-4">
            {feedback?.tone === 'error' && <InlineAlert tone="error" message={feedback.text} />}
          <div>
            <label htmlFor="dec-title" className={LABEL_CLASS}>
              หัวข้อที่ต้องตัดสินใจ *
            </label>
            <input
              id="dec-title"
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="เช่น เลือกโต๊ะจีนหรือค็อกเทล, จำนวนสินสอดที่ผู้ใหญ่เห็นชอบ"
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="dec-cat" className={LABEL_CLASS}>
                หมวดหมู่
              </label>
              <select
                id="dec-cat"
                value={form.category}
                onChange={(e) =>
                  setForm((f) => ({ ...f, category: e.target.value as DecisionCategory }))
                }
                className={INPUT_CLASS}
              >
                {DECISION_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="dec-status" className={LABEL_CLASS}>
                สถานะ
              </label>
              <select
                id="dec-status"
                value={form.status}
                onChange={(e) =>
                  setForm((f) => ({ ...f, status: e.target.value as DecisionStatus }))
                }
                className={INPUT_CLASS}
              >
                {(Object.keys(DECISION_STATUS_LABELS) as DecisionStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {DECISION_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="dec-waiting" className={LABEL_CLASS}>
                รอคำตอบจากใคร
              </label>
              <input
                id="dec-waiting"
                type="text"
                list="decision-helpers-datalist"
                value={form.waitingOn}
                onChange={(e) => setForm((f) => ({ ...f, waitingOn: e.target.value }))}
                placeholder="เช่น คุณแม่เจ้าสาว, ร้านอาหาร, โรงแรม"
                className={INPUT_CLASS}
              />
              <datalist id="decision-helpers-datalist">
                {helpers.map((h) => (
                  <option key={h.id} value={h.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label htmlFor="dec-owner" className={LABEL_CLASS}>
                ผู้ติดตามเรื่อง
              </label>
              <input
                id="dec-owner"
                type="text"
                value={form.owner}
                onChange={(e) => setForm((f) => ({ ...f, owner: e.target.value }))}
                placeholder="คู่บ่าวสาว หรือชื่อผู้ช่วย"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="dec-due" className={LABEL_CLASS}>
                กำหนดที่ต้องตัดสินใจ
              </label>
              <input
                id="dec-due"
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="dec-priority" className={LABEL_CLASS}>
                ระดับความสำคัญ
              </label>
              <select
                id="dec-priority"
                value={form.priority}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    priority: e.target.value as 'high' | 'medium' | 'low',
                  }))
                }
                className={INPUT_CLASS}
              >
                <option value="high">สำคัญมาก</option>
                <option value="medium">ปานกลาง</option>
                <option value="low">ไม่เร่งด่วน</option>
              </select>
            </div>
          </div>

          <div>
            <span className={LABEL_CLASS}>ผลกระทบหากล่าช้า</span>
            <div className="flex flex-wrap gap-2">
              {DECISION_IMPACTS.map((imp) => {
                const active = form.impacts.includes(imp);
                return (
                  <button
                    key={imp}
                    type="button"
                    onClick={() => toggleImpact(imp)}
                    className={`px-3.5 py-2 rounded-xl border text-sm min-h-[44px] transition-colors ${
                      active
                        ? 'bg-[#964B5B] text-white border-[#964B5B]'
                        : 'bg-white text-[#2C2623] border-[#DDD3C5] hover:bg-[#F3EDE3]'
                    }`}
                  >
                    {imp}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="dec-desc" className={LABEL_CLASS}>
              รายละเอียดเพิ่มเติม
            </label>
            <textarea
              id="dec-desc"
              rows={2}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="บริบท ประเด็นที่ต้องถามผู้ใหญ่ หรือเงื่อนไขที่ต้องคำนึงถึง"
              className={INPUT_CLASS}
            />
          </div>

          {/* Comparable Options */}
          <div className="space-y-2.5 pt-2 border-t border-[#E6DDD1]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#2C2623]">ตัวเลือกเปรียบเทียบ</span>
              <button
                type="button"
                onClick={addOptionRow}
                className={BTN_SECONDARY}
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                เพิ่มตัวเลือก
              </button>
            </div>
            {form.options.map((opt, idx) => (
              <div
                key={opt.id}
                className="rounded-xl border border-[#E6DDD1] bg-white p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#6B6058]">ตัวเลือกที่ {idx + 1}</span>
                  <button
                    type="button"
                    onClick={() => removeOption(idx)}
                    className="text-xs text-[#991B1B] hover:underline min-h-[32px] px-2"
                  >
                    ลบตัวเลือก
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={opt.name}
                    onChange={(e) => updateOption(idx, { name: e.target.value })}
                    placeholder="ชื่อตัวเลือก"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="number"
                    min={0}
                    value={opt.estimatedCost || ''}
                    onChange={(e) =>
                      updateOption(idx, { estimatedCost: Number(e.target.value) || 0 })
                    }
                    placeholder="ราคาประมาณ (บาท)"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={opt.pros}
                    onChange={(e) => updateOption(idx, { pros: e.target.value })}
                    placeholder="ข้อดี"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={opt.cons}
                    onChange={(e) => updateOption(idx, { cons: e.target.value })}
                    placeholder="ข้อเสีย"
                    className={INPUT_CLASS}
                  />
                </div>
                <input
                  type="url"
                  value={opt.link}
                  onChange={(e) => updateOption(idx, { link: e.target.value })}
                  placeholder="ลิงก์อ้างอิง (https://...)"
                  className={INPUT_CLASS}
                />
              </div>
            ))}
          </div>

          {form.status === 'decided' && (
            <div className="rounded-xl border border-[#C9DBC9] bg-[#EEF3EE] p-3.5 space-y-2.5">
              <p className="text-sm font-semibold text-[#2F4F32]">ข้อมูลข้อสรุป (บังคับเมื่อตัดสินใจแล้ว)</p>
              <textarea
                rows={2}
                required
                value={form.resolutionSummary}
                onChange={(e) => setForm((f) => ({ ...f, resolutionSummary: e.target.value }))}
                placeholder="สรุปผลการตัดสินใจ"
                className={INPUT_CLASS}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="date"
                  value={form.decidedDate}
                  onChange={(e) => setForm((f) => ({ ...f, decidedDate: e.target.value }))}
                  className={INPUT_CLASS}
                />
                <input
                  type="text"
                  value={form.decidedBy}
                  onChange={(e) => setForm((f) => ({ ...f, decidedBy: e.target.value }))}
                  placeholder="ผู้ตัดสินใจ"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className={BTN_SECONDARY}
            >
              ยกเลิก
            </button>
            <button type="submit" disabled={saving} className={BTN_PRIMARY}>
              {saving ? 'กำลังบันทึก...' : 'บันทึก'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Resolution Modal with Optional User-Confirmed Follow-up Creation */}
      <ModalDialog
        open={Boolean(resolvingItem)}
        title="บันทึกข้อสรุปการตัดสินใจ"
        onClose={() => !resolvingBusy && setResolvingItem(null)}
        maxWidth="max-w-lg"
      >
        {resolvingItem && (
          <form onSubmit={handleConfirmResolve} className="space-y-4">
            {feedback?.tone === 'error' && <InlineAlert tone="error" message={feedback.text} />}
            <p className="text-sm font-medium text-[#2C2623]">{resolvingItem.title}</p>

            {resolvingItem.options && resolvingItem.options.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-[#6B6058]">เลือกจากตัวเลือกที่เปรียบเทียบไว้ (กดเพื่อเติมอัตโนมัติ):</span>
                <div className="flex flex-wrap gap-2">
                  {resolvingItem.options.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setResSummary(`เลือก: ${opt.name}`);
                        if (opt.estimatedCost > 0) setResBudgetCost(opt.estimatedCost);
                      }}
                      className="text-xs px-3 py-2 rounded-xl border border-[#DDD3C5] bg-white hover:bg-[#F3EDE3] text-[#2C2623] min-h-[38px]"
                    >
                      {opt.name}
                      {opt.estimatedCost > 0 ? ` (${formatBaht(opt.estimatedCost)})` : ''}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label htmlFor="res-summary" className={LABEL_CLASS}>
                ข้อสรุปที่ได้ *
              </label>
              <textarea
                id="res-summary"
                rows={3}
                required
                value={resSummary}
                onChange={(e) => setResSummary(e.target.value)}
                placeholder="ระบุข้อสรุปและเงื่อนไขที่ตกลงกัน"
                className={INPUT_CLASS}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="res-date" className={LABEL_CLASS}>
                  วันที่ตัดสินใจ
                </label>
                <input
                  id="res-date"
                  type="date"
                  value={resDate}
                  onChange={(e) => setResDate(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="res-by" className={LABEL_CLASS}>
                  ผู้ตัดสินใจ
                </label>
                <input
                  id="res-by"
                  type="text"
                  value={resDecidedBy}
                  onChange={(e) => setResDecidedBy(e.target.value)}
                  placeholder="เช่น คู่บ่าวสาวและคุณแม่"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="rounded-xl border border-[#E6DDD1] bg-white p-3.5 space-y-2.5">
              <p className="text-xs font-semibold text-[#6B6058]">
                งานติดตามเพิ่มเติม (เลือกเฉพาะที่ต้องการ · ระบบจะไม่สร้างอัตโนมัติหากไม่ติ๊ก)
              </p>
              <label className="flex items-center gap-2.5 text-sm text-[#2C2623] cursor-pointer min-h-[36px]">
                <input
                  type="checkbox"
                  checked={resCreateTask}
                  disabled={resolvingItem.followUpCreatedRef?.split(',').includes('checklist')}
                  onChange={(e) => setResCreateTask(e.target.checked)}
                  className="w-4 h-4 accent-[#964B5B]"
                />
                <span>สร้างงานติดตามในเช็กลิสต์</span>
              </label>
              <label className="flex items-center gap-2.5 text-sm text-[#2C2623] cursor-pointer min-h-[36px]">
                <input
                  type="checkbox"
                  checked={resCreateBudget}
                  disabled={resolvingItem.followUpCreatedRef?.split(',').includes('budget')}
                  onChange={(e) => setResCreateBudget(e.target.checked)}
                  className="w-4 h-4 accent-[#964B5B]"
                />
                <span>ส่งรายการนี้เข้าหน้างบประมาณ</span>
              </label>
              {resCreateBudget && (
                <div className="pl-6">
                  <label htmlFor="res-budget-cost" className="block text-xs text-[#6B6058] mb-1">
                    ยอดประมาณการที่จะส่งเข้างบ (บาท)
                  </label>
                  <input
                    id="res-budget-cost"
                    max={1000000000}
                    type="number"
                    min={0}
                    value={resBudgetCost}
                    onChange={(e) => setResBudgetCost(Number(e.target.value) || 0)}
                    className={INPUT_CLASS}
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={resolvingBusy}
                onClick={() => setResolvingItem(null)}
                className={BTN_SECONDARY}
              >
                ยกเลิก
              </button>
              <button type="submit" disabled={resolvingBusy} className={BTN_PRIMARY}>
                {resolvingBusy ? 'กำลังบันทึก...' : 'ยืนยันข้อสรุป'}
              </button>
            </div>
          </form>
        )}
      </ModalDialog>
    </div>
  );
}
