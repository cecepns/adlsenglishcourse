import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Info,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { api } from "@/utils/api";
import { API_ENDPOINTS } from "@/utils/endpoints";
import { request } from "@/utils/request";
import { useAuth } from "@/context/AuthContext";
import Modal from "@/components/Modal";
import DatePickerInput from "@/components/DatePickerInput";

const MONTHS_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const WEEKDAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

// Palet kategori lembut & harmonis dengan tema biru ADLS (tidak mencolok)
export const CALENDAR_CATEGORIES = [
  {
    key: "libur",
    label: "Libur & Cuti",
    badge: "bg-rose-50 text-rose-700 border-rose-200",
    pill: "bg-rose-50/90 text-rose-700 border-rose-200/80",
    cellTint: "bg-rose-50/40",
    dot: "bg-rose-400",
  },
  {
    key: "ujian",
    label: "Ujian / Assessment",
    badge: "bg-amber-50 text-amber-800 border-amber-200",
    pill: "bg-amber-50/90 text-amber-800 border-amber-200/80",
    cellTint: "bg-amber-50/40",
    dot: "bg-amber-400",
  },
  {
    key: "tugas",
    label: "Video Project / Tugas",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    pill: "bg-emerald-50/90 text-emerald-700 border-emerald-200/80",
    cellTint: "bg-emerald-50/40",
    dot: "bg-emerald-400",
  },
  {
    key: "lomba",
    label: "Lomba / Kompetisi",
    badge: "bg-violet-50 text-violet-700 border-violet-200",
    pill: "bg-violet-50/90 text-violet-700 border-violet-200/80",
    cellTint: "bg-violet-50/40",
    dot: "bg-violet-400",
  },
  {
    key: "kuis",
    label: "Kuis / Mini Test",
    badge: "bg-sky-50 text-sky-700 border-sky-200",
    pill: "bg-sky-50/90 text-sky-700 border-sky-200/80",
    cellTint: "bg-sky-50/40",
    dot: "bg-sky-400",
  },
  {
    key: "event",
    label: "Event / Kegiatan",
    badge: "bg-indigo-50 text-indigo-700 border-indigo-200",
    pill: "bg-indigo-50/90 text-indigo-700 border-indigo-200/80",
    cellTint: "bg-indigo-50/40",
    dot: "bg-indigo-400",
  },
];

const CAT_MAP = Object.fromEntries(CALENDAR_CATEGORIES.map((c) => [c.key, c]));

const getCategoryStyle = (key) => CAT_MAP[key] || CAT_MAP.event;

const pad2 = (n) => String(n).padStart(2, "0");

function formatHumanDateRange(startStr, endStr) {
  if (!startStr) return "-";
  const [sy, sm, sd] = startStr.split("-").map(Number);
  const [ey, em, ed] = (endStr || startStr).split("-").map(Number);
  if (startStr === (endStr || startStr)) {
    return `${sd} ${MONTHS_ID[sm - 1]} ${sy}`;
  }
  if (sy === ey && sm === em) {
    return `${sd}–${ed} ${MONTHS_ID[sm - 1]} ${sy}`;
  }
  return `${sd} ${SHORT_MONTHS[sm - 1]} – ${ed} ${SHORT_MONTHS[em - 1]} ${ey}`;
}

