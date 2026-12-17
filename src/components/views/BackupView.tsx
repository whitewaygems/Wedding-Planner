import React, { useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileArchive,
  FileJson,
  FileSpreadsheet,
  RotateCcw,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import { MemberRole } from '../../types/wedding';
import { RestoreExecutionResult, WorkspaceState } from '../../lib/weddingService';
import {
  buildBackupFilename,
  buildCategoryCsvMap,
  computeBackupDiffSummary,
  countRestoreDeletes,
  createBackupPayload,
  isBackupOverdue,
  RestoreMode,
  validateBackupPayload,
  WeddingBackupPayload,
} from '../../utils/backupRestore';
import { BTN_PRIMARY, BTN_SECONDARY, InlineAlert, PageHeader } from '../ui/CommonUI';

interface BackupViewProps {
  workspace: WorkspaceState;
  ready: boolean;
  role: MemberRole;
  onMarkBackupDone: (isoTimestamp: string) => Promise<void>;
  onExecuteRestore: (
    payload: WeddingBackupPayload,
    mode: RestoreMode
  ) => Promise<RestoreExecutionResult>;
}

function formatThaiDateTime(iso?: string): string {
  if (!iso) return 'ยังไม่เคยสำรองข้อมูล';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'ยังไม่เคยสำรองข้อมูล';
  const beYear = d.getFullYear() + 543;
  const datePart = d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
  const timePart = d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
  return `${datePart} ${beYear} เวลา ${timePart} น.`;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function BackupView({
  workspace,
  ready,
  role,
  onMarkBackupDone,
  onExecuteRestore,
}: BackupViewProps) {
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error' | 'warning'; text: string } | null>(
    null
  );
  const [downloadingZip, setDownloadingZip] = useState(false);

  // Restore workflow state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFileName, setSelectedFileName] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [parsedBackup, setParsedBackup] = useState<WeddingBackupPayload | null>(null);
  const [restoreMode, setRestoreMode] = useState<RestoreMode>('merge');
  const [confirmWeddingName, setConfirmWeddingName] = useState('');
  const [restoring, setRestoring] = useState(false);
  const [restoreReport, setRestoreReport] = useState<RestoreExecutionResult | null>(null);

  const csvCategories = useMemo(() => buildCategoryCsvMap(workspace), [workspace]);

  const diffRows = useMemo(() => {
    if (!parsedBackup) return [];
    return computeBackupDiffSummary(workspace, parsedBackup);
  }, [workspace, parsedBackup]);

  const overdueInfo = useMemo(
    () => isBackupOverdue(workspace.wedding?.lastBackupAt, undefined),
    [workspace.wedding?.lastBackupAt]
  );

  if (role !== 'owner') {
    return (
      <div className="space-y-6">
        <PageHeader
          title="สำรองและกู้คืนข้อมูล"
          subtitle="ฟีเจอร์นี้สงวนสิทธิ์เฉพาะเจ้าของงานเท่านั้น"
        />
        <InlineAlert
          tone="warning"
          message="คุณไม่มีสิทธิ์เข้าถึงหน้าสำรองและกู้คืนข้อมูล กรุณาติดต่อเจ้าของงานหากต้องการไฟล์สำรอง"
        />
      </div>
    );
  }

  const wedding = workspace.wedding;

  const downloadCurrentJson = (prefix?: string) => {
    if (!wedding) return null;
    const now = new Date();
    const payload = createBackupPayload(workspace, now);
    const jsonText = JSON.stringify(payload, null, 2);
    const baseName = buildBackupFilename(wedding.coupleNames, 'json', now);
    const filename = prefix ? `${prefix}-${baseName}` : baseName;
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
    triggerBlobDownload(blob, filename);
    return { filename, iso: now.toISOString(), payload };
  };

  const handleDownloadAllJson = async () => {
    setFeedback(null);
    try {
      const res = downloadCurrentJson();
      if (!res) {
        setFeedback({ tone: 'error', text: 'ไม่พบข้อมูลงานแต่งงานสำหรับสร้างไฟล์สำรอง' });
        return;
      }
      try {
        await onMarkBackupDone(res.iso);
      } catch {
        setFeedback({ tone: 'warning', text: 'เริ่มดาวน์โหลดไฟล์แล้ว แต่บันทึกเวลาสำรองไม่ได้ กรุณาตรวจไฟล์ในโฟลเดอร์ดาวน์โหลด' });
        return;
      }
      const totalItems = Object.values(res.payload.counts).reduce((a, b) => a + b, 0);
      setFeedback({
        tone: 'success',
        text: `ดาวน์โหลดไฟล์สำรอง "${res.filename}" เรียบร้อยแล้ว (รวม ${totalItems} รายการจากทุกหมวด ไม่รวมข้อมูลล็อกอินและสิทธิ์สมาชิก)`,
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'ไม่สามารถสร้างไฟล์สำรองได้',
      });
    }
  };

  const handleDownloadAllCsvZip = async () => {
    if (!wedding) return;
    setDownloadingZip(true);
    setFeedback(null);
    try {
      const zip = new JSZip();
      for (const cat of csvCategories) {
        zip.file(cat.filename, cat.csv);
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const filename = buildBackupFilename(wedding.coupleNames, 'zip', new Date());
      triggerBlobDownload(blob, filename);
      setFeedback({
        tone: 'success',
        text: `ดาวน์โหลดชุดไฟล์ CSV รวมเป็น ZIP (${filename}) ครบ ${csvCategories.length} หมวดแล้ว`,
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'ไม่สามารถสร้างไฟล์ ZIP ได้',
      });
    } finally {
      setDownloadingZip(false);
    }
  };

  const handleDownloadSingleCsv = (filename: string, csv: string) => {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    triggerBlobDownload(blob, filename);
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setRestoreReport(null);
    setValidationError(null);
    setParsedBackup(null);
    setConfirmWeddingName('');
    if (!file) {
      setSelectedFileName('');
      return;
    }
    setSelectedFileName(file.name);
    try {
      const text = await file.text();
      const result = validateBackupPayload(text);
      if (!result.ok) {
        setValidationError(result.error);
        return;
      }
      setParsedBackup(result.payload);
      setRestoreMode('merge');
    } catch {
      setValidationError('ไม่สามารถอ่านไฟล์ที่เลือกได้ กรุณาตรวจสอบว่าไฟล์ไม่เสียหาย');
    }
  };

  const canConfirmRestore =
    Boolean(parsedBackup) &&
    ready && !restoring &&
    (restoreMode === 'merge' ||
      (!parsedBackup?.missingCollections?.length && wedding && confirmWeddingName.trim() === wedding.coupleNames.trim()));

  const handleRunRestore = async () => {
    if (!parsedBackup || !wedding || !canConfirmRestore) return;
    setRestoring(true);
    setFeedback(null);
    setRestoreReport(null);
    try {
      // Step 4: Always automatically download a safety backup of current state before restoring
      const autoBackup = downloadCurrentJson('auto-before-restore');
      const result = await onExecuteRestore(parsedBackup, restoreMode);
      setRestoreReport(result);

      if (result.failed === 0) {
        setFeedback({
          tone: 'success',
          text: `กู้คืนข้อมูลเรียบร้อยแล้ว (สำเร็จ ${result.succeeded} รายการ${
            autoBackup ? ` · ระบบได้ดาวน์โหลดไฟล์สำรองก่อนกู้คืนไว้ที่ ${autoBackup.filename}` : ''
          })`,
        });
      } else {
        setFeedback({
          tone: 'error',
          text: `การกู้คืนพบข้อผิดพลาด (ล้มเหลว ${result.failed} รายการ${
            result.rolledBack ? ' · ระบบย้อนกลับเป็นข้อมูลเดิมก่อนกู้คืนให้แล้ว' : ''
          })`,
        });
      }
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'เกิดข้อผิดพลาดระหว่างกู้คืนข้อมูล',
      });
    } finally {
      setRestoring(false);
    }
  };

  const clearSelectedBackup = () => {
    setSelectedFileName('');
    setValidationError(null);
    setParsedBackup(null);
    setRestoreReport(null);
    setConfirmWeddingName('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="สำรองและกู้คืนข้อมูล"
        subtitle="ดาวน์โหลดข้อมูลทั้งหมดของงานแต่งงานเก็บไว้ในเครื่อง และกู้คืนได้ทุกเมื่ออย่างปลอดภัย (เฉพาะเจ้าของงาน)"
      />

      {/* Mandatory Privacy Notice */}
      <div className="rounded-2xl border border-[#F5C6CB] bg-[#FFF5F5] p-4 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-[#991B1B] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="text-sm text-[#7F1D1D] space-y-1">
          <p className="font-semibold">คำเตือนด้านความเป็นส่วนตัว</p>
          <p>
            ไฟล์สำรองมีข้อมูลส่วนตัวของแขก เบอร์โทร ยอดเงินซอง และงบประมาณของครอบครัว
            กรุณาเก็บไฟล์ไว้ในที่ปลอดภัยและไม่ส่งต่อให้บุคคลภายนอก
          </p>
          <p className="text-xs text-[#991B1B]/90">
            หมายเหตุความปลอดภัย: ระบบจะไม่บันทึกข้อมูลล็อกอิน รหัสผ่าน โทเค็น คีย์ลับ และข้อมูลสิทธิ์สมาชิกไว้ในไฟล์สำรอง
          </p>
        </div>
      </div>

      {!ready && !restoring && (
        <InlineAlert tone="warning" message="รอซิงก์ข้อมูลครบทุกหมวดก่อนสำรองหรือกู้คืน หากรอนานให้ตรวจอินเทอร์เน็ตและสิทธิ์การอ่าน" />
      )}
      {feedback && (
        <InlineAlert
          tone={feedback.tone}
          message={feedback.text}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* Last backup status & primary JSON backup */}
      <div className="bg-white rounded-2xl border border-[#E6DDD1] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-serif text-xl font-semibold text-[#2C2623]">
              1. สำรองข้อมูลทั้งหมด (ไฟล์ JSON เดียว)
            </h2>
            <p className="text-sm text-[#6B6058]">
              ครอบคลุมตั้งค่างาน เช็กลิสต์ พิธีการ ฤกษ์ งบประมาณ ซอง แขก ผังโต๊ะ เงินซอง ผู้ให้บริการ คิววันงาน ทีมผู้ช่วย ที่พัก Shot list เรื่องรอตัดสินใจ ชุดฉุกเฉิน การ์ด/ของชำร่วย และเอกสารหลังแต่ง
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1 text-sm">
              <span className="text-[#6B6058]">สำรองล่าสุดเมื่อ:</span>
              <span className="font-medium text-[#2C2623]" data-testid="last-backup-at">
                {formatThaiDateTime(wedding?.lastBackupAt)}
              </span>
              {overdueInfo.overdue && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-xs font-medium text-[#92400E]">
                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                  เกิน 7 วันแล้ว แนะนำให้สำรองข้อมูล
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={!ready || restoring}
            onClick={handleDownloadAllJson}
            className={BTN_PRIMARY}
            data-testid="backup-download-json-btn"
          >
            <FileJson className="w-4 h-4" aria-hidden="true" />
            ดาวน์โหลดข้อมูลทั้งหมด
          </button>
        </div>
      </div>

      {/* CSV Exports */}
      <div className="bg-white rounded-2xl border border-[#E6DDD1] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-xl font-semibold text-[#2C2623]">
              2. ดาวน์โหลดเป็น CSV แยกตามหมวด
            </h2>
            <p className="text-sm text-[#6B6058] mt-0.5">
              เปิดอ่านได้ทันทีใน Excel หรือ Google Sheets (รองรับภาษาไทย UTF-8 BOM)
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadAllCsvZip}
            disabled={downloadingZip || !ready || restoring}
            className={BTN_SECONDARY}
          >
            <FileArchive className="w-4 h-4" aria-hidden="true" />
            {downloadingZip ? 'กำลังบีบอัดไฟล์...' : 'ดาวน์โหลดทุกหมวด (.zip)'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {csvCategories.map((cat) => (
            <button
              key={cat.key}
              type="button"
              disabled={!ready || restoring}
              onClick={() => handleDownloadSingleCsv(cat.filename, cat.csv)}
              className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-[#E6DDD1] bg-[#FAF7F2] hover:bg-[#F3EDE3] text-left transition-colors min-h-[44px]"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#2C2623] truncate">{cat.label}</p>
                <p className="text-xs text-[#6B6058]">{cat.rowCount} รายการ</p>
              </div>
              <FileSpreadsheet className="w-4 h-4 text-[#964B5B] shrink-0" aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>

      {/* Restore from File */}
      <div className="bg-white rounded-2xl border border-[#E6DDD1] p-5 sm:p-6 space-y-5">
        <div className="space-y-1">
          <h2 className="font-serif text-xl font-semibold text-[#2C2623]">
            3. กู้คืนข้อมูลจากไฟล์สำรอง (.json)
          </h2>
          <p className="text-sm text-[#6B6058]">
            ระบบจะตรวจสอบความถูกต้องของไฟล์ก่อน แสดงจำนวนรายการเทียบกับปัจจุบัน และดาวน์โหลดสำรองข้อมูลปัจจุบันให้อัตโนมัติทุกครั้งก่อนกู้คืน
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label
            htmlFor="backup-restore-file"
            className={`${BTN_SECONDARY} cursor-pointer`}
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            เลือกไฟล์สำรอง (.json)
          </label>
          <input
            ref={fileInputRef}
            id="backup-restore-file"
            data-testid="backup-restore-file-input"
            type="file"
            accept=".json,application/json"
            onChange={handleFileSelected}
            className="sr-only"
          />
          {selectedFileName && (
            <div className="flex items-center gap-2 text-sm text-[#2C2623] bg-[#FAF7F2] border border-[#E6DDD1] px-3 py-2 rounded-xl">
              <span className="truncate max-w-[240px]">{selectedFileName}</span>
              <button
                type="button"
                onClick={clearSelectedBackup}
                className="text-xs text-[#964B5B] underline hover:text-[#7F3D4B] min-h-[32px] px-1"
              >
                ล้างไฟล์
              </button>
            </div>
          )}
        </div>

        {/* Step 1: Validation error */}
        {validationError && (
          <InlineAlert
            tone="error"
            message={`ไม่สามารถใช้ไฟล์นี้ได้: ${validationError} (ไม่มีการแก้ไขข้อมูลใด ๆ ในระบบ)`}
          />
        )}

        {/* Step 2 & 3: Preview Diff + Restore Mode */}
        {parsedBackup && wedding && (
          <div className="space-y-5 pt-2 border-t border-[#E6DDD1]" data-testid="backup-restore-preview">
            <div className="rounded-xl bg-[#FAF7F2] border border-[#E6DDD1] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
              <div>
                <p className="text-xs text-[#6B6058]">ชื่องานในไฟล์</p>
                <p className="font-semibold text-[#2C2623]">{parsedBackup.weddingTitle}</p>
              </div>
              <div>
                <p className="text-xs text-[#6B6058]">สำรองเมื่อ</p>
                <p className="font-semibold text-[#2C2623]">
                  {formatThaiDateTime(parsedBackup.exportedAt)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6B6058]">เวอร์ชันรูปแบบข้อมูล</p>
                <p className="font-semibold text-[#2C2623]">v{parsedBackup.schemaVersion} (ถูกต้อง)</p>
              </div>
            </div>

            {/* Category Comparison Table */}
            <div>
              <h3 className="text-sm font-semibold text-[#2C2623] mb-2">
                ตัวอย่างเปรียบเทียบจำนวนรายการแต่ละหมวด
              </h3>
              <div className="overflow-x-auto rounded-xl border border-[#E6DDD1]">
                <table className="w-full text-sm">
                  <thead className="bg-[#FAF7F2] text-[#6B6058] text-xs">
                    <tr>
                      <th className="text-left px-3.5 py-2.5 font-medium">หมวดหมู่</th>
                      <th className="text-right px-3.5 py-2.5 font-medium">ในไฟล์สำรอง</th>
                      <th className="text-right px-3.5 py-2.5 font-medium">ข้อมูลปัจจุบัน</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE6DC]">
                    {diffRows.map((row) => (
                      <tr key={row.key} className="bg-white">
                        <td className="px-3.5 py-2 text-[#2C2623]">{row.label}</td>
                        <td className="px-3.5 py-2 text-right font-medium text-[#964B5B]">
                          {row.fileCount}
                        </td>
                        <td className="px-3.5 py-2 text-right text-[#6B6058]">
                          {row.currentCount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mode Selection */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[#2C2623]">เลือกโหมดการกู้คืน</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <label
                  className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-colors ${
                    restoreMode === 'merge'
                      ? 'border-[#964B5B] bg-[#FDF8F8]'
                      : 'border-[#E6DDD1] bg-white hover:bg-[#FAF7F2]'
                  }`}
                >
                  <input
                    type="radio"
                    name="restoreMode"
                    value="merge"
                    checked={restoreMode === 'merge'}
                    onChange={() => setRestoreMode('merge')}
                    className="mt-1 accent-[#964B5B]"
                  />
                  <div className="text-sm">
                    <p className="font-semibold text-[#2C2623]">
                      รวมเข้ากับข้อมูลปัจจุบัน (ค่าเริ่มต้น · ไม่ลบอะไร)
                    </p>
                    <p className="text-xs text-[#6B6058] mt-1">
                      นำรายการจากไฟล์สำรองกลับคืนมาและคงรายการใหม่ที่เพิ่งเพิ่มไว้ในระบบโดยไม่ลบทิ้ง
                    </p>
                  </div>
                </label>

                <label
                  className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-colors ${
                    restoreMode === 'replace'
                      ? 'border-[#991B1B] bg-[#FEF2F2]'
                      : 'border-[#E6DDD1] bg-white hover:bg-[#FAF7F2]'
                  }`}
                >
                  <input
                    type="radio"
                    name="restoreMode"
                    value="replace"
                    disabled={Boolean(parsedBackup.missingCollections?.length)}
                    checked={restoreMode === 'replace'}
                    onChange={() => setRestoreMode('replace')}
                    className="mt-1 accent-[#991B1B]"
                  />
                  <div className="text-sm">
                    <p className="font-semibold text-[#991B1B]">
                      แทนที่ข้อมูลทั้งหมด
                    </p>
                    <p className="text-xs text-[#7F1D1D] mt-1">
                      ลบรายการที่ไม่อยู่ในไฟล์สำรองและย้อนทุกหมวดให้ตรงกับไฟล์สำรองทั้งหมด (ต้องพิมพ์ชื่องานยืนยัน)
                    </p>
                  </div>
                </label>
              </div>

              {Boolean(parsedBackup.missingCollections?.length) && (
                <InlineAlert tone="warning" message="ไฟล์นี้มีข้อมูลไม่ครบทุกหมวด จึงใช้ได้เฉพาะโหมดรวมข้อมูล" />
              )}
              {restoreMode === 'replace' && (
                <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 space-y-2">
                  <p className="text-sm font-semibold text-[#991B1B]">
                    รายการเดิมที่จะถูกลบ {countRestoreDeletes(workspace, parsedBackup)} รายการ
                  </p>
                  <label
                    htmlFor="confirm-wedding-name-input"
                    className="block text-sm font-medium text-[#991B1B]"
                  >
                    พิมพ์ชื่องานปัจจุบัน <span className="underline">"{wedding.coupleNames}"</span> เพื่อยืนยันการแทนที่ข้อมูลทั้งหมด
                  </label>
                  <input
                    id="confirm-wedding-name-input"
                    type="text"
                    value={confirmWeddingName}
                    onChange={(e) => setConfirmWeddingName(e.target.value)}
                    placeholder={wedding.coupleNames}
                    className="w-full rounded-xl border border-[#FCA5A5] bg-white px-3.5 py-2.5 text-sm text-[#2C2623] min-h-[44px]"
                  />
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <p className="text-xs text-[#6B6058] flex items-center gap-1.5">
                <Download className="w-4 h-4 text-[#964B5B] shrink-0" aria-hidden="true" />
                เมื่อกดยืนยัน ระบบจะดาวน์โหลดไฟล์สำรองข้อมูลปัจจุบันให้คุณอัตโนมัติก่อนเริ่มกู้คืน
              </p>
              <button
                type="button"
                disabled={!canConfirmRestore}
                onClick={handleRunRestore}
                className={BTN_PRIMARY}
                data-testid="backup-confirm-restore-btn"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                {restoring
                  ? 'กำลังกู้คืนข้อมูล...'
                  : restoreMode === 'merge'
                  ? 'ยืนยันกู้คืน (โหมดรวมข้อมูล)'
                  : 'ยืนยันแทนที่ข้อมูลทั้งหมด'}
              </button>
            </div>
          </div>
        )}

        {/* Step 5: Restore Result Report */}
        {restoreReport && (
          <div
            data-testid="backup-restore-report"
            className={`rounded-xl border p-4 space-y-2 text-sm ${
              restoreReport.failed === 0
                ? 'border-[#C9DBC9] bg-[#EEF3EE] text-[#2F4F32]'
                : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
            }`}
          >
            <div className="flex items-center gap-2 font-semibold">
              {restoreReport.failed === 0 ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>รายงานผลการกู้คืนข้อมูล</span>
            </div>
            <p>
              สำเร็จ: <strong>{restoreReport.succeeded}</strong> รายการ · ล้มเหลว:{' '}
              <strong>{restoreReport.failed}</strong> รายการ
              {restoreReport.rolledBack ? ' · ย้อนกลับเป็นข้อมูลเดิมเรียบร้อยแล้ว' : ''}
            </p>
            {restoreReport.errors.length > 0 && (
              <ul className="list-disc pl-5 text-xs space-y-1">
                {restoreReport.errors.map((err, idx) => (
                  <li key={idx}>{err}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
