import { useEffect, useState, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Download,
  Search,
  Filter,
  FileSpreadsheet,
  CheckCircle2,
  Clock,
  GraduationCap,
  Building2,
  Calendar,
  RefreshCw,
  Edit3,
  Star,
} from "lucide-react";
import { api } from "@/utils/api";
import { API_ENDPOINTS } from "@/utils/endpoints";
import { useAuth } from "@/context/AuthContext";
import { exportToExcel } from "@/utils/exportExcel";
import DatePickerInput from "@/components/DatePickerInput";
import Modal from "@/components/Modal";
import LearningJourneyRoadmap from "@/components/LearningJourneyRoadmap";
import toast from "react-hot-toast";

const rp = (n) => (Number(n || 0) > 0 ? "Rp " + Number(n).toLocaleString("id-ID") : "-");

export default function StudentsDatabase() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [branchFilter, setBranchFilter] = useState(() => searchParams.get("branch_id") || "");
  const [paymentFilter, setPaymentFilter] = useState(() => searchParams.get("payment") || "");
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get("status") || "");
  const [monthFilter, setMonthFilter] = useState(() => searchParams.get("month") || "");
  const [sortOrder, setSortOrder] = useState("desc");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [branches, setBranches] = useState([]);

  useEffect(() => {
    const qBranch = searchParams.get("branch_id");
    const qPayment = searchParams.get("payment");
    const qStatus = searchParams.get("status");
    const qMonth = searchParams.get("month");
    if (qBranch !== null && qBranch !== branchFilter) setBranchFilter(qBranch);
    if (qPayment !== null && qPayment !== paymentFilter) setPaymentFilter(qPayment);
    if (qStatus !== null && qStatus !== statusFilter) setStatusFilter(qStatus);
    if (qMonth !== null && qMonth !== monthFilter) setMonthFilter(qMonth);
  }, [searchParams]);
  const [editPriceStudent, setEditPriceStudent] = useState(null);
  const [newPrice, setNewPrice] = useState("");
  const [effectiveMonth, setEffectiveMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [savingPrice, setSavingPrice] = useState(false);
  const [roadmapModalOpen, setRoadmapModalOpen] = useState(false);

  const openEditPrice = (student) => {
    setEditPriceStudent(student);
    setNewPrice(student.pricelist || "");
    const now = new Date();
    setEffectiveMonth(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
  };

  const handleSavePrice = async (e) => {
    e?.preventDefault();
    if (!editPriceStudent) return;
    if (Number(newPrice) < 0 || isNaN(Number(newPrice))) {
      return toast.error("Nominal pricelist tidak valid");
    }
    if (!effectiveMonth) {
      return toast.error("Pilih bulan mulai berlaku");
    }
    setSavingPrice(true);
    try {
      await api.put(API_ENDPOINTS.STUDENT_PRICELIST(editPriceStudent.id), {
        pricelist: Number(newPrice),
        price: Number(newPrice),
        effective_month: effectiveMonth,
      });
      toast.success(`Pricelist berhasil diperbarui! Berlaku mulai ${effectiveMonth} ke atas.`);
      setEditPriceStudent(null);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Gagal menyimpan perubahan pricelist");
    } finally {
      setSavingPrice(false);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [resDb, resBranches] = await Promise.all([
        api.get(API_ENDPOINTS.STUDENTS_DATABASE, {
          params: {
            branch_id: branchFilter || undefined,
            month: monthFilter || undefined,
            start_date: startDate || undefined,
            end_date: endDate || undefined,
          },
        }),
        api.get(API_ENDPOINTS.BRANCHES.LIST, { params: { limit: 50 } }),
      ]);
      setData(resDb.data.data || []);
      setBranches(resBranches.data.data || []);
    } catch {
      toast.error("Gagal memuat rekap database siswa");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [branchFilter, monthFilter, startDate, endDate]);

  const filtered = useMemo(() => {
    const list = data.filter((row) => {
      const q = search.toLowerCase();
      const matchSearch =
        !search ||
        (row.student_name && row.student_name.toLowerCase().includes(q)) ||
        (row.class_name && row.class_name.toLowerCase().includes(q)) ||
        (row.tutor_name && row.tutor_name.toLowerCase().includes(q)) ||
        (row.branch_name && row.branch_name.toLowerCase().includes(q));

      const matchPay = !paymentFilter || row.payment_status === paymentFilter;
      const matchStatus = !statusFilter || row.status === statusFilter;
      return matchSearch && matchPay && matchStatus;
    });
    return [...list].sort((a, b) => {
      const da = a.joined_at || "";
      const db = b.joined_at || "";
      return sortOrder === "asc" ? da.localeCompare(db) : db.localeCompare(da);
    });
  }, [data, search, paymentFilter, statusFilter, sortOrder]);

  const exportCsv = () => {
    if (!filtered.length) return toast.error("Tidak ada data untuk diekspor");
    const cols = [
      { key: "no", label: "No." },
      { key: "student_name", label: "Student Names" },
      { key: "joined_at", label: "Join Date" },
      { key: "class_name", label: "Class" },
      { key: "level", label: "Class Level" },
      { key: "branch_name", label: "Branch" },
      { key: "pricelist", label: "Pricelist" },
      { key: "payment_status", label: "Payment" },
      { key: "payment_method", label: "Payment Method" },
      { key: "date_of_payment", label: "Date Of Payment" },
      { key: "day_1", label: "Class Day 1 Schedule" },
      { key: "day_2", label: "Class Day 2 Schedule" },
      { key: "day_3", label: "Class Day 3 Schedule" },
      { key: "time_start", label: "Class Time Start" },
      { key: "time_end", label: "Class Time End" },
      { key: "tutor_name", label: "Tutor PIC" },
      { key: "student_wa", label: "Student WhatsApp" },
      { key: "parent_wa", label: "Parent WhatsApp" },
      { key: "housing_complex", label: "Housing Complex" },
      { key: "marketing_source", label: "Marketing Source" },
    ];
    const dataToExport = filtered.map((r, idx) => ({
      no: idx + 1,
      student_name: r.student_name || "",
      joined_at: r.joined_at || "",
      class_name: r.class_name || "",
      level: r.level || "-",
      branch_name: r.branch_name || "",
      pricelist: Number(r.pricelist || 0) > 0 ? rp(r.pricelist) : "-",
      payment_status: r.payment_status || "Not Paid",
      payment_method: r.payment_method || "",
      date_of_payment: r.date_of_payment || "",
      day_1: r.day_1 || "",
      day_2: r.day_2 || "",
      day_3: r.day_3 || "",
      time_start: r.time_start || "",
      time_end: r.time_end || "",
      tutor_name: r.tutor_name || "",
      student_wa: r.student_wa || "",
      parent_wa: r.parent_wa || "",
      housing_complex: r.housing_complex || "",
      marketing_source: r.marketing_source || "",
    }));
    exportToExcel("Rekap_Database_Siswa_ADLS", cols, dataToExport);
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-brand-dark via-brand to-sky-700 p-6 text-white shadow-md">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-amber-200">
              <FileSpreadsheet size={14} /> Database Rekapitulasi Siswa
            </div>
            <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">Rekap Database Siswa ADLS</h1>
            <p className="mt-1 text-sm text-sky-100 max-w-2xl">
              Tabel rekapitulasi data siswa, pricelist SPP, status pembayaran (Paid / Not Paid), jadwal hari mengajar, dan Tutor PIC secara komprehensif.
            </p>
          </div>

          <div className="flex flex-col items-start gap-2.5 lg:items-end">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setRoadmapModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-amber-950 shadow-sm transition hover:bg-amber-300"
                title="Lihat &amp; Edit Kurikulum Roadmap Belajar (12 Bulan)"
              >
                <Star size={15} className="fill-amber-950" />
                <span>Roadmap Belajar (12 Bulan)</span>
              </button>
              <button
                onClick={exportCsv}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-brand-dark shadow-sm transition hover:bg-sky-50"
              >
                <Download size={15} />
                <span>Export Excel / CSV</span>
              </button>
              <button
                onClick={loadData}
                disabled={loading}
                className="rounded-xl bg-white/15 p-2.5 text-white hover:bg-white/20 transition disabled:opacity-50"
                title="Refresh Data"
              >
                <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
              </button>
            </div>

            {/* Filter Tanggal di Banner (PDF Hal 4) */}
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5 text-xs text-white backdrop-blur-sm">
              <span className="font-bold text-sky-100">Tanggal:</span>
              <DatePickerInput
                compact
                value={startDate}
                onChange={setStartDate}
                placeholder="Tgl Mulai"
                className="!rounded-lg !bg-white !px-2 !pl-6 !py-1 !text-xs !font-semibold !text-slate-800 !w-[112px]"
                title="Tanggal Mulai"
              />
              <span className="text-sky-200">s/d</span>
              <DatePickerInput
                compact
                value={endDate}
                onChange={setEndDate}
                placeholder="Tgl Selesai"
                className="!rounded-lg !bg-white !px-2 !pl-6 !py-1 !text-xs !font-semibold !text-slate-800 !w-[112px]"
                title="Tanggal Selesai"
              />
              {(startDate || endDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setStartDate("");
                    setEndDate("");
                  }}
                  className="ml-1 rounded-lg bg-white/20 px-2 py-1 text-[10px] font-bold text-white hover:bg-white/30"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 sm:p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="relative min-w-[240px] flex-1 sm:max-w-md">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-2.5 text-slate-400" />
          <input
            type="text"
            className="input !h-9.5 !pl-10 text-xs rounded-xl"
            placeholder="Cari nama siswa, kelas, cabang, atau tutor..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {["owner", "admin_pusat"].includes(user?.role) && (
            <select
              className="input !h-9.5 !w-auto text-xs rounded-xl"
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
            >
              <option value="">Semua Cabang</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          )}

          <select
            className="input !h-9.5 !w-auto text-xs rounded-xl"
            value={statusFilter}
            onChange={(e) => {
              const val = e.target.value;
              setStatusFilter(val);
              const next = new URLSearchParams(searchParams);
              if (val) next.set("status", val);
              else next.delete("status");
              setSearchParams(next, { replace: true });
            }}
          >
            <option value="">Semua Status Siswa</option>
            <option value="active">Hanya Siswa Aktif</option>
            <option value="inactive">Nonaktif / Keluar</option>
          </select>

          <select
            className="input !h-9.5 !w-auto text-xs rounded-xl"
            value={paymentFilter}
            onChange={(e) => {
              const val = e.target.value;
              setPaymentFilter(val);
              const next = new URLSearchParams(searchParams);
              if (val) next.set("payment", val);
              else next.delete("payment");
              setSearchParams(next, { replace: true });
            }}
          >
            <option value="">Semua Status Bayar</option>
            <option value="Paid">Hanya Paid (Lunas)</option>
            <option value="Not Paid">Hanya Not Paid (Belum Lunas)</option>
          </select>

          <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs">
            <Calendar size={13} className="text-brand shrink-0" />
            <span className="font-semibold text-slate-500">Bulan:</span>
            <div className="w-28">
              <DatePickerInput
                mode="month"
                compact
                showIcon={false}
                value={monthFilter}
                placeholder="Semua Bulan"
                isClearable
                onChange={(val) => {
                  setMonthFilter(val);
                  const next = new URLSearchParams(searchParams);
                  if (val) next.set("month", val);
                  else next.delete("month");
                  setSearchParams(next, { replace: true });
                }}
              />
            </div>
          </div>

          <select
            className="input !h-9.5 !w-auto text-xs rounded-xl"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
          >
            <option value="desc">Urutkan: Tanggal Terbaru</option>
            <option value="asc">Urutkan: Tanggal Terlama</option>
          </select>
        </div>
      </div>

      {/* Ringkasan Counter Siswa & Pembayaran (Sinkron dengan Dashboard) */}
      {(() => {
        const scopeRows = statusFilter ? data.filter((r) => r.status === statusFilter) : data;
        const paidCnt = scopeRows.filter((r) => r.payment_status === "Paid").length;
        const unpaidCnt = scopeRows.filter((r) => r.payment_status !== "Paid").length;
        return (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 font-bold text-slate-700 shadow-2xs">
              Ditampilkan: <b className="text-brand">{filtered.length} Siswa</b>
              {scopeRows.length !== filtered.length && <span className="text-slate-400 font-normal">(dari {scopeRows.length} siswa)</span>}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 font-bold text-sky-800">
              Siswa Aktif: <b>{data.filter((r) => r.status === "active").length}</b>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-bold text-emerald-800">
              Lunas (Paid){monthFilter ? ` ${monthFilter}` : ""}: <b>{paidCnt}</b>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 font-bold text-rose-800">
              Belum Lunas{monthFilter ? ` ${monthFilter}` : ""}: <b>{unpaidCnt}</b>
            </span>
          </div>
        );
      })()}

      {/* Excel Table Layout */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-amber-50/80 text-slate-800">
                <th className="border-r border-slate-200 px-3 py-3 font-extrabold text-center w-12">No.</th>
                <th className="border-r border-slate-200 px-4 py-3 font-extrabold min-w-[170px]">Student Names</th>
                <th className="border-r border-slate-200 px-4 py-3 font-extrabold min-w-[150px]">Class</th>
                <th className="border-r border-slate-200 px-3 py-3 font-extrabold text-center min-w-[80px]">Branch</th>
                <th className="border-r border-slate-200 px-3 py-3 font-extrabold text-right min-w-[115px] bg-emerald-50/70">Pricelist</th>
                <th className="border-r border-slate-200 px-3 py-3 font-extrabold text-center min-w-[90px]">Payment</th>
                <th className="border-r border-slate-200 px-3 py-3 font-extrabold text-center min-w-[100px]">Payment Method</th>
                <th className="border-r border-slate-200 px-3 py-3 font-extrabold text-center min-w-[80px]">Date Of Payment</th>
                <th className="border-r border-slate-200 px-3 py-3 font-extrabold bg-blue-50/70 min-w-[100px]">Class Day 1 Schedule</th>
                <th className="border-r border-slate-200 px-3 py-3 font-extrabold bg-blue-50/70 min-w-[100px]">Class Day 2 Schedule</th>
                <th className="border-r border-slate-200 px-3 py-3 font-extrabold bg-blue-50/70 min-w-[100px]">Class Day 3 Schedule</th>
                <th className="border-r border-slate-200 px-3 py-3 font-extrabold bg-sky-50 text-center min-w-[90px]">Class Time Start</th>
                <th className="border-r border-slate-200 px-3 py-3 font-extrabold bg-sky-50 text-center min-w-[90px]">Class Time End</th>
                <th className="px-4 py-3 font-extrabold min-w-[120px]">Tutor PIC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={14} className="py-12 text-center text-slate-400">
                    Memuat data rekap siswa...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={14} className="py-12 text-center text-slate-400">
                    Tidak ada data siswa ditemukan.
                  </td>
                </tr>
              ) : (
                filtered.map((r, idx) => {
                  const isPaid = r.payment_status === "Paid";
                  return (
                    <tr
                      key={r.id}
                      className="hover:bg-slate-50/80 transition font-medium text-slate-700"
                    >
                      <td className="border-r border-slate-100 px-3 py-2.5 text-center font-bold text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="border-r border-slate-100 px-4 py-2.5">
                        <div className="font-bold text-slate-900">{r.student_name}</div>
                        {r.joined_at && (
                          <div className="text-[10px] text-slate-400">Gabung: {r.joined_at}</div>
                        )}
                      </td>
                      <td className="border-r border-slate-100 px-4 py-2.5 text-slate-800">
                        <div className="font-semibold text-slate-900">{r.class_name || "-"}</div>
                        {r.level && r.level !== "-" && (
                          <span className="inline-block mt-0.5 rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-bold text-brand border border-sky-200">
                            {r.level}
                          </span>
                        )}
                      </td>
                      <td className="border-r border-slate-100 px-3 py-2.5 text-center font-semibold text-slate-600">
                        {r.branch_name}
                      </td>
                      <td className="border-r border-slate-100 px-3 py-2.5 text-right font-extrabold text-emerald-800 bg-emerald-50/20 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <span>{rp(r.pricelist)}</span>
                          {user?.role === "owner" && (
                            <button
                              type="button"
                              onClick={() => openEditPrice(r)}
                              title="Ubah Pricelist & Jadwalkan Bulan Efektif (Khusus Owner)"
                              className="inline-flex items-center justify-center p-1 rounded-md text-emerald-700 hover:text-emerald-950 hover:bg-emerald-200/80 transition"
                            >
                              <Edit3 size={13} />
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="border-r border-slate-100 px-3 py-2.5 text-center">
                        {isPaid ? (
                          <span className="inline-block rounded bg-emerald-400 px-2 py-0.5 text-[11px] font-black tracking-wide text-emerald-950 shadow-sm">
                            Paid
                          </span>
                        ) : (
                          <span className="inline-block rounded bg-fuchsia-300 px-2 py-0.5 text-[11px] font-black tracking-wide text-fuchsia-950 shadow-sm">
                            Not Paid
                          </span>
                        )}
                      </td>
                      <td className="border-r border-slate-100 px-3 py-2.5 text-center text-slate-600">
                        {r.payment_method || "-"}
                      </td>
                      <td className="border-r border-slate-100 px-3 py-2.5 text-center font-bold text-slate-700">
                        {r.date_of_payment || "-"}
                      </td>
                      <td className="border-r border-slate-100 px-3 py-2.5 text-slate-700">
                        {r.day_1 || "-"}
                      </td>
                      <td className="border-r border-slate-100 px-3 py-2.5 text-slate-700">
                        {r.day_2 || "-"}
                      </td>
                      <td className="border-r border-slate-100 px-3 py-2.5 text-slate-700">
                        {r.day_3 || "-"}
                      </td>
                      <td className="border-r border-slate-100 px-3 py-2.5 text-center font-semibold text-slate-700">
                        {r.time_start || "-"}
                      </td>
                      <td className="border-r border-slate-100 px-3 py-2.5 text-center font-semibold text-slate-700">
                        {r.time_end || "-"}
                      </td>
                      <td className="px-4 py-2.5 font-bold text-brand-dark">
                        {r.tutor_name || "-"}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Summary */}
        <div className="flex flex-wrap items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500">
          <div>
            Total data siswa: <b>{filtered.length}</b> (Paid: <b>{filtered.filter((x) => x.payment_status === "Paid").length}</b> · Not Paid: <b>{filtered.filter((x) => x.payment_status === "Not Paid").length}</b>)
          </div>
          <div className="font-semibold text-brand-dark">
            PT. ADLS Solusi Indonesia · Master Student Database
          </div>
        </div>
      </div>

      {/* Modal Ubah Pricelist Siswa (Khusus Owner) */}
      {editPriceStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Ubah Pricelist Siswa</h3>
                <p className="text-xs text-slate-500">Khusus Owner ADLS</p>
              </div>
              <button
                type="button"
                onClick={() => setEditPriceStudent(null)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold leading-none p-1"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSavePrice} className="mt-4 space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-600">Nama Siswa</label>
                <div className="mt-1 rounded-xl bg-slate-100 px-3.5 py-2 text-sm font-bold text-slate-800">
                  {editPriceStudent.student_name}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600">Cabang & Kelas</label>
                <div className="mt-1 rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-medium text-slate-700">
                  {editPriceStudent.branch_name} · {editPriceStudent.class_name} ({editPriceStudent.level || "-"})
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700">Pricelist Baru (Rp) *</label>
                <input
                  type="number"
                  step="5000"
                  min="0"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  placeholder="Contoh: 150000"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-semibold focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
                  required
                />
                <div className="mt-1 text-[11px] text-slate-500">
                  Harga saat ini: <b>{rp(editPriceStudent.pricelist)}</b>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700">Berlaku Mulai Bulan *</label>
                <input
                  type="month"
                  value={effectiveMonth}
                  onChange={(e) => setEffectiveMonth(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-semibold focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
                  required
                />
                <p className="mt-1.5 text-[11px] text-slate-500 leading-relaxed">
                  💡 <b>Contoh:</b> Jika memilih <b>{effectiveMonth}</b>, maka bulan-bulan sebelumnya tetap memakai harga lama, sedangkan <b>{effectiveMonth} ke atas</b> memakai harga baru <b>({rp(newPrice)})</b>.
                </p>
              </div>

              <div className="rounded-xl bg-sky-50 border border-sky-200 p-3 text-xs text-sky-800 leading-relaxed">
                ℹ️ Ketika harga disimpan, otomatis mengganti dan mensinkronkan semua data yang ada di semua akun (Cabang, Orang Tua, dan Admin).
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={savingPrice}
                  onClick={() => setEditPriceStudent(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingPrice}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-extrabold text-white shadow hover:bg-emerald-700 disabled:opacity-50"
                >
                  {savingPrice ? "Menyimpan…" : "SAVE"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Modal Learning Journey Roadmap 12 Bulan (Admin & Owner) */}
      <Modal
        open={roadmapModalOpen}
        onClose={() => setRoadmapModalOpen(false)}
        title="Learning Journey Roadmap (12 Bulan)"
        maxWidth="max-w-4xl"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-500">
            Kelola fokus kemampuan 12 bulan kurikulum pembelajaran ADLS English Course berdasarkan kategori level masing-masing. Perubahan otomatis muncul pada akun Tutor, Siswa, dan Orang Tua sesuai levelnya.
          </p>
          <LearningJourneyRoadmap />
          <div className="flex justify-end pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setRoadmapModalOpen(false)}
              className="btn-primary !py-2 !px-4 text-xs font-bold"
            >
              Tutup
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

