import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
  CalendarClock,
  Check,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { api } from "@/utils/api";
import { API_ENDPOINTS } from "@/utils/endpoints";
import { request } from "@/utils/request";
import { useAuth } from "@/context/AuthContext";
import useDebounce from "@/hooks/useDebounce";
import Modal from "@/components/Modal";

const HQ = ["owner", "admin_pusat"];

export default function ReschedulesPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const isOwner = user?.role === "owner";
  const isHQ = HQ.includes(user?.role);

  const [activeTab, setActiveTab] = useState(() =>
    searchParams.get("tab") === "reset" && user?.role === "owner" ? "reset" : "requests"
  );
  const [branches, setBranches] = useState([]);
  const [branchId, setBranchId] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const debounced = useDebounce(search, 300);

  const [requests, setRequests] = useState([]);
  const [loadingReq, setLoadingReq] = useState(true);
  const [decisionModal, setDecisionModal] = useState(null); // { row, action, notes }
  const [savingDecision, setSavingDecision] = useState(false);

  const [students, setStudents] = useState([]);
  const [loadingStu, setLoadingStu] = useState(false);
  const [resetBusyId, setResetBusyId] = useState(null);

  useEffect(() => {
    if (searchParams.get("tab") === "reset" && isOwner) {
      setActiveTab("reset");
    }
  }, [searchParams, isOwner]);

  useEffect(() => {
    if (!isHQ) return;
    api
      .get(API_ENDPOINTS.BRANCHES.LIST, { params: { limit: 100 } })
      .then((r) => setBranches(r.data.data || []))
      .catch(() => setBranches([]));
  }, [isHQ]);

  const loadRequests = async () => {
    setLoadingReq(true);
    try {
      const { data } = await api.get(API_ENDPOINTS.RESCHEDULES, {
        params: {
          branch_id: isHQ && branchId ? branchId : undefined,
          status: statusFilter || undefined,
          search: debounced || undefined,
        },
      });
      setRequests(data.data || []);
    } catch {
      setRequests([]);
    } finally {
      setLoadingReq(false);
    }
  };

  const loadResetStudents = async () => {
    if (!isOwner) return;
    setLoadingStu(true);
    try {
      const { data } = await api.get(API_ENDPOINTS.OWNER_RESCHEDULE_STUDENTS, {
        params: {
          branch_id: branchId || undefined,
          search: debounced || undefined,
        },
      });
      setStudents(data.data || []);
    } catch {
      setStudents([]);
    } finally {
      setLoadingStu(false);
    }
  };

  useEffect(() => {
    if (activeTab === "requests") loadRequests();
    else loadResetStudents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, branchId, statusFilter, debounced]);

  const switchTab = (tab) => {
    setActiveTab(tab);
    const next = new URLSearchParams(searchParams);
    if (tab === "reset") next.set("tab", "reset");
    else next.delete("tab");
    setSearchParams(next, { replace: true });
  };

  const submitDecision = async (e) => {
    e.preventDefault();
    if (!decisionModal) return;
    setSavingDecision(true);
    try {
      const resp = await request(() =>
        api.post(API_ENDPOINTS.RESCHEDULE_DECISION(decisionModal.row.id), {
          action: decisionModal.action,
          notes: decisionModal.notes,
        })
      );
      toast.success(resp?.message || "Keputusan reschedule berhasil disimpan.");
      setDecisionModal(null);
      loadRequests();
    } catch {
      /* handled */
    } finally {
      setSavingDecision(false);
    }
  };

  const handleCancelRow = (row) => {
    toast(
      (t) => (
        <div className="text-sm">
          <p className="mb-2 font-medium">
            Batalkan jadwal reschedule {row.student_name} ({row.new_date})?
          </p>
          <div className="flex gap-2">
            <button
              className="btn-primary !bg-none !bg-red-600 !px-3 !py-1"
              onClick={async () => {
                toast.dismiss(t.id);
                const resp = await request(() => api.post(API_ENDPOINTS.RESCHEDULE_CANCEL(row.id)));
                toast.success(resp?.message || "Jadwal reschedule dibatalkan.");
                loadRequests();
              }}
            >
              Ya, Batalkan
            </button>
            <button className="btn-ghost !px-3 !py-1" onClick={() => toast.dismiss(t.id)}>
              Tutup
            </button>
          </div>
        </div>
      ),
      { duration: Infinity }
    );
  };

  const handleResetStudent = (stu) => {
    toast(
      (t) => (
        <div className="text-sm space-y-2">
          <p className="font-semibold text-slate-900">
            Reset kuota reschedule <b>{stu.name}</b> kembali ke <b>0 / 6</b>?
          </p>
          <p className="text-xs text-slate-600">
            Periode 3 bulan (12x pertemuan) akan dimulai ulang dari hari ini. Pengajuan yang masih pending akan dibatalkan otomatis.
          </p>
          <div className="flex gap-2 pt-1">
            <button
              className="btn-primary !bg-none !bg-rose-600 !px-3 !py-1 text-xs"
              onClick={async () => {
                toast.dismiss(t.id);
                setResetBusyId(stu.id);
                try {
                  const resp = await request(() =>
                    api.post(API_ENDPOINTS.OWNER_RESET_STUDENT_RESCHEDULE, { student_id: stu.id })
                  );
                  toast.success(resp?.message || `Kuota reschedule ${stu.name} berhasil direset!`);
                  loadResetStudents();
                } finally {
                  setResetBusyId(null);
                }
              }}
            >
              Reset Sekarang
            </button>
            <button className="btn-ghost !px-3 !py-1 text-xs" onClick={() => toast.dismiss(t.id)}>
              Batal
            </button>
          </div>
        </div>
      ),
      { duration: Infinity }
    );
  };

  const pendingCount = requests.filter((r) => r.status === "pending").length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <CalendarClock size={24} className="text-brand" />
            <span>Reschedule Siswa Private</span>
          </h1>
          <p className="text-sm text-slate-500">
            ACC / Tolak pengajuan reschedule siswa (wajib persetujuan Admin Cabang / Admin Pusat / Owner)
            {isOwner ? " & Reset jatah reschedule siswa." : "."}
          </p>
        </div>

        <button
          type="button"
          onClick={() => (activeTab === "requests" ? loadRequests() : loadResetStudents())}
          className="btn-ghost !h-9.5 text-xs self-start"
        >
          <RefreshCw size={14} className={loadingReq || loadingStu ? "animate-spin" : ""} /> Refresh Data
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => switchTab("requests")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
            activeTab === "requests"
              ? "bg-gradient-to-r from-brand-dark via-brand to-sky-700 text-white shadow-sm"
              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          <CalendarClock size={14} />
          <span>Pengajuan Reschedule</span>
          {pendingCount > 0 && (
            <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black text-slate-900">
              {pendingCount} Menunggu ACC
            </span>
          )}
        </button>

        {isOwner && (
          <button
            type="button"
            onClick={() => switchTab("reset")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeTab === "reset"
                ? "bg-gradient-to-r from-rose-700 via-rose-600 to-rose-500 text-white shadow-sm"
                : "border border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100"
            }`}
          >
            <RotateCcw size={14} />
            <span>Reset Reschedule Siswa (Owner)</span>
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
        <div className="relative min-w-[220px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-2.5 text-slate-400" />
          <input
            className="input !h-9 !pl-9 text-xs"
            placeholder="Cari nama siswa / tutor / level..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {isHQ && (
          <select
            className="input !h-9 !w-auto text-xs font-semibold"
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
          >
            <option value="">Semua Cabang</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        )}

        {activeTab === "requests" && (
          <select
            className="input !h-9 !w-auto text-xs font-semibold"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">Semua Status</option>
            <option value="pending">Menunggu ACC (Pending)</option>
            <option value="confirmed">Disetujui (Confirmed)</option>
            <option value="rejected">Ditolak (Rejected)</option>
            <option value="cancelled">Dibatalkan</option>
          </select>
        )}
      </div>

      {/* TAB 1: REQUESTS LIST */}
      {activeTab === "requests" && (
        <div className="card overflow-hidden">
          {loadingReq ? (
            <div className="p-8 text-center text-sm text-slate-400">
              <Loader2 size={24} className="mx-auto mb-2 animate-spin text-brand" /> Memuat daftar reschedule...
            </div>
          ) : requests.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              Belum ada pengajuan reschedule siswa.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-bold">Siswa &amp; Kelas</th>
                    <th className="px-4 py-3 font-bold">Reschedule Ke</th>
                    <th className="px-4 py-3 font-bold">Jadwal Pengganti</th>
                    <th className="px-4 py-3 font-bold">Alasan &amp; Catatan</th>
                    <th className="px-4 py-3 font-bold">Status</th>
                    <th className="px-4 py-3 text-right font-bold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {requests.map((r) => {
                    const st = String(r.status || "confirmed").toLowerCase();
                    const isPending = st === "pending";
                    const isConfirmed = st === "confirmed" || st === "approved";
                    return (
                      <tr
                        key={r.id}
                        className={
                          isPending
                            ? "bg-amber-50/70"
                            : isConfirmed
                            ? "bg-rose-50/70 border-l-4 border-l-rose-500"
                            : "bg-slate-50/60 text-slate-500"
                        }
                      >
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">{r.student_name || `Siswa #${r.student_id}`}</div>
                          <div className="text-[11px] text-slate-600">
                            {r.class_name || "Private"} · {r.student_level || "-"}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {r.branch_name || "Pusat"} · Tutor: <b>{r.tutor_name || "-"}</b>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-black text-white">
                            Ke-{r.reschedule_seq || 1} / 6
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-rose-800">{r.new_date}</div>
                          <div className="text-[11px] font-semibold text-slate-700">{r.new_time}</div>
                          {r.original_date && (
                            <div className="text-[10px] text-slate-500">Asal: {r.original_date}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 max-w-xs">
                          <div className="text-slate-700">{r.reason || "-"}</div>
                          {r.approval_notes && (
                            <div className="mt-1 text-[10px] font-semibold text-slate-500">
                              Catatan ({r.approver_name || "Admin/Owner"}): {r.approval_notes}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              isPending
                                ? "bg-amber-100 text-amber-800"
                                : isConfirmed
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-red-100 text-red-700"
                            }`}
                          >
                            {isPending ? "Menunggu ACC" : isConfirmed ? "Disetujui" : st === "rejected" ? "Ditolak" : "Dibatalkan"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {isPending && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setDecisionModal({ row: r, action: "approve", notes: "" })}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                                >
                                  <Check size={13} /> ACC
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDecisionModal({ row: r, action: "reject", notes: "" })}
                                  className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-700"
                                >
                                  <X size={13} /> Tolak
                                </button>
                              </>
                            )}
                            {isOwner && isConfirmed && (
                              <button
                                type="button"
                                onClick={() => handleCancelRow(r)}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-50"
                                title="Batalkan reschedule ini (Owner)"
                              >
                                <Trash2 size={12} /> Batalkan
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: OWNER RESET QUOTA PER STUDENT */}
      {activeTab === "reset" && isOwner && (
        <div className="space-y-3">
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 text-xs text-rose-900">
            <b>Menu Reset Reschedule Siswa (Khusus Owner):</b> Digunakan untuk mereset kembali jatah reschedule siswa kelas Private / Karyawan menjadi <b>0 / 6</b> untuk periode 3 bulan baru (12x pertemuan). Catatan kehadiran riwayat lama tetap tersimpan aman.
          </div>

          <div className="card overflow-hidden">
            {loadingStu ? (
              <div className="p-8 text-center text-sm text-slate-400">
                <Loader2 size={24} className="mx-auto mb-2 animate-spin text-rose-600" /> Memuat daftar siswa...
              </div>
            ) : students.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-400">
                Tidak ada data siswa Private / Karyawan ditemukan.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3 font-bold">Nama Siswa</th>
                      <th className="px-4 py-3 font-bold">Cabang &amp; Tutor</th>
                      <th className="px-4 py-3 font-bold">Periode Aktif (3 Bln)</th>
                      <th className="px-4 py-3 font-bold">Terpakai / Jatah</th>
                      <th className="px-4 py-3 font-bold">Reset Terakhir</th>
                      <th className="px-4 py-3 text-right font-bold">Aksi Owner</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {students.map((st) => (
                      <tr key={st.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">{st.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {st.class_type || "Private"} · {st.level || "-"}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-700">{st.branch_name || "-"}</div>
                          <div className="text-[11px] text-slate-500">Tutor: {st.tutor_name || "-"}</div>
                        </td>
                        <td className="px-4 py-3 text-[11px] text-slate-600">
                          <div>{st.window_start} s/d {st.window_end}</div>
                          <div className="text-[10px] text-slate-400">Total pertemuan tercatat: {st.total_meetings}x</div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                              st.remaining === 0
                                ? "bg-rose-100 text-rose-800"
                                : st.used_count > 0
                                ? "bg-amber-100 text-amber-800"
                                : "bg-emerald-100 text-emerald-700"
                            }`}
                          >
                            Terpakai {st.used_count} / {st.max_limit} (Sisa {st.remaining}x)
                          </span>
                          {Number(st.pending_count || 0) > 0 && (
                            <div className="mt-1 text-[10px] font-bold text-amber-700">
                              {st.pending_count} menunggu ACC
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-[11px] text-slate-500">
                          {st.reschedule_reset_at ? String(st.reschedule_reset_at).slice(0, 10) : "-"}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            disabled={resetBusyId === st.id}
                            onClick={() => handleResetStudent(st)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-rose-700 disabled:opacity-50"
                          >
                            {resetBusyId === st.id ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : (
                              <RotateCcw size={13} />
                            )}
                            Reset Jatah (0/6)
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal ACC / Tolak Pengajuan Reschedule */}
      <Modal
        open={Boolean(decisionModal)}
        title={decisionModal?.action === "approve" ? "ACC Pengajuan Reschedule Siswa" : "Tolak Pengajuan Reschedule Siswa"}
        onClose={() => !savingDecision && setDecisionModal(null)}
      >
        {decisionModal && (
          <form onSubmit={submitDecision} className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
              <div className="font-bold text-slate-900">
                {decisionModal.row.student_name} · {decisionModal.row.class_name}
              </div>
              <div className="text-slate-600">
                Tanggal Pengganti: <b className="text-rose-700">{decisionModal.row.new_date}</b> · Jam:{" "}
                <b>{decisionModal.row.new_time}</b>
              </div>
              {decisionModal.row.reason && (
                <div className="italic text-slate-500">Alasan: "{decisionModal.row.reason}"</div>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Catatan Keputusan {decisionModal.action === "reject" ? "(Disarankan isi alasan penolakan)" : "(Opsional)"}
              </label>
              <textarea
                rows={3}
                className="input text-xs"
                placeholder="Tulis catatan keputusan untuk siswa / orang tua..."
                value={decisionModal.notes}
                onChange={(e) => setDecisionModal({ ...decisionModal, notes: e.target.value })}
              />
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setDecisionModal(null)}>
                Batal
              </button>
              <button
                type="submit"
                disabled={savingDecision}
                className={`btn-primary ${decisionModal.action === "reject" ? "!bg-none !bg-rose-600 hover:!bg-rose-700" : "!bg-none !bg-emerald-600 hover:!bg-emerald-700"}`}
              >
                {savingDecision && <Loader2 size={14} className="animate-spin" />}
                {decisionModal.action === "approve" ? "Ya, ACC Reschedule" : "Ya, Tolak Reschedule"}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