export default function AcademicCalendarPage() {
  const { user } = useAuth();
  const canEdit = ["owner", "admin_pusat"].includes(user?.role);

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1); // 1-12
  const [categoryFilter, setCategoryFilter] = useState("");
  const [events, setEvents] = useState([]);
  const [monthCounts, setMonthCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState(null);

  const autoSwitchedRef = useRef(false);
  const userChangedYearRef = useRef(false);

  // Add / Edit modal (Owner & Admin Pusat)
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: "",
    category: "event",
    start_date: "",
    end_date: "",
    description: "",
  });

  const loadCalendar = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(API_ENDPOINTS.ACADEMIC_CALENDAR.LIST, {
        params: {
          year,
          month,
          ...(categoryFilter ? { category: categoryFilter } : {}),
        },
      });
      const payload = data.data || {};
      // Jika tahun sekarang masih kosong dan user belum memilih tahun manual, otomatis arahkan ke 2027 (draft resmi ADLS)
      if (
        !autoSwitchedRef.current &&
        !userChangedYearRef.current &&
        Number(payload.total_year_events || 0) === 0 &&
        year !== 2027
      ) {
        autoSwitchedRef.current = true;
        setYear(2027);
        setMonth(1);
        return;
      }
      setEvents(payload.events || []);
      setMonthCounts(payload.month_counts || {});
    } catch {
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, [year, month, categoryFilter]);

  useEffect(() => {
    loadCalendar();
  }, [loadCalendar]);

  const handleYearChange = (nextYear) => {
    userChangedYearRef.current = true;
    setYear(Number(nextYear));
    setSelectedDay(null);
  };

  const handlePrevMonth = () => {
    setSelectedDay(null);
    if (month === 1) {
      userChangedYearRef.current = true;
      setYear((y) => y - 1);
      setMonth(12);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    setSelectedDay(null);
    if (month === 12) {
      userChangedYearRef.current = true;
      setYear((y) => y + 1);
      setMonth(1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  // Build calendar grid cells for current month (7 columns, Su-Sa)
  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(year, month - 1, 1).getDay(); // 0 = Sunday
    const daysInMonth = new Date(year, month, 0).getDate();
    const cells = [];

    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ empty: true, key: `empty-start-${i}` });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${pad2(month)}-${pad2(day)}`;
      const dayEvents = events.filter((ev) => ev.start_date <= dateStr && (ev.end_date || ev.start_date) >= dateStr);
      cells.push({
        empty: false,
        key: dateStr,
        day,
        dateStr,
        events: dayEvents,
        isToday:
          year === now.getFullYear() &&
          month === now.getMonth() + 1 &&
          day === now.getDate(),
        isSunday: (firstWeekday + day - 1) % 7 === 0,
      });
    }
    const trailing = (7 - (cells.length % 7)) % 7;
    for (let i = 0; i < trailing; i++) {
      cells.push({ empty: true, key: `empty-end-${i}` });
    }
    return cells;
  }, [year, month, events, now]);

  const openCreateModal = (prefillDate = "") => {
    if (!canEdit) return;
    const defaultDate = prefillDate || `${year}-${pad2(month)}-01`;
    setEditing(null);
    setForm({
      title: "",
      category: "event",
      start_date: defaultDate,
      end_date: defaultDate,
      description: "",
    });
    setModalOpen(true);
  };

  const openEditModal = (ev) => {
    if (!canEdit) return;
    setEditing(ev);
    setForm({
      title: ev.title || "",
      category: ev.category || "event",
      start_date: ev.start_date || "",
      end_date: ev.end_date || ev.start_date || "",
      description: ev.description || "",
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.start_date) {
      return toast.error("Judul agenda dan tanggal mulai wajib diisi");
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        end_date: form.end_date && form.end_date >= form.start_date ? form.end_date : form.start_date,
      };
      if (editing) {
        await request(() => api.put(API_ENDPOINTS.ACADEMIC_CALENDAR.DETAIL(editing.id), payload), {
          success: "Agenda kalender akademik berhasil diperbarui",
        });
      } else {
        await request(() => api.post(API_ENDPOINTS.ACADEMIC_CALENDAR.LIST, payload), {
          success: "Agenda kalender akademik berhasil ditambahkan",
        });
      }
      setModalOpen(false);
      loadCalendar();
    } catch {
      /* toast handled by request */
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (ev) => {
    if (!canEdit) return;
    if (!window.confirm(`Hapus agenda "${ev.title}" dari kalender akademik?`)) return;
    try {
      await request(() => api.delete(API_ENDPOINTS.ACADEMIC_CALENDAR.DETAIL(ev.id)), {
        success: "Agenda berhasil dihapus",
      });
      loadCalendar();
    } catch {
      /* toast handled */
    }
  };

  const selectedDateStr = selectedDay ? `${year}-${pad2(month)}-${pad2(selectedDay)}` : null;
  const visibleSidebarEvents = useMemo(() => {
    if (!selectedDateStr) return events;
    return events.filter((ev) => ev.start_date <= selectedDateStr && (ev.end_date || ev.start_date) >= selectedDateStr);
  }, [events, selectedDateStr]);

  const yearOptions = useMemo(() => {
    const base = new Set([2026, 2027, 2028, year]);
    return Array.from(base).sort((a, b) => a - b);
  }, [year]);

  return (
    <div className="space-y-5">
      {/* Header Banner dengan Tema Biru ADLS */}
      <div className="card overflow-hidden border border-slate-200/80 bg-gradient-to-br from-white via-brand-50/40 to-sky-50/60 p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-brand/20 bg-brand-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-brand-dark">
              <CalendarDays size={13} className="text-brand" />
              Kalender Akademik ADLS
            </div>
            <h1 className="mt-2 text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
              Agenda &amp; Jadwal Akademik {MONTHS_ID[month - 1]} {year}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              Informasi hari libur, ujian/assessment, pengumpulan tugas video project, lomba, kuis, dan kegiatan resmi ADLS per bulan secara rinci.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Switcher Tahun */}
            <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
              {yearOptions.map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => handleYearChange(yr)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    year === yr
                      ? "bg-brand text-white shadow-xs"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {yr}
                </button>
              ))}
            </div>

            {canEdit && (
              <button
                type="button"
                onClick={() => openCreateModal()}
                className="btn-primary !py-2 !px-4 text-xs"
              >
                <Plus size={15} />
                Tambah Agenda
              </button>
            )}
          </div>
        </div>

        {/* Bar Navigasi 12 Bulan (1 Screen Per Bulan) */}
        <div className="mt-5 flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrevMonth}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-brand-50 hover:text-brand transition"
            title="Bulan Sebelumnya"
          >
            <ChevronLeft size={16} />
          </button>

          <div className="flex flex-1 items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {SHORT_MONTHS.map((label, idx) => {
              const mNum = idx + 1;
              const isActive = month === mNum;
              const count = monthCounts[mNum] || 0;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    setMonth(mNum);
                    setSelectedDay(null);
                  }}
                  className={`relative flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    isActive
                      ? "bg-gradient-to-r from-brand-dark via-brand to-sky-700 text-white shadow-sm"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-brand-50 hover:text-brand-dark"
                  }`}
                >
                  <span>{label}</span>
                  {count > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[10px] font-extrabold ${
                        isActive ? "bg-white/25 text-white" : "bg-brand-50 text-brand"
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleNextMonth}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-brand-50 hover:text-brand transition"
            title="Bulan Berikutnya"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        {/* Filter & Legend Kategori */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-slate-200/80 pt-3.5">
          <button
            type="button"
            onClick={() => setCategoryFilter("")}
            className={`rounded-full border px-3 py-1 text-[11px] font-bold transition ${
              categoryFilter === ""
                ? "border-brand bg-brand text-white"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
            }`}
          >
            Semua Kategori
          </button>
          {CALENDAR_CATEGORIES.map((cat) => {
            const active = categoryFilter === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setCategoryFilter(active ? "" : cat.key)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                  active
                    ? `${cat.badge} ring-2 ring-brand/25`
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${cat.dot}`} />
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 1-Month Screen: Grid Kalender (Kiri) + Rincian Agenda (Kanan) */}
      <div className="grid gap-5 xl:grid-cols-12">
        {/* Kalender Bulanan Rinci */}
        <div className="xl:col-span-8 card p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                {MONTHS_ID[month - 1]} {year}
              </h2>
              <p className="text-[11px] text-slate-500">
                {canEdit
                  ? "Klik tanggal mana saja untuk memfilter agenda atau menambahkan kegiatan baru pada tanggal tersebut."
                  : "Klik tanggal bertanda warna untuk melihat rincian agenda pada hari tersebut."}
              </p>
            </div>
            {selectedDay && (
              <button
                type="button"
                onClick={() => setSelectedDay(null)}
                className="rounded-lg border border-brand/20 bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand-dark hover:bg-brand-100"
              >
                Tampilkan Semua Agenda Bulan Ini
              </button>
            )}
          </div>

          {/* Nama Hari */}
          <div className="grid grid-cols-7 gap-1.5 text-center mb-1.5">
            {WEEKDAYS.map((wd, i) => (
              <div
                key={wd}
                className={`rounded-lg py-1.5 text-[11px] font-extrabold uppercase tracking-wider ${
                  i === 0 ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-600"
                }`}
              >
                {wd}
              </div>
            ))}
          </div>

          {/* Grid Tanggal */}
          {loading ? (
            <div className="flex h-80 items-center justify-center text-sm text-slate-500">
              <Loader2 size={20} className="mr-2 animate-spin text-brand" /> Memuat kalender akademik...
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-1.5">
              {calendarCells.map((cell) => {
                if (cell.empty) {
                  return <div key={cell.key} className="min-h-[82px] sm:min-h-[96px] rounded-xl bg-slate-50/70" />;
                }
                const isSelected = selectedDay === cell.day;
                const primaryCat = cell.events[0] ? getCategoryStyle(cell.events[0].category) : null;
                return (
                  <div
                    key={cell.key}
                    onClick={() => setSelectedDay(isSelected ? null : cell.day)}
                    className={`group relative flex min-h-[82px] sm:min-h-[96px] cursor-pointer flex-col rounded-xl border p-1.5 sm:p-2 transition ${
                      isSelected
                        ? "border-brand bg-brand-50/60 ring-2 ring-brand/25"
                        : primaryCat
                        ? `border-slate-200 ${primaryCat.cellTint} hover:border-brand/40`
                        : "border-slate-200/80 bg-white hover:border-brand/40 hover:bg-brand-50/20"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-extrabold ${
                          cell.isToday
                            ? "bg-brand text-white"
                            : cell.isSunday
                            ? "text-rose-600"
                            : "text-slate-700"
                        }`}
                      >
                        {cell.day}
                      </span>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openCreateModal(cell.dateStr);
                          }}
                          className="hidden h-5 w-5 items-center justify-center rounded-md bg-white text-brand shadow-2xs hover:bg-brand hover:text-white group-hover:inline-flex"
                          title={`Tambah agenda tanggal ${cell.day} ${MONTHS_ID[month - 1]}`}
                        >
                          <Plus size={12} />
                        </button>
                      )}
                    </div>

                    <div className="mt-1 space-y-1 overflow-hidden">
                      {cell.events.slice(0, 2).map((ev) => {
                        const st = getCategoryStyle(ev.category);
                        return (
                          <div
                            key={`${cell.key}-${ev.id}`}
                            className={`truncate rounded-md border px-1.5 py-0.5 text-[10px] font-bold leading-tight ${st.pill}`}
                            title={ev.title}
                          >
                            {ev.title}
                          </div>
                        );
                      })}
                      {cell.events.length > 2 && (
                        <div className="px-1 text-[10px] font-bold text-brand">
                          +{cell.events.length - 2} agenda lagi
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Panel Rincian Agenda Bulan Terpilih */}
        <div className="xl:col-span-4 card bg-slate-50/70 p-4 sm:p-5 flex flex-col">
          <div className="flex items-start justify-between gap-2 border-b border-slate-200/80 pb-3">
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                {selectedDay
                  ? `Agenda ${selectedDay} ${MONTHS_ID[month - 1]} ${year}`
                  : `Rincian Agenda ${MONTHS_ID[month - 1]} ${year}`}
              </h3>
              <p className="text-[11px] text-slate-500">
                {visibleSidebarEvents.length} agenda terjadwal
              </p>
            </div>
            {canEdit && selectedDateStr && (
              <button
                type="button"
                onClick={() => openCreateModal(selectedDateStr)}
                className="inline-flex items-center gap-1 rounded-lg bg-brand px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-brand-dark"
              >
                <Plus size={12} /> Tgl {selectedDay}
              </button>
            )}
          </div>

          <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto max-h-[540px] pr-0.5">
            {visibleSidebarEvents.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center">
                <Sparkles size={22} className="mx-auto mb-2 text-brand/50" />
                <p className="text-xs font-bold text-slate-600">
                  Belum ada agenda pada {selectedDay ? "tanggal ini" : "bulan ini"}.
                </p>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => openCreateModal(selectedDateStr || `${year}-${pad2(month)}-01`)}
                    className="mt-3 inline-flex items-center gap-1 rounded-lg border border-brand/30 bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-dark hover:bg-brand-100"
                  >
                    <Plus size={13} /> Tambah Agenda
                  </button>
                )}
              </div>
            ) : (
              visibleSidebarEvents.map((ev) => {
                const st = getCategoryStyle(ev.category);
                return (
                  <div
                    key={ev.id}
                    className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs transition hover:border-brand/30"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${st.badge}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                        {st.label}
                      </span>
                      {canEdit && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(ev)}
                            className="rounded-lg p-1 text-slate-500 hover:bg-brand-50 hover:text-brand"
                            title="Edit Agenda"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(ev)}
                            className="rounded-lg p-1 text-rose-500 hover:bg-rose-50 hover:text-rose-700"
                            title="Hapus Agenda"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="mt-2 text-xs sm:text-sm font-extrabold text-slate-900">
                      {ev.title}
                    </div>
                    <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-brand">
                      <CalendarDays size={12} />
                      <span>{formatHumanDateRange(ev.start_date, ev.end_date)}</span>
                    </div>
                    {ev.description && (
                      <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">
                        {ev.description}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="mt-4 rounded-xl border border-brand/15 bg-brand-50/70 p-3 text-[11px] text-slate-700 flex items-start gap-2">
            <Info size={14} className="mt-0.5 shrink-0 text-brand" />
            <span>
              {canEdit
                ? "Jadwal bersifat fleksibel dan dapat diperbarui kapan saja oleh Owner maupun Admin Pusat."
                : "Rolling Enrollment berlaku setiap bulan. Hubungi Admin ADLS jika terdapat pembaruan jadwal khusus cabang."}
            </span>
          </div>
        </div>
      </div>

      {/* Modal Tambah / Edit Agenda (Khusus Owner & Admin Pusat) */}
      <Modal
        open={Boolean(canEdit && modalOpen)}
        onClose={() => !saving && setModalOpen(false)}
        title={editing ? "Edit Agenda Kalender Akademik" : "Tambah Agenda Kalender Akademik"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">Judul Agenda / Kegiatan *</label>
            <input
              required
              className="input text-xs"
              placeholder="mis. Libur Hari Raya, Formative Assessment, Lomba Spelling Bee"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">Kategori Agenda *</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {CALENDAR_CATEGORIES.map((cat) => {
                const selected = form.category === cat.key;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => setForm({ ...form, category: cat.key })}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
                      selected
                        ? `${cat.badge} ring-2 ring-brand/25`
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${cat.dot}`} />
                    <span className="truncate">{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Tanggal Mulai *</label>
              <DatePickerInput
                required
                mode="date"
                value={form.start_date}
                onChange={(val) =>
                  setForm((prev) => ({
                    ...prev,
                    start_date: val,
                    end_date: !prev.end_date || prev.end_date < val ? val : prev.end_date,
                  }))
                }
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Tanggal Selesai</label>
              <DatePickerInput
                mode="date"
                value={form.end_date}
                onChange={(val) => setForm({ ...form, end_date: val })}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">Keterangan Tambahan (Opsional)</label>
            <textarea
              rows={3}
              className="input text-xs"
              placeholder="Catatan detail untuk tutor, siswa, dan orang tua..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="btn-ghost text-xs"
              disabled={saving}
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-primary !py-2 !px-4 text-xs"
            >
              {saving && <Loader2 size={14} className="animate-spin" />}
              {editing ? "Simpan Perubahan" : "Simpan Agenda"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
