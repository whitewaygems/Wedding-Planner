import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  CreditCard,
  HardDriveDownload,
  HelpCircle,
  Users,
  X,
} from 'lucide-react';
import {
  BudgetItem,
  DecisionItem,
  GuestItem,
  MemberRole,
  NavSection,
  OutboundEnvelopeItem,
  PublicRsvpDoc,
  TaskItem,
  WeddingDoc,
} from '../../types/wedding';
import {
  computeBudgetSummary,
  computeGuestSummary,
  daysUntilDate,
  formatBaht,
  formatThaiDate,
  isTaskUrgent,
  sortTasksByUrgency,
} from '../../utils/thaiFormat';
import { isBackupOverdue } from '../../utils/backupRestore';
import { summarizeDecisions } from '../../utils/weddingUpgradesV3';
import { PageHeader } from '../ui/CommonUI';

export function DashboardView({
  wedding,
  tasks,
  budgetItems,
  outboundEnvelopes = [],
  guests,
  rsvps,
  decisions = [],
  role = 'owner',
  canEdit,
  onNavigate,
  onToggleTaskDone,
  onDismissBackupReminder,
}: {
  wedding: WeddingDoc;
  tasks: TaskItem[];
  budgetItems: BudgetItem[];
  outboundEnvelopes?: OutboundEnvelopeItem[];
  guests: GuestItem[];
  rsvps: PublicRsvpDoc[];
  decisions?: DecisionItem[];
  role?: MemberRole;
  canEdit: boolean;
  onNavigate: (section: NavSection) => void;
  onToggleTaskDone: (task: TaskItem) => void;
  onDismissBackupReminder?: () => void;
}) {
  const daysLeft = wedding.weddingDateTBD ? null : daysUntilDate(wedding.weddingDate);
  const doneCount = tasks.filter((t) => t.status === 'done').length;
  const progressPct = tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0;

  const budgetSummary = computeBudgetSummary(
    budgetItems,
    wedding.totalBudget,
    new Date(),
    outboundEnvelopes
  );
  const guestSummary = computeGuestSummary(guests);
  const newRsvpCount = rsvps.filter((r) => !r.importedToGuests).length;
  const backupStatus = isBackupOverdue(wedding.lastBackupAt, wedding.backupReminderDismissedAt);
  const decisionSummary = summarizeDecisions(decisions);

  const upcomingTasks = sortTasksByUrgency(
    tasks.filter((t) => t.status !== 'done'),
    wedding.weddingDate
  ).slice(0, 6);

  const upcomingPayments = budgetSummary.upcomingInstallments.slice(0, 5);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`สวัสดี ${wedding.coupleNames}`}
        subtitle={
          wedding.weddingDateTBD
            ? `สถานที่: ${wedding.venueName || 'ยังไม่ระบุสถานที่'} · ยังไม่กำหนดวันแต่งงาน`
            : `วันแต่งงาน ${formatThaiDate(wedding.weddingDate, true)} · ${wedding.venueName || 'ยังไม่ระบุสถานที่'}`
        }
        action={
          <button
            type="button"
            onClick={() => onNavigate('invitation')}
            className="px-4 py-2.5 rounded-xl bg-[#964B5B] text-white text-sm font-medium hover:bg-[#7F3D4B] transition-colors min-h-[44px] whitespace-nowrap"
          >
            จัดการการ์ดเชิญออนไลน์
          </button>
        }
      />

      {/* Owner-only 7-day Backup Overdue Reminder */}
      {role === 'owner' && backupStatus.overdue && (
        <div
          data-testid="dashboard-backup-reminder"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E]"
        >
          <div className="flex items-start gap-3">
            <HardDriveDownload className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
            <div className="text-sm">
              <p className="font-semibold">
                {backupStatus.daysSinceBackup === null
                  ? 'ยังไม่ได้สำรองข้อมูลงานแต่งงานไว้ในเครื่อง'
                  : `ไม่ได้สำรองข้อมูลมาแล้ว ${backupStatus.daysSinceBackup} วัน`}
              </p>
              <p className="text-xs text-[#92400E]/90 mt-0.5">
                แนะนำให้ดาวน์โหลดไฟล์สำรองเก็บไว้อย่างน้อยสัปดาห์ละ 1 ครั้ง เพื่อป้องกันข้อมูลสูญหาย
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('backup')}
              className="px-3.5 py-2 rounded-xl bg-[#92400E] text-white text-xs font-medium hover:bg-[#78350F] min-h-[44px] whitespace-nowrap"
            >
              สำรองข้อมูลตอนนี้
            </button>
            {onDismissBackupReminder && (
              <button
                type="button"
                onClick={onDismissBackupReminder}
                aria-label="ปิดการเตือนสำรองข้อมูล"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-[#FDE68A]/50"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Over-budget Alert */}
      {budgetSummary.isOverBudget && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B]"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
            <div className="text-sm">
              <p className="font-semibold">
                ค่าใช้จ่ายเกินงบประมาณที่ตั้งไว้ {formatBaht(budgetSummary.overBudgetAmount)}
              </p>
              <p className="text-xs text-[#7F1D1D] mt-0.5">
                งบรวมที่ตั้งไว้ {formatBaht(budgetSummary.totalPlanned)} · ยอดใช้จริงปัจจุบัน{' '}
                {formatBaht(budgetSummary.totalActual)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('budget')}
            className="text-xs font-medium underline underline-offset-2 self-start sm:self-center whitespace-nowrap"
          >
            ตรวจสอบงบประมาณ
          </button>
        </div>
      )}

      {/* Primary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Countdown */}
        <div className="bg-white border border-[#E6DDD1] rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#6B6058]">
            <span>นับถอยหลังวันงาน</span>
            <Calendar className="w-4 h-4 text-[#964B5B]" aria-hidden="true" />
          </div>
          <div className="mt-3">
            {daysLeft === null ? (
              <p className="font-serif text-2xl font-semibold text-[#2C2623]">ยังไม่กำหนดวัน</p>
            ) : daysLeft > 0 ? (
              <p className="font-serif text-3xl font-semibold text-[#2C2623] tabular-nums">
                {daysLeft} <span className="text-base font-sans font-normal text-[#6B6058]">วัน</span>
              </p>
            ) : daysLeft === 0 ? (
              <p className="font-serif text-2xl font-semibold text-[#964B5B]">วันนี้คือวันงาน!</p>
            ) : (
              <p className="font-serif text-2xl font-semibold text-[#5F7A61] tabular-nums">
                ผ่านมาแล้ว {Math.abs(daysLeft)} วัน
              </p>
            )}
          </div>
          <p className="mt-2 text-xs text-[#6B6058]">
            {wedding.weddingDateTBD ? 'ตั้งวันงานได้ที่เมนูตั้งค่างาน' : formatThaiDate(wedding.weddingDate, false)}
          </p>
        </div>

        {/* Checklist Progress */}
        <div className="bg-white border border-[#E6DDD1] rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#6B6058]">
            <span>ความคืบหน้าเช็กลิสต์</span>
            <CheckCircle2 className="w-4 h-4 text-[#5F7A61]" aria-hidden="true" />
          </div>
          <p className="mt-3 font-serif text-3xl font-semibold text-[#2C2623] tabular-nums">
            {progressPct}%
          </p>
          <div className="mt-2.5 h-2 rounded-full bg-[#EFE9DF] overflow-hidden">
            <div
              className="h-full bg-[#5F7A61] rounded-full transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-[#6B6058] tabular-nums">
            เสร็จแล้ว {doneCount} จาก {tasks.length} รายการ
          </p>
        </div>

        {/* Budget Summary */}
        <div className="bg-white border border-[#E6DDD1] rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#6B6058]">
            <span>งบใช้ไป / คงเหลือ</span>
            <CreditCard className="w-4 h-4 text-[#964B5B]" aria-hidden="true" />
          </div>
          <p className="mt-3 font-serif text-2xl font-semibold text-[#2C2623] tabular-nums">
            {formatBaht(budgetSummary.totalActual)}
          </p>
          <p
            className={`mt-1.5 text-xs tabular-nums ${
              budgetSummary.isOverBudget ? 'text-[#991B1B] font-medium' : 'text-[#5F7A61]'
            }`}
          >
            {budgetSummary.totalPlanned > 0
              ? budgetSummary.isOverBudget
                ? `เกินงบ ${formatBaht(budgetSummary.overBudgetAmount)}`
                : `คงเหลือ ${formatBaht(budgetSummary.remainingBudget)}`
              : 'ยังไม่ได้ตั้งงบรวม'}
          </p>
          <p className="mt-1 text-xs text-[#6B6058] tabular-nums">
            จ่ายแล้ว {formatBaht(budgetSummary.totalPaid)} · ค้างจ่าย {formatBaht(budgetSummary.totalRemainingToPay)}
          </p>
        </div>

        {/* Guest RSVP */}
        <div className="bg-white border border-[#E6DDD1] rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#6B6058]">
            <span>ยอดตอบรับแขก</span>
            <Users className="w-4 h-4 text-[#5F7A61]" aria-hidden="true" />
          </div>
          <p className="mt-3 font-serif text-3xl font-semibold text-[#2C2623] tabular-nums">
            {guestSummary.attendingHeads}{' '}
            <span className="text-base font-sans font-normal text-[#6B6058]">ท่าน</span>
          </p>
          <p className="mt-1.5 text-xs text-[#6B6058] tabular-nums">
            รอตอบ {guestSummary.pendingCount} · ไม่สะดวก {guestSummary.declinedCount} · เป้าหมาย{' '}
            {wedding.estimatedGuests || 0} ท่าน
          </p>
          {newRsvpCount > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('guests')}
              className="mt-1.5 text-xs font-medium text-[#964B5B] hover:underline"
            >
              มีคำตอบ RSVP ใหม่ {newRsvpCount} รายการ
            </button>
          )}
        </div>
      </div>

      {/* Two-Column Actionable Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upcoming Tasks */}
        <section className="lg:col-span-7 bg-white border border-[#E6DDD1] rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#EFE9DF]">
            <div>
              <h2 className="font-serif text-lg font-semibold text-[#2C2623]">งานใกล้ครบกำหนดและงานเร่งด่วน</h2>
              <p className="text-xs text-[#6B6058] mt-0.5">จัดลำดับตามความเร่งด่วนและกำหนดส่ง</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('checklist')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#964B5B] hover:text-[#7F3D4B] whitespace-nowrap"
            >
              ดูเช็กลิสต์ทั้งหมด
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {upcomingTasks.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#6B6058]">
              ไม่มีงานค้างในขณะนี้ ยอดเยี่ยมมาก!
            </p>
          ) : (
            <ul className="divide-y divide-[#EFE9DF]">
              {upcomingTasks.map((task) => {
                const urgent = isTaskUrgent(task, wedding.weddingDate);
                return (
                  <li key={task.id} className="py-3.5 flex items-start gap-3">
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => onToggleTaskDone(task)}
                      aria-label={`ทำเครื่องหมายเสร็จสิ้น: ${task.title}`}
                      className="mt-0.5 min-h-[44px] min-w-[44px] -m-2.5 flex items-center justify-center text-[#964B5B] hover:text-[#5F7A61] disabled:opacity-40"
                    >
                      <Circle className="w-5 h-5" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#2C2623]">{task.title}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#6B6058]">
                        {urgent && <span className="font-semibold text-[#B45309]">เร่งด่วน</span>}
                        {urgent && <span aria-hidden="true">·</span>}
                        <span>กำหนดส่ง: {task.dueDate ? formatThaiDate(task.dueDate) : 'ยังไม่กำหนด'}</span>
                        {task.assignee && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>ผู้รับผิดชอบ: {task.assignee}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Upcoming Payments */}
        <section className="lg:col-span-5 bg-white border border-[#E6DDD1] rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#EFE9DF]">
            <div>
              <h2 className="font-serif text-lg font-semibold text-[#2C2623]">ยอดใกล้ถึงกำหนดจ่าย</h2>
              <p className="text-xs text-[#6B6058] mt-0.5">งวดชำระและยอดค้างที่ยังไม่ได้จ่าย</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('budget')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#964B5B] hover:text-[#7F3D4B] whitespace-nowrap"
            >
              ดูงบประมาณ
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {upcomingPayments.length === 0 ? (
            <div className="py-8 text-center">
              <Clock className="w-6 h-6 text-[#B8ABA0] mx-auto mb-2" aria-hidden="true" />
              <p className="text-sm text-[#6B6058]">ยังไม่มีงวดชำระที่ถึงกำหนด</p>
              <p className="text-xs text-[#8C7F75] mt-1">
                เพิ่มรายการค่าใช้จ่ายหรืองวดชำระในหน้างบประมาณเพื่อติดตามวันครบกำหนด
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#EFE9DF]">
              {upcomingPayments.map((pay) => {
                const overdue = pay.daysLeft !== null && pay.daysLeft < 0;
                const dueSoon = pay.daysLeft !== null && pay.daysLeft >= 0 && pay.daysLeft <= 14;
                return (
                  <li key={`${pay.budgetItemId}-${pay.installmentId}`} className="py-3.5 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#2C2623] truncate">{pay.itemTitle}</p>
                      <p className="text-xs text-[#6B6058] mt-0.5">
                        {pay.label} · {pay.category}
                        {pay.payer ? ` · ผู้จ่าย: ${pay.payer}` : ''}
                      </p>
                      <p
                        className={`text-xs mt-1 ${
                          overdue
                            ? 'text-[#991B1B] font-medium'
                            : dueSoon
                            ? 'text-[#B45309] font-medium'
                            : 'text-[#6B6058]'
                        }`}
                      >
                        {pay.dueDate ? `ครบกำหนด ${formatThaiDate(pay.dueDate)}` : 'ยังไม่ระบุวันครบกำหนด'}
                        {overdue ? ' (เลยกำหนด)' : dueSoon ? ` (อีก ${pay.daysLeft} วัน)` : ''}
                      </p>
                    </div>
                    <p className="text-sm font-semibold text-[#2C2623] tabular-nums shrink-0">
                      {formatBaht(pay.amount)}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Pending Decisions Summary Card */}
      <section className="bg-white border border-[#E6DDD1] rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#EFE9DF]">
          <div className="flex items-start gap-2.5">
            <HelpCircle className="w-5 h-5 text-[#964B5B] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="font-serif text-lg font-semibold text-[#2C2623]">
                เรื่องที่ยังไม่ตัดสินใจ
              </h2>
              <p className="text-xs text-[#6B6058] mt-0.5">
                ยังไม่ตัดสินใจ {decisionSummary.openCount} เรื่อง · รอคำตอบ {decisionSummary.waitingCount} เรื่อง
                {decisionSummary.overdueCount > 0
                  ? ` · เลยกำหนด ${decisionSummary.overdueCount} เรื่อง`
                  : ''}
                {decisionSummary.dueSoonCount > 0
                  ? ` · ใกล้ครบกำหนด ${decisionSummary.dueSoonCount} เรื่อง`
                  : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('decisions')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#964B5B] hover:text-[#7F3D4B] whitespace-nowrap self-start sm:self-center min-h-[36px]"
          >
            จัดการเรื่องรอตัดสินใจ
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {decisionSummary.urgentItems.length === 0 ? (
          <p className="pt-4 text-sm text-[#6B6058]">
            {decisionSummary.openCount === 0
              ? 'ยังไม่มีเรื่องค้างรอตัดสินใจ กด "จัดการเรื่องรอตัดสินใจ" เพื่อบันทึกหัวข้อที่ต้องปรึกษาผู้ใหญ่หรือเปรียบเทียบร้านค้า'
              : `มีเรื่องรอตัดสินใจทั้งหมด ${decisionSummary.openCount} เรื่อง (ยังไม่มีรายการที่เลยกำหนดหรือครบกำหนดภายใน 7 วัน)`}
          </p>
        ) : (
          <ul className="divide-y divide-[#EFE9DF] pt-1">
            {decisionSummary.urgentItems.slice(0, 3).map((d) => {
              const diff = daysUntilDate(d.dueDate);
              const overdue = diff !== null && diff < 0;
              return (
                <li
                  key={d.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-[#2C2623] truncate">{d.title}</p>
                    <p className="text-xs text-[#6B6058]">
                      หมวด {d.category}
                      {d.waitingOn ? ` · รอคำตอบจาก ${d.waitingOn}` : ''}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold shrink-0 ${
                      overdue ? 'text-[#991B1B]' : 'text-[#92400E]'
                    }`}
                  >
                    {overdue
                      ? `เลยกำหนด ${Math.abs(diff || 0)} วัน`
                      : `ครบกำหนดใน ${diff} วัน (${formatThaiDate(d.dueDate)})`}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
