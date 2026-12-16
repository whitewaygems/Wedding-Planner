import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  History,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { AuditCategory, AuditLogItem, MemberRole } from '../../types/wedding';
import {
  AUDIT_ACTION_LABELS,
  AUDIT_CATEGORY_LABELS,
  AuditFilterState,
  filterAuditLogs,
  isAuditLogRevertable,
  RevertConflictCheck,
} from '../../utils/auditLog';
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  EmptyState,
  InlineAlert,
  INPUT_CLASS,
  LABEL_CLASS,
  ModalDialog,
  PageHeader,
} from '../ui/CommonUI';

interface AuditLogViewProps {
  role: MemberRole;
  logs: AuditLogItem[];
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  onRefresh: () => void;
  onLoadMore: () => void;
  onCheckRevertConflict: (entry: AuditLogItem) => RevertConflictCheck;
  onRevertEntry: (entry: AuditLogItem) => Promise<void>;
}

function formatAuditTime(ms: number): string {
  const d = new Date(ms || Date.now());
  const beYear = d.getFullYear() + 543;
  const datePart = d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
  const timePart = d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
  return `${datePart} ${beYear} · ${timePart} น.`;
}

const ACTION_BADGE_STYLES: Record<AuditLogItem['action'], string> = {
  create: 'bg-[#EEF3EE] text-[#2F4F32] border-[#C9DBC9]',
  update: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
  delete: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]',
  revert: 'bg-[#F5EEF8] text-[#6B21A8] border-[#E9D5FF]',
};

