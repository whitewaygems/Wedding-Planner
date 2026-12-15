import React, { useMemo, useState } from 'react';
import { CheckCircle2, Circle, Clock, Edit3, Plus, Search, Trash2 } from 'lucide-react';
import { TaskItem, TaskPhase, TaskPriority, TaskStatus, TASK_PHASES } from '../../types/wedding';
import { daysUntilDate, formatThaiDate, isTaskUrgent, sortTasksByUrgency } from '../../utils/thaiFormat';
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

const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: 'ยังไม่เริ่ม',
  in_progress: 'กำลังดำเนินการ',
  done: 'เสร็จแล้ว',
};

const PRIORITY_LABEL: Record<TaskPriority, string> = {
  high: 'สำคัญมาก',
  medium: 'ปานกลาง',
  low: 'ทั่วไป',
};

export function ChecklistView({
  tasks,
  weddingDate,
  canEdit,
  onSaveTask,
  onDeleteTask,
}: {
  tasks: TaskItem[];
  weddingDate: string;
  canEdit: boolean;
  onSaveTask: (id: string | null, data: Omit<TaskItem, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
}) {
  const [phaseFilter, setPhaseFilter] = useState<'all' | 'urgent' | TaskPhase>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');
  const [searchText, setSearchText] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TaskItem | null>(null);
  const [saving, setSaving] = useState(false);

  // Form state
  const [title, setTitle] = useState('');
  const [phase, setPhase] = useState<TaskPhase>('6-12');
  const [dueDate, setDueDate] = useState('');
  const [assignee, setAssignee] = useState('คู่บ่าวสาว');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [notes, setNotes] = useState('');

  const daysToWedding = daysUntilDate(weddingDate);
  const tightTimeline = daysToWedding !== null && daysToWedding >= 0 && daysToWedding <= 90;

  const sortedTasks = useMemo(() => sortTasksByUrgency(tasks, weddingDate), [tasks, weddingDate]);

  const urgentCount = useMemo(
    () => tasks.filter((t) => isTaskUrgent(t, weddingDate)).length,
    [tasks, weddingDate]
  );

  const filteredTasks = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return sortedTasks.filter((t) => {
      if (phaseFilter === 'urgent' && !isTaskUrgent(t, weddingDate)) return false;
      if (phaseFilter !== 'all' && phaseFilter !== 'urgent' && t.phase !== phaseFilter) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (q && !`${t.title} ${t.assignee} ${t.notes}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [sortedTasks, phaseFilter, statusFilter, searchText, weddingDate]);

  const openAdd = () => {
    setEditing(null);
    setTitle('');
    setPhase('3-6');
    setDueDate('');
    setAssignee('คู่บ่าวสาว');
    setStatus('todo');
    setPriority('medium');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (task: TaskItem) => {
    setEditing(task);
    setTitle(task.title);
    setPhase(task.phase);
    setDueDate(task.dueDate);
    setAssignee(task.assignee);
    setStatus(task.status);
    setPriority(task.priority);
    setNotes(task.notes);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onSaveTask(editing?.id ?? null, {
        title: title.trim().slice(0, 240),
        phase,
        dueDate,
        assignee: assignee.trim().slice(0, 120),
        status,
        priority,
        notes: notes.trim().slice(0, 1500),
      });
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const cycleStatus = async (task: TaskItem) => {
    if (!canEdit) return;
    const nextStatus: TaskStatus = task.status === 'done' ? 'todo' : 'done';
    await onSaveTask(task.id, {
      title: task.title,
      phase: task.phase,
      dueDate: task.dueDate,
      assignee: task.assignee,
      status: nextStatus,
      priority: task.priority,
      notes: task.notes,
    });
  };

  const doneCount = tasks.filter((t) => t.status === 'done').length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="เช็กลิสต์เตรียมงานแต่งงาน"
        subtitle={`เสร็จแล้ว ${doneCount} จาก ${tasks.length} รายการ${urgentCount > 0 ? ` · งานเร่งด่วน ${urgentCount} รายการ` : ''}`}
        action={
          canEdit && (
            <button type="button" onClick={openAdd} className={BTN_PRIMARY}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              เพิ่มรายการงาน
            </button>
          )
        }
      />

      {tightTimeline && urgentCount > 0 && (
        <div className="px-4 py-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-sm text-[#92400E]">
          เหลือเวลาอีก {daysToWedding} วันถึงวันงาน ระบบดันรายการที่เร่งด่วนขึ้นมาอยู่ด้านบนให้โดยอัตโนมัติ
        </div>
      )}

      {/* Filters */}
      <div className="bg-white border border-[#E6DDD1] rounded-2xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#8C7F75] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              aria-label="ค้นหารายการเช็กลิสต์"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="ค้นหาชื่องาน ผู้รับผิดชอบ หรือโน้ต..."
              className={`${INPUT_CLASS} pl-10`}
            />
          </div>
          <div className="flex items-center gap-1 p-1 bg-[#F3EDE3] rounded-xl overflow-x-auto">
            {(['all', 'todo', 'in_progress', 'done'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  statusFilter === st ? 'bg-white text-[#2C2623] shadow-sm' : 'text-[#6B6058]'
                }`}
              >
                {st === 'all' ? 'ทุกสถานะ' : STATUS_LABEL[st]}
              </button>
            ))}
          </div>
        </div>

        {/* Phase Filter */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setPhaseFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors min-h-[36px] ${
              phaseFilter === 'all'
                ? 'bg-[#2C2623] text-white'
                : 'bg-[#F3EDE3] text-[#5C534C] hover:bg-[#E9E0D3]'
            }`}
          >
            ทุกช่วงเวลา ({tasks.length})
          </button>
          <button
            type="button"
            onClick={() => setPhaseFilter('urgent')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors min-h-[36px] ${
              phaseFilter === 'urgent'
                ? 'bg-[#B45309] text-white'
                : 'bg-[#FFFBEB] text-[#92400E] hover:bg-[#FEF3C7]'
            }`}
          >
            เร่งด่วน ({urgentCount})
          </button>
          {TASK_PHASES.map((p) => {
            const count = tasks.filter((t) => t.phase === p.id).length;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setPhaseFilter(p.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors min-h-[36px] ${
                  phaseFilter === p.id
                    ? 'bg-[#964B5B] text-white'
                    : 'bg-[#F3EDE3] text-[#5C534C] hover:bg-[#E9E0D3]'
                }`}
              >
                {p.label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Task List */}
      {filteredTasks.length === 0 ? (
        <EmptyState
          title="ไม่พบรายการเช็กลิสต์ที่ตรงกับเงื่อนไข"
          description="ลองเปลี่ยนตัวกรองช่วงเวลา หรือเพิ่มรายการงานใหม่สำหรับงานของคุณ"
          actionLabel={canEdit ? 'เพิ่มรายการงาน' : undefined}
          onAction={canEdit ? openAdd : undefined}
        />
      ) : (
        <div className="bg-white border border-[#E6DDD1] rounded-2xl divide-y divide-[#EFE9DF]">
          {filteredTasks.map((task) => {
            const urgent = isTaskUrgent(task, weddingDate);
            const phaseLabel = TASK_PHASES.find((p) => p.id === task.phase)?.label ?? task.phase;
            const isDone = task.status === 'done';

            return (
              <div
                key={task.id}
                className={`p-4 sm:px-5 flex items-start gap-3.5 transition-colors ${
                  isDone ? 'bg-[#FAF7F2]/60' : 'hover:bg-[#FAF7F2]/40'
                }`}
              >
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() => cycleStatus(task)}
                  aria-label={isDone ? `ยกเลิกสถานะเสร็จสิ้น: ${task.title}` : `ทำเครื่องหมายเสร็จสิ้น: ${task.title}`}
                  className="min-h-[44px] min-w-[44px] -m-2.5 flex items-center justify-center shrink-0 disabled:opacity-40"
                >
                  {isDone ? (
                    <CheckCircle2 className="w-5 h-5 text-[#5F7A61]" />
                  ) : task.status === 'in_progress' ? (
                    <Clock className="w-5 h-5 text-[#B45309]" />
                  ) : (
                    <Circle className="w-5 h-5 text-[#B8ABA0] hover:text-[#964B5B]" />
                  )}
                </button>

                <div className="min-w-0 flex-1">
                  <p className={`text-sm sm:text-base font-medium ${isDone ? 'line-through text-[#8C7F75]' : 'text-[#2C2623]'}`}>
                    {task.title}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#6B6058]">
                    {urgent && <span className="font-semibold text-[#B45309]">เร่งด่วน</span>}
                    {urgent && <span aria-hidden="true">·</span>}
                    <span>{phaseLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className={isDone ? 'text-[#5F7A61] font-medium' : ''}>{STATUS_LABEL[task.status]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{PRIORITY_LABEL[task.priority]}</span>
                    {task.dueDate && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">กำหนดส่ง {formatThaiDate(task.dueDate)}</span>
                      </>
                    )}
                    {task.assignee && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>ผู้รับผิดชอบ: {task.assignee}</span>
                      </>
                    )}
                  </div>
                  {task.notes && (
                    <p className="mt-1.5 text-xs text-[#6B6058] leading-relaxed">{task.notes}</p>
                  )}
                </div>

                {canEdit && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(task)}
                      aria-label={`แก้ไขงาน ${task.title}`}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#6B6058] hover:bg-[#F3EDE3] hover:text-[#2C2623]"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTask(task.id)}
                      aria-label={`ลบงาน ${task.title}`}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#991B1B] hover:bg-[#FEF2F2]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Task Modal */}
      <ModalDialog
        open={modalOpen}
        title={editing ? 'แก้ไขรายการงาน' : 'เพิ่มรายการงานใหม่'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="task-title" className={LABEL_CLASS}>
              ชื่องาน <span className="text-[#964B5B]">*</span>
            </label>
            <input
              id="task-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น จองช่างภาพพิธีเช้าและงานฉลอง"
              maxLength={240}
              className={INPUT_CLASS}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="task-phase" className={LABEL_CLASS}>
                ช่วงเวลา
              </label>
              <select
                id="task-phase"
                value={phase}
                onChange={(e) => setPhase(e.target.value as TaskPhase)}
                className={INPUT_CLASS}
              >
                {TASK_PHASES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-due" className={LABEL_CLASS}>
                กำหนดส่ง
              </label>
              <input
                id="task-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="task-status" className={LABEL_CLASS}>
                สถานะ
              </label>
              <select
                id="task-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className={INPUT_CLASS}
              >
                <option value="todo">ยังไม่เริ่ม</option>
                <option value="in_progress">กำลังดำเนินการ</option>
                <option value="done">เสร็จแล้ว</option>
              </select>
            </div>

            <div>
              <label htmlFor="task-priority" className={LABEL_CLASS}>
                ความสำคัญ
              </label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className={INPUT_CLASS}
              >
                <option value="high">สำคัญมาก</option>
                <option value="medium">ปานกลาง</option>
                <option value="low">ทั่วไป</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="task-assignee" className={LABEL_CLASS}>
              ผู้รับผิดชอบ
            </label>
            <input
              id="task-assignee"
              type="text"
              value={assignee}
              onChange={(e) => setAssignee(e.target.value)}
              placeholder="เช่น คู่บ่าวสาว / เพื่อนสนิท / ครอบครัว"
              maxLength={120}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="task-notes" className={LABEL_CLASS}>
              โน้ตเพิ่มเติม
            </label>
            <textarea
              id="task-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="รายละเอียด สิ่งที่ต้องตรวจสอบ หรือเบอร์ติดต่อ"
              maxLength={1500}
              className={INPUT_CLASS}
            />
          </div>

          <div className="pt-2 flex items-center justify-between gap-3">
            {editing ? (
              <button
                type="button"
                onClick={async () => {
                  await onDeleteTask(editing.id);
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
            <div className="flex items-center gap-2">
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
