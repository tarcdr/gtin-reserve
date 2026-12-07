export default function DatabaseErrorContent({ message, procedure, onClose }) {
    return (
        <div className="text-left font-normal text-slate-700">
            <div className="flex items-start gap-4 border-b border-slate-100 px-6 py-6 sm:px-8">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-red-600" aria-hidden="true">
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9" /><path d="M12 7v6m0 3v1" /></svg>
                </span>
                <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-widest text-red-600">Database Error</p>
                    <h3 className="mt-1 text-xl font-semibold text-slate-900">ไม่สามารถดำเนินการให้เสร็จสมบูรณ์</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-500">กรุณาตรวจสอบรายละเอียดข้อผิดพลาดด้านล่าง</p>
                </div>
                <button type="button" onClick={onClose} aria-label="ปิดข้อความผิดพลาด" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-400">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6" /></svg>
                </button>
            </div>
            <div className="space-y-5 px-6 py-6 sm:px-8">
                <div className="rounded-xl border border-red-100 bg-red-50 p-4">
                    <p className="text-sm font-semibold text-red-800">รายละเอียดข้อผิดพลาด</p>
                    <p role="alert" className="mt-2 whitespace-pre-wrap break-words text-sm leading-7 text-red-900">{message}</p>
                </div>
                <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Procedure ที่เรียก</p>
                    <p className="mt-2 break-all rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 font-mono text-sm leading-6 text-slate-800">{procedure || 'ไม่มีข้อมูลชื่อ Procedure จากระบบ'}</p>
                </div>
                <p className="text-sm leading-6 text-slate-500">หากยังพบปัญหา กรุณาส่งข้อความนี้พร้อมชื่อ Procedure ให้ผู้ดูแลระบบตรวจสอบ</p>
            </div>
            <div className="flex justify-end border-t border-slate-100 bg-slate-50 px-6 py-4 sm:px-8">
                <button type="button" onClick={onClose} className="rounded-lg bg-slate-800 px-6 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-500 focus:ring-offset-2">ปิดหน้าต่าง</button>
            </div>
        </div>
    );
}