export function AuditLogView({
  role,
  logs,
  loading,
  loadingMore,
  hasMore,
  onRefresh,
  onLoadMore,
  onCheckRevertConflict,
  onRevertEntry,
}: AuditLogViewProps) {
  const [filters, setFilters] = useState<AuditFilterState>({
    category: 'all',
    actorQuery: '',
    fromDate: '',
    toDate: '',
    search: '',
  });

  const [pendingRevert, setPendingRevert] = useState<{
    entry: AuditLogItem;
    conflict: RevertConflictCheck;
  } | null>(null);
  const [reverting, setReverting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null
  );

  const filteredLogs = useMemo(() => filterAuditLogs(logs, filters), [logs, filters]);

  if (role === 'viewer') {
    return (
      <div className="space-y-6">
        <PageHeader
          title="ประวัติการแก้ไข"
          subtitle="สงวนสิทธิ์เฉพาะเจ้าของงานและผู้แก้ไขเท่านั้น"
        />
        <InlineAlert
          tone="warning"
          message="บัญชีผู้ดูข้อมูลไม่สามารถดูประวัติการแก้ไขหรือย้อนกลับรายการได้"
        />
      </div>
    );
  }

  const handleOpenRevert = (entry: AuditLogItem) => {
    setFeedback(null);
    const conflict = onCheckRevertConflict(entry);
    setPendingRevert({ entry, conflict });
  };

  const handleConfirmRevert = async () => {
    if (!pendingRevert) return;
    setReverting(true);
    setFeedback(null);
    try {
      await onRevertEntry(pendingRevert.entry);
      setFeedback({
        tone: 'success',
        text: `ย้อนกลับ "${pendingRevert.entry.entityLabel}" เรียบร้อยแล้ว และบันทึกเหตุการณ์การย้อนกลับเป็นประวัติรายการใหม่`,
      });
      setPendingRevert(null);
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'ไม่สามารถย้อนกลับรายการนี้ได้',
      });
    } finally {
      setReverting(false);
    }
  };

  const categoryEntries = Object.entries(AUDIT_CATEGORY_LABELS) as [AuditCategory, string][];

  return (
    <div className="space-y-6">
      <PageHeader
        title="ประวัติการแก้ไข"
        subtitle="บันทึกการเพิ่ม แก้ไข ลบ และย้อนกลับข้อมูลสำคัญทั้งหมดแบบเรียงจากล่าสุด (ประวัติไม่สามารถแก้ไขหรือลบย้อนหลังได้)"
        action={
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className={BTN_SECONDARY}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            รีเฟรช
          </button>
        }
      />

      <div className="rounded-xl bg-[#FAF7F2] border border-[#E6DDD1] px-4 py-3 text-xs text-[#6B6058] flex items-center gap-2">
        <ShieldCheck className="w-4 h-4 text-[#964B5B] shrink-0" aria-hidden="true" />
        <span>
          บันทึกเฉพาะตอนกดบันทึกหรือลบจริง · ไม่บันทึกเลขบัตรประชาชน/พาสปอร์ต/ไฟล์เอกสาร · ย้อนกลับได้สำหรับรายการงบ ซอง แขก ผู้ให้บริการ และรายการที่ถูกลบ
        </span>
      </div>

      {feedback && (
        <InlineAlert
          tone={feedback.tone}
          message={feedback.text}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-[#E6DDD1] p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label htmlFor="audit-cat-filter" className={LABEL_CLASS}>
              หมวดข้อมูล
            </label>
            <select
              id="audit-cat-filter"
              value={filters.category}
              onChange={(e) =>
                setFilters((f) => ({ ...f, category: e.target.value as 'all' | AuditCategory }))
              }
              className={INPUT_CLASS}
            >
              <option value="all">ทุกหมวด</option>
              {categoryEntries.map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="audit-actor-filter" className={LABEL_CLASS}>
              ผู้แก้ไข
            </label>
            <input
              id="audit-actor-filter"
              type="text"
              value={filters.actorQuery}
              onChange={(e) => setFilters((f) => ({ ...f, actorQuery: e.target.value }))}
              placeholder="ชื่อหรืออีเมล"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="audit-from-date" className={LABEL_CLASS}>
              ตั้งแต่วันที่
            </label>
            <input
              id="audit-from-date"
              type="date"
              value={filters.fromDate}
              onChange={(e) => setFilters((f) => ({ ...f, fromDate: e.target.value }))}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="audit-to-date" className={LABEL_CLASS}>
              ถึงวันที่
            </label>
            <input
              id="audit-to-date"
              type="date"
              value={filters.toDate}
              onChange={(e) => setFilters((f) => ({ ...f, toDate: e.target.value }))}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="audit-search-filter" className={LABEL_CLASS}>
              ค้นหาคำสำคัญ
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-[#9E9287] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="audit-search-filter"
                type="text"
                value={filters.search}
                onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
                placeholder="ชื่อรายการหรือค่าที่เปลี่ยน"
                className={`${INPUT_CLASS} pl-9`}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Logs List */}
      {loading && logs.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E6DDD1] p-8 text-center text-sm text-[#6B6058]">
          กำลังโหลดประวัติการแก้ไข...
        </div>
      ) : filteredLogs.length === 0 ? (
        <EmptyState
          title="ยังไม่มีประวัติการแก้ไขที่ตรงกับตัวกรอง"
          description="เมื่อมีการเพิ่ม แก้ไข หรือลบข้อมูลในงบประมาณ ซอง แขก ผู้ให้บริการ ฤกษ์ เรื่องรอตัดสินใจ หรือสิทธิ์สมาชิก ประวัติจะปรากฏที่นี่ทันที"
        />
      ) : (
        <div className="space-y-3" data-testid="audit-log-list">
          {filteredLogs.map((entry) => {
            const canRevert = isAuditLogRevertable(entry);
            return (
              <div
                key={entry.id}
                data-testid={`audit-log-row-${entry.id}`}
                className="bg-white rounded-2xl border border-[#E6DDD1] p-4 sm:p-5 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-lg border text-xs font-semibold ${
                          ACTION_BADGE_STYLES[entry.action]
                        }`}
                      >
                        {AUDIT_ACTION_LABELS[entry.action]}
                      </span>
                      <span className="text-xs font-medium px-2.5 py-0.5 rounded-lg bg-[#FAF7F2] border border-[#E6DDD1] text-[#6B6058]">
                        {AUDIT_CATEGORY_LABELS[entry.category] || entry.category}
                      </span>
                      <span className="text-xs text-[#6B6058]">
                        {formatAuditTime(entry.createdAtMs)}
                      </span>
                    </div>
                    <p className="font-semibold text-[#2C2623] text-base break-words">
                      {entry.entityLabel}
                    </p>
                    <p className="text-xs text-[#6B6058]">
                      โดย <span className="font-medium text-[#2C2623]">{entry.actorName}</span>
                      {entry.actorEmail ? ` (${entry.actorEmail})` : ''}
                      {entry.revertedFromLogId ? ' · เกิดจากการย้อนกลับรายการประวัติ' : ''}
                    </p>
                  </div>

                  {canRevert && (
                    <button
                      type="button"
                      onClick={() => handleOpenRevert(entry)}
                      className={BTN_SECONDARY}
                      data-testid={`audit-revert-btn-${entry.id}`}
                    >
                      <RotateCcw className="w-4 h-4 text-[#964B5B]" aria-hidden="true" />
                      ย้อนกลับรายการนี้
                    </button>
                  )}
                </div>

                {/* Changed fields diff */}
                {entry.changes && entry.changes.length > 0 && (
                  <div className="overflow-x-auto rounded-xl border border-[#EDE6DC]">
                    <table className="w-full text-xs sm:text-sm">
                      <thead className="bg-[#FAF7F2] text-[#6B6058] text-xs">
                        <tr>
                          <th className="text-left px-3 py-2 font-medium w-1/3">ช่องข้อมูล</th>
                          <th className="text-left px-3 py-2 font-medium w-1/3">ค่าเดิม</th>
                          <th className="text-left px-3 py-2 font-medium w-1/3">ค่าใหม่</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDE6DC]">
                        {entry.changes.map((c, idx) => (
                          <tr key={`${entry.id}-${c.field}-${idx}`}>
                            <td className="px-3 py-2 font-medium text-[#2C2623]">{c.label}</td>
                            <td className="px-3 py-2 text-[#6B6058] break-words">{c.before}</td>
                            <td className="px-3 py-2 text-[#2C2623] font-medium break-words">
                              {c.after}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}

          {hasMore && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={onLoadMore}
                disabled={loadingMore}
                className={BTN_SECONDARY}
              >
                <History className="w-4 h-4" aria-hidden="true" />
                {loadingMore ? 'กำลังโหลดเพิ่ม...' : 'โหลดประวัติเพิ่ม'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Revert Confirmation & Conflict Detection Modal */}
      <ModalDialog
        open={Boolean(pendingRevert)}
        title="ยืนยันการย้อนกลับรายการ"
        onClose={() => !reverting && setPendingRevert(null)}
        maxWidth="max-w-xl"
      >
        {pendingRevert && (
          <div className="space-y-4 text-sm">
            <p className="text-[#2C2623]">
              คุณต้องการย้อนกลับรายการ{' '}
              <strong className="text-[#964B5B]">{pendingRevert.entry.entityLabel}</strong>{' '}
              ({pendingRevert.entry.action === 'delete'
                ? 'กู้คืนรายการที่ถูกลบกลับมา'
                : 'คืนค่าข้อมูลกลับเป็นก่อนการแก้ไขนี้'}
              ) ใช่หรือไม่?
            </p>

            {pendingRevert.conflict.hasConflict && (
              <div
                data-testid="audit-conflict-warning"
                className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 space-y-2.5 text-[#92400E]"
              >
                <div className="flex items-start gap-2 font-semibold">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <span>ตรวจพบการแก้ไขใหม่หลังจากรายการนี้ (Conflict)</span>
                </div>
                <p className="text-xs">{pendingRevert.conflict.reason}</p>

                {pendingRevert.conflict.conflictingFields.length > 0 && (
                  <div className="overflow-x-auto rounded-lg border border-[#FDE68A] bg-white text-[#2C2623]">
                    <table className="w-full text-xs">
                      <thead className="bg-[#FFFBEB] text-[#92400E]">
                        <tr>
                          <th className="text-left px-2.5 py-1.5">ช่องข้อมูล</th>
                          <th className="text-left px-2.5 py-1.5">ค่าปัจจุบันในระบบ</th>
                          <th className="text-left px-2.5 py-1.5">ค่าที่จะย้อนกลับไป</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#FEF3C7]">
                        {pendingRevert.conflict.conflictingFields.map((cf) => (
                          <tr key={cf.field}>
                            <td className="px-2.5 py-1.5 font-medium">{cf.label}</td>
                            <td className="px-2.5 py-1.5 text-[#991B1B] font-medium">
                              {cf.currentValue}
                            </td>
                            <td className="px-2.5 py-1.5 text-[#2F4F32] font-medium">
                              {cf.restoreValue}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {!pendingRevert.conflict.hasConflict && pendingRevert.entry.changes.length > 0 && (
              <div className="rounded-xl border border-[#E6DDD1] bg-white p-3 space-y-1.5">
                <p className="text-xs font-semibold text-[#6B6058]">ค่าที่จะถูกคืนกลับ:</p>
                <ul className="space-y-1 text-xs text-[#2C2623]">
                  {pendingRevert.entry.changes.map((c, idx) => (
                    <li key={idx}>
                      • <strong>{c.label}:</strong> {c.after} →{' '}
                      <span className="text-[#2F4F32] font-semibold">{c.before}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <p className="text-xs text-[#6B6058]">
              การย้อนกลับนี้จะถูกบันทึกเป็นประวัติรายการใหม่ (ประเภท "ย้อนกลับ") โดยไม่ลบประวัติเดิม
            </p>

            <div className="flex flex-wrap justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={reverting}
                onClick={() => setPendingRevert(null)}
                className={BTN_SECONDARY}
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={reverting}
                onClick={handleConfirmRevert}
                className={BTN_PRIMARY}
                data-testid="audit-confirm-revert-btn"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                {reverting
                  ? 'กำลังย้อนกลับ...'
                  : pendingRevert.conflict.hasConflict
                  ? 'ยืนยันย้อนกลับและเขียนทับค่าปัจจุบัน'
                  : 'ยืนยันย้อนกลับ'}
              </button>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
