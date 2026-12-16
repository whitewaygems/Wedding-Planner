import React, { useMemo, useState } from 'react';
import {
  BriefcaseMedical,
  CheckCircle2,
  Circle,
  Maximize2,
  Minimize2,
  Pencil,
  Plus,
  Printer,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { EmergencyKitItem, HelperItem } from '../../types/wedding';
import {
  EMERGENCY_KIT_DEFAULT_CATEGORIES,
  EMERGENCY_KIT_TEMPLATE_ITEMS,
  summarizeEmergencyKit,
} from '../../utils/weddingUpgradesV3';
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

interface EmergencyKitViewProps {
  items: EmergencyKitItem[];
  helpers: HelperItem[];
  canEdit: boolean;
  onSaveItem: (
    itemId: string | null,
    data: Omit<EmergencyKitItem, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteItem: (itemId: string) => Promise<void>;
  onLoadTemplate: (
    templateItems: Omit<EmergencyKitItem, 'id' | 'createdAt' | 'updatedAt'>[]
  ) => Promise<void>;
}

export function EmergencyKitView({
  items,
  helpers,
  canEdit,
  onSaveItem,
  onDeleteItem,
  onLoadTemplate,
}: EmergencyKitViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [largeMode, setLargeMode] = useState(false);
  const [loadingTemplate, setLoadingTemplate] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null
  );

  // Add/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [categoryInput, setCategoryInput] = useState('เย็บซ่อมชุด');
  const [nameInput, setNameInput] = useState('');
  const [holderInput, setHolderInput] = useState('');
  const [preparedInput, setPreparedInput] = useState(false);
  const [notesInput, setNotesInput] = useState('');
  const [saving, setSaving] = useState(false);

  const summary = useMemo(() => summarizeEmergencyKit(items), [items]);

  const categories = useMemo(() => {
    const set = new Set<string>(EMERGENCY_KIT_DEFAULT_CATEGORIES);
    for (const item of items) {
      if (item.category.trim()) set.add(item.category.trim());
    }
    return Array.from(set);
  }, [items]);

  const grouped = useMemo(() => {
    const map = new Map<string, EmergencyKitItem[]>();
    const filtered =
      selectedCategory === 'all'
        ? items
        : items.filter((i) => i.category === selectedCategory);

    for (const item of filtered) {
      const cat = item.category || 'ของใช้ทั่วไป';
      const arr = map.get(cat) || [];
      arr.push(item);
      map.set(cat, arr);
    }

    for (const [k, arr] of map.entries()) {
      arr.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name, 'th'));
      map.set(k, arr);
    }

    return Array.from(map.entries());
  }, [items, selectedCategory]);

  const handleLoadDefaultTemplate = async () => {
    setLoadingTemplate(true);
    setFeedback(null);
    try {
      const existingKeys = new Set(
        items.map((i) => `${i.category.trim().toLowerCase()}::${i.name.trim().toLowerCase()}`)
      );
      const toAdd = EMERGENCY_KIT_TEMPLATE_ITEMS.filter(
        (t) => !existingKeys.has(`${t.category.toLowerCase()}::${t.name.toLowerCase()}`)
      ).map((t, idx) => ({
        category: t.category,
        name: t.name,
        prepared: false,
        holder: '',
        notes: '',
        order: items.length + idx + 1,
      }));

      if (toAdd.length === 0) {
        setFeedback({ tone: 'success', text: 'รายการมาตรฐานทั้งหมดถูกเพิ่มไว้ครบแล้ว' });
        return;
      }

      await onLoadTemplate(toAdd);
      setFeedback({
        tone: 'success',
        text: `เพิ่มรายการชุดฉุกเฉินมาตรฐาน ${toAdd.length} รายการ (ครบ 6 หมวด) เรียบร้อยแล้ว สามารถแก้ไขหรือลบได้ตามต้องการ`,
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'ไม่สามารถโหลดรายการมาตรฐานได้',
      });
    } finally {
      setLoadingTemplate(false);
    }
  };

  const openCreate = () => {
    setEditingId(null);
    setCategoryInput(selectedCategory !== 'all' ? selectedCategory : 'เย็บซ่อมชุด');
    setNameInput('');
    setHolderInput('');
    setPreparedInput(false);
    setNotesInput('');
    setModalOpen(true);
  };

  const openEdit = (item: EmergencyKitItem) => {
    setEditingId(item.id);
    setCategoryInput(item.category);
    setNameInput(item.name);
    setHolderInput(item.holder);
    setPreparedInput(item.prepared);
    setNotesInput(item.notes);
    setModalOpen(true);
  };

  const handleTogglePrepared = async (item: EmergencyKitItem) => {
    if (!canEdit) return;
    await onSaveItem(item.id, {
      category: item.category,
      name: item.name,
      prepared: !item.prepared,
      holder: item.holder,
      notes: item.notes,
      order: item.order,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim() || !categoryInput.trim()) return;
    setSaving(true);
    setFeedback(null);
    try {
      const existing = editingId ? items.find((i) => i.id === editingId) : null;
      await onSaveItem(editingId, {
        category: categoryInput.trim().slice(0, 80),
        name: nameInput.trim().slice(0, 160),
        prepared: preparedInput,
        holder: holderInput.trim().slice(0, 120),
        notes: notesInput.trim().slice(0, 400),
        order: existing ? existing.order : items.length + 1,
      });
      setModalOpen(false);
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'ไม่สามารถบันทึกรายการได้',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="ชุดฉุกเฉินวันงาน"
        subtitle="รายการของใช้จำเป็นกันเหตุฉุกเฉินวันงาน แยกตามหมวด ระบุคนถือ และเช็กก่อนออกจากบ้าน"
        action={
          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={() => setLargeMode((v) => !v)}
              className={BTN_SECONDARY}
              data-testid="emergency-large-mode-btn"
            >
              {largeMode ? (
                <Minimize2 className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Maximize2 className="w-4 h-4" aria-hidden="true" />
              )}
              {largeMode ? 'ขนาดปกติ' : 'ตัวหนังสือใหญ่'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className={BTN_SECONDARY}
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              พิมพ์รายการ
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={openCreate}
                className={BTN_PRIMARY}
                data-testid="add-emergency-item-btn"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                เพิ่มของ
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

      {/* Summary & Template Loader */}
      <div className="bg-white rounded-2xl border border-[#E6DDD1] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <div>
              <span className="text-[#6B6058]">เตรียมแล้ว: </span>
              <strong className="text-[#2F4F32] text-base">
                {summary.prepared} / {summary.total}
              </strong>{' '}
              <span className="text-xs text-[#6B6058]">({summary.pct}%)</span>
            </div>
            <div>
              <span className="text-[#6B6058]">ยังไม่มีคนถือ: </span>
              <strong className="text-[#92400E]">{summary.missingHolder}</strong>
            </div>
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={handleLoadDefaultTemplate}
              disabled={loadingTemplate}
              className={`${BTN_SECONDARY} no-print`}
              data-testid="load-emergency-template-btn"
            >
              <Sparkles className="w-4 h-4 text-[#964B5B]" aria-hidden="true" />
              {loadingTemplate ? 'กำลังโหลด...' : 'โหลดชุดมาตรฐาน 6 หมวด'}
            </button>
          )}
        </div>

        {summary.total > 0 && (
          <div className="h-2.5 w-full bg-[#EDE6DC] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#4A7C59] transition-all duration-300"
              style={{ width: `${summary.pct}%` }}
            />
          </div>
        )}
      </div>

      {/* Category filter row */}
      {items.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-print">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3.5 py-2 rounded-xl border text-sm min-h-[44px] whitespace-nowrap shrink-0 transition-colors ${
              selectedCategory === 'all'
                ? 'bg-[#964B5B] text-white border-[#964B5B]'
                : 'bg-white text-[#2C2623] border-[#DDD3C5] hover:bg-[#F3EDE3]'
            }`}
          >
            ทุกหมวด ({items.length})
          </button>
          {categories.map((cat) => {
            const count = items.filter((i) => i.category === cat).length;
            if (count === 0) return null;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-2 rounded-xl border text-sm min-h-[44px] whitespace-nowrap shrink-0 transition-colors ${
                  selectedCategory === cat
                    ? 'bg-[#964B5B] text-white border-[#964B5B]'
                    : 'bg-white text-[#2C2623] border-[#DDD3C5] hover:bg-[#F3EDE3]'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* Items List */}
      {items.length === 0 ? (
        <EmptyState
          title="ยังไม่มีรายการชุดฉุกเฉินวันงาน"
          description="กดโหลดชุดมาตรฐาน 6 หมวด (เย็บซ่อมชุด ความงาม สุขภาพ ไฟฟ้า ของใช้ทั่วไป เอกสาร/ซอง) เพื่อเริ่มต้น หรือเพิ่มรายการเองได้เลย"
          actionLabel={canEdit ? 'โหลดชุดมาตรฐาน 6 หมวด' : undefined}
          onAction={canEdit ? handleLoadDefaultTemplate : undefined}
        />
      ) : (
        <div className="space-y-4">
          {grouped.map(([cat, catItems]) => {
            const doneCount = catItems.filter((i) => i.prepared).length;
            return (
              <div
                key={cat}
                className="bg-white rounded-2xl border border-[#E6DDD1] overflow-hidden"
              >
                <div className="flex items-center justify-between gap-2 px-5 py-3.5 bg-[#FAF7F2] border-b border-[#E6DDD1]">
                  <div className="flex items-center gap-2">
                    <BriefcaseMedical className="w-4 h-4 text-[#964B5B]" aria-hidden="true" />
                    <h3
                      className={`font-serif font-semibold text-[#2C2623] ${
                        largeMode ? 'text-xl' : 'text-base'
                      }`}
                    >
                      {cat}
                    </h3>
                  </div>
                  <span className="text-xs font-medium text-[#6B6058]">
                    เตรียมแล้ว {doneCount}/{catItems.length}
                  </span>
                </div>

                <ul className="divide-y divide-[#EDE6DC]">
                  {catItems.map((item) => (
                    <li
                      key={item.id}
                      className={`flex items-start justify-between gap-3 px-4 sm:px-5 ${
                        largeMode ? 'py-4' : 'py-3'
                      } ${item.prepared ? 'bg-[#FAFBF9]' : 'bg-white'}`}
                    >
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() => handleTogglePrepared(item)}
                        className="flex items-start gap-3 text-left min-w-0 flex-1 min-h-[44px] py-0.5 disabled:cursor-default"
                      >
                        {item.prepared ? (
                          <CheckCircle2
                            className={`${
                              largeMode ? 'w-7 h-7' : 'w-5 h-5'
                            } text-[#4A7C59] shrink-0 mt-0.5`}
                            aria-hidden="true"
                          />
                        ) : (
                          <Circle
                            className={`${
                              largeMode ? 'w-7 h-7' : 'w-5 h-5'
                            } text-[#C7BBAE] shrink-0 mt-0.5`}
                            aria-hidden="true"
                          />
                        )}
                        <div className="min-w-0">
                          <p
                            className={`font-medium break-words ${
                              largeMode ? 'text-lg leading-snug' : 'text-sm'
                            } ${
                              item.prepared
                                ? 'line-through text-[#8D8178]'
                                : 'text-[#2C2623]'
                            }`}
                          >
                            {item.name}
                          </p>
                          <div
                            className={`flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5 ${
                              largeMode ? 'text-sm' : 'text-xs'
                            } text-[#6B6058]`}
                          >
                            <span>
                              ผู้ถือ:{' '}
                              <strong className={item.holder ? 'text-[#2C2623]' : 'text-[#92400E]'}>
                                {item.holder || 'ยังไม่ระบุ'}
                              </strong>
                            </span>
                            {item.notes && <span>หมายเหตุ: {item.notes}</span>}
                          </div>
                        </div>
                      </button>

                      {canEdit && (
                        <div className="flex items-center gap-1 shrink-0 no-print">
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            aria-label={`แก้ไข ${item.name}`}
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#6B6058] hover:bg-[#F3EDE3]"
                          >
                            <Pencil className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteItem(item.id)}
                            aria-label={`ลบ ${item.name}`}
                            className={BTN_GHOST_DANGER}
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Modal */}
      <ModalDialog
        open={modalOpen}
        title={editingId ? 'แก้ไขรายการชุดฉุกเฉิน' : 'เพิ่มรายการชุดฉุกเฉิน'}
        onClose={() => !saving && setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="ek-category" className={LABEL_CLASS}>
              หมวดหมู่ (เลือกหรือพิมพ์หมวดใหม่ได้) *
            </label>
            <input
              id="ek-category"
              type="text"
              required
              list="ek-categories-list"
              value={categoryInput}
              onChange={(e) => setCategoryInput(e.target.value)}
              className={INPUT_CLASS}
            />
            <datalist id="ek-categories-list">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>

          <div>
            <label htmlFor="ek-name" className={LABEL_CLASS}>
              ชื่อของใช้ *
            </label>
            <input
              id="ek-name"
              type="text"
              required
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="เช่น เข็มกลัดซ่อนปลาย, ยาแก้ปวด, พาวเวอร์แบงก์"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="ek-holder" className={LABEL_CLASS}>
              ผู้ถือวันงาน (เลือกจากทีมผู้ช่วยหรือพิมพ์ชื่อ)
            </label>
            <input
              id="ek-holder"
              type="text"
              list="ek-helpers-list"
              value={holderInput}
              onChange={(e) => setHolderInput(e.target.value)}
              placeholder="เช่น เพื่อนเจ้าสาว (คุณมิ้นต์), แม่เจ้าสาว"
              className={INPUT_CLASS}
            />
            <datalist id="ek-helpers-list">
              {helpers.map((h) => (
                <option key={h.id} value={h.name} />
              ))}
            </datalist>
          </div>

          <div>
            <label htmlFor="ek-notes" className={LABEL_CLASS}>
              หมายเหตุ
            </label>
            <input
              id="ek-notes"
              type="text"
              value={notesInput}
              onChange={(e) => setNotesInput(e.target.value)}
              placeholder="เช่น ใส่กระเป๋าผ้าสีครีม ไว้ในห้องแต่งตัว"
              className={INPUT_CLASS}
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm text-[#2C2623] cursor-pointer min-h-[44px]">
            <input
              type="checkbox"
              checked={preparedInput}
              onChange={(e) => setPreparedInput(e.target.checked)}
              className="w-4 h-4 accent-[#964B5B]"
            />
            <span>เตรียมของชิ้นนี้ใส่กระเป๋าแล้ว</span>
          </label>

          <div className="flex justify-end gap-2.5 pt-2">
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
        </form>
      </ModalDialog>
    </div>
  );
}
