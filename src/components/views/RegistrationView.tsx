import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckSquare,
  FileText,
  Globe,
  Plus,
  Scale,
  Square,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import { PostWeddingItem, SpouseNationality, WeddingDoc } from '../../types/wedding';
import { formatThaiDate } from '../../utils/thaiFormat';
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  INPUT_CLASS,
  LABEL_CLASS,
  ModalDialog,
  PageHeader,
} from '../ui/CommonUI';

const NATIONALITY_LABEL: Record<SpouseNationality, string> = {
  'thai-thai': 'ไทย – ไทย',
  'thai-foreign': 'ไทย – ต่างชาติ',
  'foreign-foreign': 'ต่างชาติ – ต่างชาติ',
};

export function RegistrationView({
  wedding,
  registrationItems,
  canEdit,
  onChangeNationality,
  onSaveItem,
  onDeleteItem,
  onNavigateToPostDocs,
}: {
  wedding: WeddingDoc;
  registrationItems: PostWeddingItem[];
  canEdit: boolean;
  onChangeNationality: (nat: SpouseNationality) => Promise<void>;
  onSaveItem: (
    id: string | null,
    data: Omit<PostWeddingItem, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteItem: (id: string) => Promise<void>;
  onNavigateToPostDocs?: () => void;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [assignee, setAssignee] = useState('คู่บ่าวสาว');
  const [notes, setNotes] = useState('');

  const nat = wedding.spouseNationality || 'thai-thai';
  const hasForeignSpouse = nat === 'thai-foreign' || nat === 'foreign-foreign';
  const doneCount = registrationItems.filter((i) => i.done).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="จดทะเบียนสมรส"
        subtitle={`เช็กลิสต์เอกสารและขั้นตอนจดทะเบียนสมรสสำหรับคู่สมรส (${NATIONALITY_LABEL[nat]}) · เสร็จแล้ว ${doneCount}/${registrationItems.length} รายการ`}
        action={
          canEdit && (
            <button
              type="button"
              onClick={() => {
                setTitle('');
                setDueDate('');
                setAssignee('คู่บ่าวสาว');
                setNotes('');
                setModalOpen(true);
              }}
              className={BTN_PRIMARY}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              เพิ่มรายการเอกสาร
            </button>
          )
        }
      />

      {/* Prominent Mandatory Verification Banner */}
      <div
        role="note"
        className="flex items-start gap-3 px-5 py-4 rounded-2xl bg-[#FFFBEB] border-2 border-[#F59E0B]/60 text-[#92400E]"
      >
        <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0 text-[#D97706]" aria-hidden="true" />
        <div>
          <p className="text-sm sm:text-base font-semibold">
            ข้อมูลเบื้องต้น โปรดตรวจสอบกับเขต/อำเภอ
          </p>
          <p className="text-xs sm:text-sm mt-1 leading-relaxed text-[#78350F]">
            รายละเอียดเอกสาร ค่าธรรมเนียม และคิวนัดหมายด้านล่างเป็นแนวทางเบื้องต้นเพื่อช่วยเตรียมตัว กรุณาตรวจสอบเงื่อนไขและข้อกำหนดล่าสุดกับสำนักงานเขตหรือที่ว่าการอำเภอที่จะไปจดทะเบียนก่อนวันดำเนินการทุกครั้ง
          </p>
        </div>
      </div>

      {/* Spouse Nationality Selector */}
      <section className="bg-white border border-[#E6DDD1] rounded-2xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-base font-semibold text-[#2C2623]">สัญชาติของคู่สมรส</h2>
            <p className="text-xs text-[#6B6058] mt-0.5">
              เลือกสัญชาติเพื่อให้หน้านี้เน้นรายการเอกสารที่ตรงกับคู่ของคุณ
            </p>
          </div>
          <div className="inline-flex p-1 bg-[#F3EDE3] rounded-xl self-start">
            {(['thai-thai', 'thai-foreign', 'foreign-foreign'] as SpouseNationality[]).map((option) => (
              <button
                key={option}
                type="button"
                disabled={!canEdit}
                onClick={() => onChangeNationality(option)}
                className={`px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  nat === option ? 'bg-white text-[#964B5B] shadow-xs' : 'text-[#6B6058]'
                }`}
              >
                {NATIONALITY_LABEL[option]}
              </button>
            ))}
          </div>
        </div>
      </section>

      {onNavigateToPostDocs && (
        <section className="bg-[#FAF7F2] border border-[#E6DDD1] rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[#2C2623]">
              เอกสารและธุรการหลังจดทะเบียนสมรส
            </p>
            <p className="text-xs text-[#6B6058] mt-0.5">
              ติดตามรายการเปลี่ยนชื่อสกุล บัตรประชาชน ทะเบียนบ้าน ธนาคาร ประกัน และภาษีต่อได้ที่หน้าหลังงาน
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateToPostDocs}
            className={`${BTN_SECONDARY} shrink-0`}
          >
            ไปเช็กลิสต์เอกสารหลังแต่ง
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </section>
      )}

      {/* Structured Legal Guide Cards (5 Required Points) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* 1. Age 18+, Minor Consent & 2 Witnesses */}
        <article className="bg-white border border-[#E6DDD1] rounded-2xl p-5 space-y-2">
          <div className="flex items-center gap-2 text-[#964B5B]">
            <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
            <h3 className="font-serif text-base font-semibold text-[#2C2623]">
              คุณสมบัติ อายุ และพยาน 2 คน
            </h3>
          </div>
          <ul className="text-xs text-[#5C534C] space-y-1.5 list-disc pl-4 leading-relaxed">
            <li>คู่สมรสต้องมีอายุ <strong>18 ปีบริบูรณ์</strong> ขึ้นไป</li>
            <li>หากฝ่ายใดยังไม่บรรลุนิติภาวะ ต้องได้รับความยินยอมจากบิดามารดาหรือผู้ปกครองตามกฎหมาย</li>
            <li>เตรียม <strong>พยานอย่างน้อย 2 คน</strong> ที่บรรลุนิติภาวะแล้ว พร้อมบัตรประชาชนตัวจริงของพยาน</li>
          </ul>
        </article>

        {/* 2. Thai Documents */}
        <article className="bg-white border border-[#E6DDD1] rounded-2xl p-5 space-y-2">
          <div className="flex items-center gap-2 text-[#5F7A61]">
            <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
            <h3 className="font-serif text-base font-semibold text-[#2C2623]">
              เอกสารพื้นฐาน (คู่สมรสสัญชาติไทย)
            </h3>
          </div>
          <ul className="text-xs text-[#5C534C] space-y-1.5 list-disc pl-4 leading-relaxed">
            <li>บัตรประจำตัวประชาชนตัวจริงที่ยังไม่หมดอายุ</li>
            <li>ทะเบียนบ้านตัวจริง (หรือสำเนาที่ตรวจสอบได้ตามระเบียบเขต/อำเภอ)</li>
            <li>ใบเปลี่ยนชื่อ-สกุล หรือเอกสารยืนยันการสิ้นสุดสมรสเดิม (ใบหย่า/มรณบัตร) หากมี</li>
          </ul>
        </article>

        {/* 3. Foreign Spouse Documents */}
        <article
          className={`border rounded-2xl p-5 space-y-2 ${
            hasForeignSpouse ? 'bg-[#FDF6F7] border-[#964B5B]/40' : 'bg-white border-[#E6DDD1]'
          }`}
        >
          <div className="flex items-center gap-2 text-[#964B5B]">
            <Globe className="w-4 h-4 shrink-0" aria-hidden="true" />
            <h3 className="font-serif text-base font-semibold text-[#2C2623]">
              กรณีมีคู่สมรสชาวต่างชาติ
            </h3>
          </div>
          <ul className="text-xs text-[#5C534C] space-y-1.5 list-disc pl-4 leading-relaxed">
            <li>หนังสือเดินทาง (Passport) ตัวจริง พร้อมสำเนาหน้าข้อมูลและตราประทับเข้าเมือง</li>
            <li>หนังสือรับรองความเป็นโสด (Affirmation of Freedom to Marry) ออกโดยสถานทูตในไทย</li>
            <li>นำหนังสือรับรองไป <strong>แปลเป็นภาษาไทย</strong> และส่งรับรองเอกสารที่ <strong>กรมการกงสุล กระทรวงการต่างประเทศ</strong></li>
            <li>ควรเตรียมล่ามหากคู่สมรสต่างชาติไม่สื่อสารภาษาไทย (ตรวจสอบเงื่อนไขกับเขต/อำเภอ)</li>
          </ul>
        </article>

        {/* 4. Fees & 5. Prenuptial Agreement */}
        <article className="bg-white border border-[#E6DDD1] rounded-2xl p-5 space-y-3">
          <div>
            <div className="flex items-center gap-2 text-[#5F7A61]">
              <Wallet className="w-4 h-4 shrink-0" aria-hidden="true" />
              <h3 className="font-serif text-base font-semibold text-[#2C2623]">ค่าธรรมเนียมเบื้องต้น</h3>
            </div>
            <ul className="mt-1.5 text-xs text-[#5C534C] space-y-1 list-disc pl-4 leading-relaxed">
              <li>จดทะเบียนในสำนักงานเขต / ที่ว่าการอำเภอ: <strong>ไม่มีค่าธรรมเนียม (ฟรี)</strong></li>
              <li>จดทะเบียนนอกสถานที่: <strong>200 บาท</strong> และจัดเตรียมพาหนะรับ-ส่งนายทะเบียนตามระเบียบ</li>
            </ul>
          </div>

          <div className="pt-3 border-t border-[#EFE9DF]">
            <div className="flex items-center gap-2 text-[#964B5B]">
              <Scale className="w-4 h-4 shrink-0" aria-hidden="true" />
              <h3 className="font-serif text-base font-semibold text-[#2C2623]">
                สัญญาก่อนสมรส (ถ้าต้องการ)
              </h3>
            </div>
            <p className="mt-1.5 text-xs text-[#5C534C] leading-relaxed">
              หากต้องการทำสัญญาก่อนสมรส ต้องจัดทำเป็นหนังสือให้เรียบร้อย <strong>ก่อนวันจดทะเบียน</strong> และยื่นจดแจ้งลงในทะเบียนสมรส <strong>พร้อมกันในขณะที่จดทะเบียนสมรส</strong> (มีพยานรับรองอย่างน้อย 2 คน)
            </p>
          </div>
        </article>
      </div>

      {/* Interactive Registration Checklist */}
      <section className="bg-white border border-[#E6DDD1] rounded-2xl p-5 sm:p-6">
        <div className="pb-4 border-b border-[#EFE9DF] flex items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-lg font-semibold text-[#2C2623]">
              เช็กลิสต์เตรียมเอกสารและขั้นตอนจดทะเบียนสมรส
            </h2>
            <p className="text-xs text-[#6B6058] mt-0.5">
              ติ๊กเช็กเมื่อเตรียมเสร็จ หรือเพิ่มรายการเฉพาะของคู่คุณได้
            </p>
          </div>
        </div>

        {registrationItems.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#8C7F75]">ยังไม่มีรายการเช็กลิสต์จดทะเบียนสมรส</p>
        ) : (
          <ul className="divide-y divide-[#EFE9DF]">
            {registrationItems.map((item) => (
              <li key={item.id} className="py-3.5 flex items-start justify-between gap-3">
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() =>
                    onSaveItem(item.id, {
                      kind: 'registration',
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
                    onClick={() => onDeleteItem(item.id)}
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

      <ModalDialog open={modalOpen} title="เพิ่มรายการเตรียมจดทะเบียนสมรส" onClose={() => setModalOpen(false)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!title.trim()) return;
            await onSaveItem(null, {
              kind: 'registration',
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
            <label htmlFor="reg-title" className={LABEL_CLASS}>ชื่อเอกสารหรือขั้นตอน *</label>
            <input
              id="reg-title"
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
              <label htmlFor="reg-due" className={LABEL_CLASS}>กำหนดวัน</label>
              <input
                id="reg-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="reg-assignee" className={LABEL_CLASS}>ผู้รับผิดชอบ</label>
              <input
                id="reg-assignee"
                type="text"
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                maxLength={120}
                className={INPUT_CLASS}
              />
            </div>
          </div>
          <div>
            <label htmlFor="reg-notes" className={LABEL_CLASS}>หมายเหตุ</label>
            <textarea
              id="reg-notes"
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
