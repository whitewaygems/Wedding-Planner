import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckSquare, Edit3, Plus, Square, Trash2 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  BUDGET_CATEGORIES,
  BudgetCategory,
  BudgetItem,
  PaymentInstallment,
} from '../../types/wedding';
import { computeBudgetSummary, formatBaht, formatThaiDate, generateSecureId } from '../../utils/thaiFormat';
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

export function BudgetView({
  totalBudget,
  budgetItems,
  canEdit,
  onUpdateTotalBudget,
  onSaveItem,
  onDeleteItem,
}: {
  totalBudget: number;
  budgetItems: BudgetItem[];
  canEdit: boolean;
  onUpdateTotalBudget: (newBudget: number) => Promise<void>;
  onSaveItem: (
    id: string | null,
    data: Omit<BudgetItem, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteItem: (id: string) => Promise<void>;
}) {
  const [catFilter, setCatFilter] = useState<'all' | BudgetCategory>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BudgetItem | null>(null);
  const [editingTotal, setEditingTotal] = useState(false);
  const [totalDraft, setTotalDraft] = useState(String(totalBudget || 0));

  // Form states
  const [category, setCategory] = useState<BudgetCategory>('สถานที่');
  const [title, setTitle] = useState('');
  const [estimatedAmount, setEstimatedAmount] = useState('0');
  const [actualAmount, setActualAmount] = useState('0');
  const [paidAmount, setPaidAmount] = useState('0');
  const [payer, setPayer] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [notes, setNotes] = useState('');
  const [installments, setInstallments] = useState<PaymentInstallment[]>([]);
  const [saving, setSaving] = useState(false);

  const summary = useMemo(
    () => computeBudgetSummary(budgetItems, totalBudget),
    [budgetItems, totalBudget]
  );

  const filteredItems = useMemo(() => {
    if (catFilter === 'all') return budgetItems;
    return budgetItems.filter((item) => item.category === catFilter);
  }, [budgetItems, catFilter]);

  const chartData = useMemo(
    () =>
      summary.byCategory
        .filter((c) => c.estimated > 0 || c.actual > 0)
        .map((c) => ({
          name: c.category,
          งบตั้งไว้: c.estimated,
          ราคาจริง: c.actual,
        })),
    [summary.byCategory]
  );

  const openAdd = () => {
    setEditing(null);
    setCategory(catFilter === 'all' ? 'สถานที่' : catFilter);
    setTitle('');
    setEstimatedAmount('0');
    setActualAmount('0');
    setPaidAmount('0');
    setPayer('');
    setDueDate('');
    setVendorName('');
    setNotes('');
    setInstallments([]);
    setModalOpen(true);
  };

  const openEdit = (item: BudgetItem) => {
    setEditing(item);
    setCategory(item.category);
    setTitle(item.title);
    setEstimatedAmount(String(item.estimatedAmount));
    setActualAmount(String(item.actualAmount));
    setPaidAmount(String(item.paidAmount));
    setPayer(item.payer);
    setDueDate(item.dueDate);
    setVendorName(item.vendorName);
    setNotes(item.notes);
    setInstallments(item.installments);
    setModalOpen(true);
  };

  const addInstallmentRow = () => {
    setInstallments((prev) => [
      ...prev.slice(0, 19),
      {
        id: generateSecureId(8),
        label: prev.length === 0 ? 'มัดจำงวดที่ 1' : `งวดที่ ${prev.length + 1}`,
        amount: 0,
        dueDate: '',
        paid: false,
        payer: payer || '',
      },
    ]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const computedPaid =
        installments.length > 0
          ? installments.reduce((sum, i) => sum + (i.paid ? Math.max(0, Number(i.amount) || 0) : 0), 0)
          : Math.max(0, Number(paidAmount) || 0);

      await onSaveItem(editing?.id ?? null, {
        category,
        title: title.trim().slice(0, 200),
        estimatedAmount: Math.max(0, Number(estimatedAmount) || 0),
        actualAmount: Math.max(0, Number(actualAmount) || 0),
        paidAmount: computedPaid,
        payer: payer.trim().slice(0, 120),
        dueDate,
        vendorName: vendorName.trim().slice(0, 160),
        notes: notes.trim().slice(0, 1000),
        installments,
      });
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const toggleInstallmentPaid = async (item: BudgetItem, instId: string) => {
    if (!canEdit) return;
    const nextInsts = item.installments.map((inst) =>
      inst.id === instId ? { ...inst, paid: !inst.paid } : inst
    );
    const nextPaid = nextInsts.reduce((sum, i) => sum + (i.paid ? i.amount : 0), 0);
    await onSaveItem(item.id, {
      category: item.category,
      title: item.title,
      estimatedAmount: item.estimatedAmount,
      actualAmount: item.actualAmount,
      paidAmount: nextPaid,
      payer: item.payer,
      dueDate: item.dueDate,
      vendorName: item.vendorName,
      notes: item.notes,
      installments: nextInsts,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="งบประมาณและงวดชำระ"
        subtitle="แยก 16 หมวดงานแต่งงาน ครอบคลุมสินสอด ของในพิธี เดินทาง ที่พัก ฮันนีมูน และเงินสำรอง"
        action={
          canEdit && (
            <button type="button" onClick={openAdd} className={BTN_PRIMARY}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              เพิ่มรายการงบ
            </button>
          )
        }
      />

      {/* Over-budget alert */}
      {summary.isOverBudget && (
        <div
          role="alert"
          className="flex items-start gap-3 px-5 py-4 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B]"
        >
          <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
          <div className="text-sm">
            <p className="font-semibold">
              แจ้งเตือนเกินงบประมาณรวม {formatBaht(summary.overBudgetAmount)}
            </p>
            <p className="text-xs text-[#7F1D1D] mt-0.5 tabular-nums">
              งบที่ตั้งไว้ {formatBaht(summary.totalPlanned)} · ราคาจริงรวม {formatBaht(summary.totalActual)} ({summary.usagePercent}%)
            </p>
          </div>
        </div>
      )}

      {/* Top 4 Budget Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E6DDD1] rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#6B6058]">
            <span>งบรวมที่ตั้งไว้</span>
            {canEdit && !editingTotal && (
              <button
                type="button"
                onClick={() => {
                  setTotalDraft(String(totalBudget || 0));
                  setEditingTotal(true);
                }}
                className="text-[#964B5B] hover:underline"
              >
                แก้ไข
              </button>
            )}
          </div>
          {editingTotal ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await onUpdateTotalBudget(Math.max(0, Number(totalDraft) || 0));
                setEditingTotal(false);
              }}
              className="mt-2 flex items-center gap-2"
            >
              <input
                type="number"
                min={0}
                value={totalDraft}
                onChange={(e) => setTotalDraft(e.target.value)}
                aria-label="แก้ไขงบรวมที่ตั้งไว้"
                className={`${INPUT_CLASS} tabular-nums`}
              />
              <button type="submit" className={BTN_PRIMARY}>
                บันทึก
              </button>
            </form>
          ) : (
            <p className="mt-2 font-serif text-2xl font-semibold text-[#2C2623] tabular-nums">
              {formatBaht(summary.totalPlanned)}
            </p>
          )}
          <p className="mt-1 text-xs text-[#6B6058] tabular-nums">
            รวมงบรายหมวด {formatBaht(summary.totalEstimated)}
          </p>
        </div>

        <div className="bg-white border border-[#E6DDD1] rounded-2xl p-5">
          <p className="text-xs text-[#6B6058]">ราคาจริงรวม</p>
          <p className="mt-2 font-serif text-2xl font-semibold text-[#2C2623] tabular-nums">
            {formatBaht(summary.totalActual)}
          </p>
          <p className={`mt-1 text-xs tabular-nums ${summary.isOverBudget ? 'text-[#991B1B] font-medium' : 'text-[#5F7A61]'}`}>
            {summary.totalPlanned > 0
              ? summary.isOverBudget
                ? `เกินงบ ${formatBaht(summary.overBudgetAmount)}`
                : `คงเหลืองบ ${formatBaht(summary.remainingBudget)}`
              : 'กรุณาตั้งงบรวมเพื่อดูคงเหลือ'}
          </p>
        </div>

        <div className="bg-white border border-[#E6DDD1] rounded-2xl p-5">
          <p className="text-xs text-[#6B6058]">จ่ายแล้ว</p>
          <p className="mt-2 font-serif text-2xl font-semibold text-[#5F7A61] tabular-nums">
            {formatBaht(summary.totalPaid)}
          </p>
          <p className="mt-1 text-xs text-[#6B6058] tabular-nums">
            {summary.totalActual > 0
              ? `${Math.round((summary.totalPaid / summary.totalActual) * 100)}% ของราคาจริง`
              : 'ยังไม่มีรายการชำระ'}
          </p>
        </div>

        <div className="bg-white border border-[#E6DDD1] rounded-2xl p-5">
          <p className="text-xs text-[#6B6058]">ค้างจ่ายทั้งหมด</p>
          <p className="mt-2 font-serif text-2xl font-semibold text-[#964B5B] tabular-nums">
            {formatBaht(summary.totalRemainingToPay)}
          </p>
          <p className="mt-1 text-xs text-[#6B6058] tabular-nums">
            งวดรอชำระ {summary.upcomingInstallments.length} รายการ
          </p>
        </div>
      </div>

      {/* Chart + Upcoming Installments */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-[#E6DDD1] rounded-2xl p-5 sm:p-6">
          <h2 className="font-serif text-lg font-semibold text-[#2C2623]">กราฟสรุปงบประมาณรายหมวด</h2>
          <p className="text-xs text-[#6B6058] mt-0.5 mb-4">เปรียบเทียบงบที่ตั้งไว้กับราคาจริง</p>
          {chartData.length === 0 ? (
            <div className="h-56 flex flex-col items-center justify-center text-center bg-[#FAF7F2] rounded-xl px-4">
              <p className="text-sm text-[#6B6058]">กราฟจะแสดงอัตโนมัติเมื่อคุณกรอกงบตั้งไว้หรือราคาจริง</p>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 12 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFE9DF" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#6B6058' }} interval={0} angle={-18} textAnchor="end" height={50} />
                  <YAxis tick={{ fontSize: 11, fill: '#6B6058' }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                  <Tooltip formatter={(val) => formatBaht(Number(val ?? 0))} />
                  <Bar dataKey="งบตั้งไว้" fill="#B8C8B9" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="ราคาจริง" fill="#964B5B" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-white border border-[#E6DDD1] rounded-2xl p-5 sm:p-6">
          <h2 className="font-serif text-lg font-semibold text-[#2C2623]">ตารางงวดชำระที่ค้างอยู่</h2>
          <p className="text-xs text-[#6B6058] mt-0.5 mb-4">เรียงตามวันครบกำหนดชำระ</p>
          {summary.upcomingInstallments.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#6B6058]">ยังไม่มีงวดชำระที่ค้างอยู่</p>
          ) : (
            <ul className="divide-y divide-[#EFE9DF] max-h-64 overflow-y-auto">
              {summary.upcomingInstallments.map((inst) => {
                const parent = budgetItems.find((b) => b.id === inst.budgetItemId);
                const isRealInst = parent?.installments.some((x) => x.id === inst.installmentId);
                return (
                  <li key={`${inst.budgetItemId}-${inst.installmentId}`} className="py-3 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      {canEdit && parent && isRealInst && (
                        <button
                          type="button"
                          onClick={() => toggleInstallmentPaid(parent, inst.installmentId)}
                          aria-label={`ทำเครื่องหมายจ่ายแล้ว: ${inst.itemTitle} ${inst.label}`}
                          className="mt-0.5 text-[#964B5B]"
                        >
                          <Square className="w-4 h-4" />
                        </button>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#2C2623] truncate">{inst.itemTitle}</p>
                        <p className="text-xs text-[#6B6058]">
                          {inst.label}
                          {inst.dueDate ? ` · ${formatThaiDate(inst.dueDate)}` : ''}
                          {inst.payer ? ` · ผู้จ่าย: ${inst.payer}` : ''}
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-[#2C2623] tabular-nums shrink-0">
                      {formatBaht(inst.amount)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Category Filter */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setCatFilter('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap min-h-[36px] ${
            catFilter === 'all' ? 'bg-[#2C2623] text-white' : 'bg-white border border-[#E6DDD1] text-[#5C534C]'
          }`}
        >
          ทุกหมวด ({budgetItems.length})
        </button>
        {BUDGET_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCatFilter(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap min-h-[36px] ${
              catFilter === cat ? 'bg-[#964B5B] text-white' : 'bg-white border border-[#E6DDD1] text-[#5C534C]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Budget Table */}
      {filteredItems.length === 0 ? (
        <EmptyState
          title="ยังไม่มีรายการในหมวดนี้"
          description="เพิ่มรายการค่าใช้จ่ายเพื่อติดตามงบตั้งไว้ ราคาจริง งวดชำระ และผู้รับผิดชอบ"
          actionLabel={canEdit ? 'เพิ่มรายการงบ' : undefined}
          onAction={canEdit ? openAdd : undefined}
        />
      ) : (
        <div className="bg-white border border-[#E6DDD1] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EFE9DF] bg-[#FAF7F2] text-xs font-medium text-[#6B6058]">
                  <th className="py-3.5 px-4">รายการ / หมวด</th>
                  <th className="py-3.5 px-4 text-right">งบตั้งไว้</th>
                  <th className="py-3.5 px-4 text-right">ราคาจริง</th>
                  <th className="py-3.5 px-4 text-right">จ่ายแล้ว</th>
                  <th className="py-3.5 px-4 text-right">ค้างจ่าย</th>
                  <th className="py-3.5 px-4">ผู้จ่าย / ครบกำหนด</th>
                  {canEdit && <th className="py-3.5 px-4 text-right">จัดการ</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9DF] text-sm">
                {filteredItems.map((item) => {
                  const paid =
                    item.installments.length > 0
                      ? item.installments.reduce((s, i) => s + (i.paid ? i.amount : 0), 0)
                      : item.paidAmount;
                  const balance = Math.max(0, item.actualAmount - paid);
                  const over = item.estimatedAmount > 0 && item.actualAmount > item.estimatedAmount;
                  return (
                    <tr key={item.id} className="hover:bg-[#FAF7F2]/50">
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-[#2C2623]">{item.title}</p>
                        <p className="text-xs text-[#6B6058] mt-0.5">
                          {item.category}
                          {item.vendorName ? ` · ${item.vendorName}` : ''}
                          {item.installments.length > 0 ? ` · ${item.installments.length} งวด` : ''}
                          {over ? ' · เกินงบหมวดนี้' : ''}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums text-[#5C534C]">
                        {formatBaht(item.estimatedAmount)}
                      </td>
                      <td className={`py-3.5 px-4 text-right tabular-nums font-medium ${over ? 'text-[#991B1B]' : 'text-[#2C2623]'}`}>
                        {formatBaht(item.actualAmount)}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums text-[#5F7A61]">
                        {formatBaht(paid)}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums text-[#964B5B]">
                        {formatBaht(balance)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#6B6058]">
                        <div>{item.payer || '-'}</div>
                        {item.dueDate && <div className="tabular-nums">{formatThaiDate(item.dueDate)}</div>}
                      </td>
                      {canEdit && (
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            aria-label={`แก้ไขรายการงบ ${item.title}`}
                            className="p-2 rounded-lg text-[#6B6058] hover:bg-[#F3EDE3] hover:text-[#2C2623]"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteItem(item.id)}
                            aria-label={`ลบรายการงบ ${item.title}`}
                            className="p-2 rounded-lg text-[#991B1B] hover:bg-[#FEF2F2]"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add/Edit Budget Item Modal */}
      <ModalDialog
        open={modalOpen}
        title={editing ? 'แก้ไขรายการงบประมาณ' : 'เพิ่มรายการงบประมาณ'}
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="bg-cat" className={LABEL_CLASS}>หมวดหมู่</label>
              <select
                id="bg-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as BudgetCategory)}
                className={INPUT_CLASS}
              >
                {BUDGET_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="bg-title" className={LABEL_CLASS}>
                ชื่อรายการ <span className="text-[#964B5B]">*</span>
              </label>
              <input
                id="bg-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="เช่น แพ็กเกจห้องจัดเลี้ยงและโต๊ะจีน"
                maxLength={200}
                className={INPUT_CLASS}
                required
              />
            </div>

            <div>
              <label htmlFor="bg-est" className={LABEL_CLASS}>งบตั้งไว้ (บาท)</label>
              <input
                id="bg-est"
                type="number"
                min={0}
                value={estimatedAmount}
                onChange={(e) => setEstimatedAmount(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="bg-act" className={LABEL_CLASS}>ราคาจริง (บาท)</label>
              <input
                id="bg-act"
                type="number"
                min={0}
                value={actualAmount}
                onChange={(e) => setActualAmount(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>

            {installments.length === 0 && (
              <div>
                <label htmlFor="bg-paid" className={LABEL_CLASS}>จ่ายแล้ว (บาท)</label>
                <input
                  id="bg-paid"
                  type="number"
                  min={0}
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
            )}

            <div>
              <label htmlFor="bg-payer" className={LABEL_CLASS}>ผู้จ่าย</label>
              <input
                id="bg-payer"
                type="text"
                value={payer}
                onChange={(e) => setPayer(e.target.value)}
                placeholder="เช่น กองกลางคู่บ่าวสาว / ครอบครัว"
                maxLength={120}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="bg-due" className={LABEL_CLASS}>วันครบกำหนดจ่าย</label>
              <input
                id="bg-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="bg-vendor" className={LABEL_CLASS}>ผู้ให้บริการ / ร้านค้า</label>
              <input
                id="bg-vendor"
                type="text"
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                placeholder="ชื่อร้านหรือบริษัท"
                maxLength={160}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          {/* Installments Table */}
          <div className="pt-2 border-t border-[#E6DDD1]">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-medium text-[#2C2623]">แบ่งมัดจำและงวดชำระ (ไม่บังคับ)</p>
              <button type="button" onClick={addInstallmentRow} className="text-xs font-medium text-[#964B5B] hover:underline">
                + เพิ่มงวดชำระ
              </button>
            </div>
            {installments.length > 0 && (
              <div className="space-y-2">
                {installments.map((inst) => (
                  <div key={inst.id} className="grid grid-cols-12 gap-2 items-center bg-white p-2.5 rounded-xl border border-[#E6DDD1]">
                    <button
                      type="button"
                      onClick={() =>
                        setInstallments((prev) =>
                          prev.map((x) => (x.id === inst.id ? { ...x, paid: !x.paid } : x))
                        )
                      }
                      aria-label={`สถานะจ่ายแล้ว ${inst.label}`}
                      className="col-span-1 flex justify-center text-[#5F7A61]"
                    >
                      {inst.paid ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4 text-[#B8ABA0]" />}
                    </button>
                    <input
                      type="text"
                      value={inst.label}
                      onChange={(e) =>
                        setInstallments((prev) =>
                          prev.map((x) => (x.id === inst.id ? { ...x, label: e.target.value.slice(0, 80) } : x))
                        )
                      }
                      placeholder="ชื่องวด"
                      className="col-span-3 rounded-lg border border-[#DDD3C5] px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      min={0}
                      value={inst.amount}
                      onChange={(e) =>
                        setInstallments((prev) =>
                          prev.map((x) => (x.id === inst.id ? { ...x, amount: Math.max(0, Number(e.target.value) || 0) } : x))
                        )
                      }
                      placeholder="บาท"
                      className="col-span-3 rounded-lg border border-[#DDD3C5] px-2.5 py-1.5 text-xs tabular-nums"
                    />
                    <input
                      type="date"
                      value={inst.dueDate}
                      onChange={(e) =>
                        setInstallments((prev) =>
                          prev.map((x) => (x.id === inst.id ? { ...x, dueDate: e.target.value } : x))
                        )
                      }
                      className="col-span-4 rounded-lg border border-[#DDD3C5] px-2 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setInstallments((prev) => prev.filter((x) => x.id !== inst.id))}
                      aria-label={`ลบงวด ${inst.label}`}
                      className="col-span-1 flex justify-center text-[#991B1B]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="bg-notes" className={LABEL_CLASS}>หมายเหตุ</label>
            <textarea
              id="bg-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={1000}
              className={INPUT_CLASS}
            />
          </div>

          <div className="pt-2 flex items-center justify-between gap-3">
            {editing ? (
              <button
                type="button"
                onClick={async () => {
                  await onDeleteItem(editing.id);
                  setModalOpen(false);
                }}
                className={BTN_GHOST_DANGER}
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                ลบรายการ
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className={BTN_SECONDARY}>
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
