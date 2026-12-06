import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  Headphones,
  ListChecks,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { api, resolveAssetUrl } from "@/utils/api";
import { API_ENDPOINTS } from "@/utils/endpoints";
import { getClosingGreeting } from "@/utils/greetings";
import { request } from "@/utils/request";
import { useAuth } from "@/context/AuthContext";
import { COURSE_LEVELS } from "@/config/resources";
import useDebounce from "@/hooks/useDebounce";
import AsyncResourceSelect from "@/components/AsyncResourceSelect";
import MediaUploadField from "@/components/MediaUploadField";
import Modal from "@/components/Modal";

const STAFF = ["owner", "admin_pusat", "admin_cabang"];
const LEVELS = ["Semua", ...COURSE_LEVELS];

const createEmptyTrack = () => ({
  id: `track-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  title: "",
  chapter: "",
  meeting: "",
  audio_url: "",
});

const parseLevelList = (row) => {
  if (Array.isArray(row?.levels) && row.levels.length) return row.levels;
  return String(row?.level || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
};

const parseTracks = (row) => {
  if (Array.isArray(row?.audio_items) && row.audio_items.length) {
    return row.audio_items.map((t, i) => ({
      id: t.id || `track-${row.id || "item"}-${i + 1}`,
      title: t.title || "",
      chapter: t.chapter || "",
      meeting: t.meeting || "",
      audio_url: t.audio_url || "",
    }));
  }
  if (row?.audio_url) {
    return [
      {
        id: `legacy-${row.id || 1}`,
        title: row.title || "Audio 1",
        chapter: "",
        meeting: "",
        audio_url: row.audio_url,
      },
    ];
  }
  return [createEmptyTrack()];
};

const formatBabLabel = (v) => {
  const s = String(v || "").trim();
  if (!s) return "";
  return /^(bab|chapter|unit)\b/i.test(s) ? s : `Bab ${s}`;
};

const formatMeetingLabel = (v) => {
  const s = String(v || "").trim();
  if (!s) return "";
  return /^(meeting|pertemuan|sesi)\b/i.test(s) ? s : `Meeting ${s}`;
};

export default function AudioListening() {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [studentLevels, setStudentLevels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [levelFilter, setLevelFilter] = useState("Semua");
  const [search, setSearch] = useState("");
  const debounced = useDebounce(search, 300);

  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({
    title: "",
    levels: [COURSE_LEVELS[0]],
    module_name: "",
    audio_items: [createEmptyTrack()],
    description: "",
    branch_id: null,
    branch_name: "",
  });
  const [saving, setSaving] = useState(false);

  // Quick modal untuk tambah/edit 1 baris audio langsung dari kartu to-do
  const [trackModal, setTrackModal] = useState(null); // { row, index (null=baru), track }
  const [savingTrack, setSavingTrack] = useState(false);

  // State checklist to-do per user + expand teks deskripsi panjang
  const doneStorageKey = `adls_audio_todo_done_${user?.id || "guest"}`;
  const [doneTracks, setDoneTracks] = useState(() => {
    try {
      const saved = localStorage.getItem(doneStorageKey);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [expandedDesc, setExpandedDesc] = useState({});

  const canManage = [...STAFF, "tutor"].includes(user.role);
  const isScopedLearner = ["siswa", "ortu"].includes(user.role);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(API_ENDPOINTS.AUDIO_MATERIALS.LIST, {
        params: {
          limit: 100,
          search: debounced || undefined,
          level: levelFilter === "Semua" ? undefined : levelFilter,
        },
      });
      setRows(data.data || []);
      if (Array.isArray(data.meta?.student_levels)) {
        setStudentLevels(data.meta.student_levels);
      }
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [levelFilter, debounced]);

  const toggleTrackDone = (materialId, trackId) => {
    const key = `${materialId}:${trackId}`;
    setDoneTracks((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (!next[key]) delete next[key];
      try {
        localStorage.setItem(doneStorageKey, JSON.stringify(next));
      } catch {
        /* ignore quota errors */
      }
      return next;
    });
  };

  const openModal = (row = null) => {
    setModal(row ? { row } : {});
    if (row) {
      const lvls = parseLevelList(row);
      setForm({
        title: row.title || "",
        levels: lvls.length ? lvls : [COURSE_LEVELS[0]],
        module_name: row.module_name || "",
        audio_items: parseTracks(row),
        description: row.description || "",
        branch_id: row.branch_id || null,
        branch_name: row.branch_name || "",
      });
    } else {
      setForm({
        title: "",
        levels: [COURSE_LEVELS[0]],
        module_name: "",
        audio_items: [createEmptyTrack()],
        description: "",
        branch_id: user.branch_id || null,
        branch_name: user.branch_name || "",
      });
    }
  };

  const toggleFormLevel = (lv) => {
    setForm((prev) => {
      const exists = prev.levels.includes(lv);
      const next = exists ? prev.levels.filter((x) => x !== lv) : [...prev.levels, lv];
      return { ...prev, levels: next };
    });
  };

  const updateFormTrack = (idx, field, val) => {
    setForm((prev) => ({
      ...prev,
      audio_items: prev.audio_items.map((t, i) => (i === idx ? { ...t, [field]: val } : t)),
    }));
  };

  const addFormTrack = () => {
    setForm((prev) => ({
      ...prev,
      audio_items: [...prev.audio_items, createEmptyTrack()],
    }));
  };

  const removeFormTrack = (idx) => {
    setForm((prev) => {
      if (prev.audio_items.length <= 1) return prev;
      return {
        ...prev,
        audio_items: prev.audio_items.filter((_, i) => i !== idx),
      };
    });
  };

  const save = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.error("Judul materi audio wajib diisi");
      return;
    }
    if (!form.levels.length) {
      toast.error("Pilih minimal 1 level");
      return;
    }
    const validTracks = form.audio_items
      .map((t) => ({
        ...t,
        title: t.title.trim(),
        chapter: t.chapter.trim(),
        meeting: t.meeting.trim(),
        audio_url: t.audio_url.trim(),
      }))
      .filter((t) => t.audio_url);

    if (!validTracks.length) {
      toast.error("Minimal 1 file atau link audio wajib diisi");
      return;
    }
    if (validTracks.length !== form.audio_items.length) {
      toast.error("Pastikan semua baris audio sudah memiliki file atau link audio (atau hapus baris yang kosong)");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: form.title,
        levels: form.levels,
        level: form.levels.join(", "),
        module_name: form.module_name,
        audio_url: validTracks[0].audio_url,
        audio_items: validTracks,
        description: form.description,
        branch_id: form.branch_id || null,
      };
      await request(
        () =>
          modal.row
            ? api.put(API_ENDPOINTS.AUDIO_MATERIALS.DETAIL(modal.row.id), payload)
            : api.post(API_ENDPOINTS.AUDIO_MATERIALS.LIST, payload),
        { success: getClosingGreeting(user.role, "Materi audio listening berhasil disimpan.") }
      );
      setModal(null);
      load();
    } catch {
      /* toast handled */
    } finally {
      setSaving(false);
    }
  };

  const openTrackModal = (row, index = null) => {
    const tracks = parseTracks(row);
    const existing = index !== null ? tracks[index] : null;
    setTrackModal({
      row,
      index,
      track: existing ? { ...existing } : createEmptyTrack(),
    });
  };

  const saveSingleTrack = async (e) => {
    e.preventDefault();
    if (!trackModal) return;
    const { row, index, track } = trackModal;
    if (!track.audio_url.trim()) {
      toast.error("File atau link audio wajib diisi");
      return;
    }
    const currentTracks = parseTracks(row).filter((t) => t.audio_url);
    const cleanTrack = {
      ...track,
      title: track.title.trim(),
      chapter: track.chapter.trim(),
      meeting: track.meeting.trim(),
      audio_url: track.audio_url.trim(),
    };
    const nextTracks =
      index !== null
        ? currentTracks.map((t, i) => (i === index ? cleanTrack : t))
        : [...currentTracks, cleanTrack];

    setSavingTrack(true);
    try {
      await request(
        () =>
          api.put(API_ENDPOINTS.AUDIO_MATERIALS.DETAIL(row.id), {
            audio_items: nextTracks,
            audio_url: nextTracks[0].audio_url,
          }),
        { success: index !== null ? "Audio berhasil diperbarui." : "Audio berhasil ditambahkan." }
      );
      setTrackModal(null);
      load();
    } catch {
      /* toast handled */
    } finally {
      setSavingTrack(false);
    }
  };

  const removeSingleTrack = (row, index) => {
    const currentTracks = parseTracks(row).filter((t) => t.audio_url);
    if (currentTracks.length <= 1) {
      toast.error("Materi minimal harus punya 1 audio. Gunakan tombol hapus materi di pojok kanan atas jika ingin menghapus seluruh kartu.");
      return;
    }
    const target = currentTracks[index];
    const label = [formatBabLabel(target?.chapter), formatMeetingLabel(target?.meeting), target?.title]
      .filter(Boolean)
      .join(" · ") || `Audio #${index + 1}`;
    toast(
      (t) => (
        <div className="text-sm">
          <p className="mb-2 font-medium">Hapus item audio "{label}"?</p>
          <div className="flex gap-2">
            <button
              className="btn-primary !bg-none !bg-red-600 !px-3 !py-1"
              onClick={async () => {
                toast.dismiss(t.id);
                const nextTracks = currentTracks.filter((_, i) => i !== index);
                await request(
                  () =>
                    api.put(API_ENDPOINTS.AUDIO_MATERIALS.DETAIL(row.id), {
                      audio_items: nextTracks,
                      audio_url: nextTracks[0].audio_url,
                    }),
                  { success: "Item audio berhasil dihapus." }
                );
                load();
              }}
            >
              Hapus
            </button>
            <button className="btn-ghost !px-3 !py-1" onClick={() => toast.dismiss(t.id)}>
              Batal
            </button>
          </div>
        </div>
      ),
      { duration: Infinity }
    );
  };

  const remove = (row) => {
    toast(
      (t) => (
        <div className="text-sm">
          <p className="mb-2 font-medium">Hapus materi audio "{row.title}"?</p>
          <div className="flex gap-2">
            <button
              className="btn-primary !bg-none !bg-red-600 !px-3 !py-1"
              onClick={async () => {
                toast.dismiss(t.id);
                await request(() => api.delete(API_ENDPOINTS.AUDIO_MATERIALS.DETAIL(row.id)), {
                  success: getClosingGreeting(user.role, "Materi audio berhasil dihapus."),
                });
                load();
              }}
            >
              Hapus
            </button>
            <button className="btn-ghost !px-3 !py-1" onClick={() => toast.dismiss(t.id)}>
              Batal
            </button>
          </div>
        </div>
      ),
      { duration: Infinity }
    );
  };

  // Gabungkan COURSE_LEVELS dengan level tambahan jika ada data legacy pada modal edit
  const modalLevelOptions = Array.from(
    new Set([...COURSE_LEVELS, ...form.levels.filter((lv) => lv && !COURSE_LEVELS.includes(lv))])
  );

  return (
    <div className="space-y-5">
      {/* Top Header Row (Title & Action) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Audio Listening Pembelajaran</h1>
          <p className="text-sm text-slate-500">Akses audio listening modul & QRIS langsung dari website resmi ADLS</p>
        </div>
        {canManage && (
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => openModal(null)} className="btn-primary !h-9.5">
              <Plus size={16} /> Tambah Audio
            </button>
          </div>
        )}
      </div>

      {/* Dedicated Filter & Search Toolbar Card */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 sm:p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-2.5 text-slate-400" />
          <input
            className="input !h-9.5 !pl-10 text-xs rounded-xl"
            placeholder="Cari materi / modul..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {!isScopedLearner ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-slate-400 uppercase mr-1">Level:</span>
            {LEVELS.map((lv) => (
              <button
                key={lv}
                type="button"
                onClick={() => setLevelFilter(lv)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  levelFilter === lv
                    ? "bg-gradient-to-r from-brand-dark via-brand to-sky-700 text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {lv}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap items-center gap-1.5 rounded-xl bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-dark">
              <Headphones size={14} />
              <span>
                {user.role === "ortu"
                  ? "Terfilter otomatis sesuai level ananda:"
                  : "Terfilter otomatis sesuai level Anda:"}
              </span>
              {studentLevels.length > 0 ? (
                studentLevels.map((lv) => (
                  <span key={lv} className="rounded-full bg-white px-2 py-0.5 text-[11px] font-extrabold text-brand shadow-2xs">
                    {lv}
                  </span>
                ))
              ) : (
                <span className="text-slate-500 font-semibold">(Menyesuaikan data kelas/siswa)</span>
              )}
            </div>
            {studentLevels.length > 1 && (
              <div className="flex flex-wrap items-center gap-1">
                {["Semua", ...studentLevels].map((lv) => (
                  <button
                    key={lv}
                    type="button"
                    onClick={() => setLevelFilter(lv)}
                    className={`rounded-xl px-2.5 py-1 text-xs font-bold transition ${
                      levelFilter === lv
                        ? "bg-brand text-white shadow-xs"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {lv === "Semua" ? "Semua Level" : lv}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[...Array(2)].map((_, i) => (
            <div key={i} className="card h-40 animate-pulse bg-slate-100" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="card flex flex-col items-center justify-center p-12 text-center text-slate-400">
          <Headphones size={42} className="mb-2" />
          <p className="text-sm font-semibold">
            {isScopedLearner
              ? studentLevels.length
                ? `Belum ada materi audio listening untuk level ${studentLevels.join(", ")}`
                : "Level kelas Anda belum diatur, silakan hubungi Admin"
              : "Belum ada materi audio listening"}
          </p>
          <p className="mt-1 text-xs">
            {isScopedLearner
              ? "Audio akan otomatis muncul di sini sesuai level Anda setelah ditambahkan oleh Admin atau Tutor."
              : "Tutor atau Admin dapat mengunggah rekaman audio (.mp3/.wav/.m4a) atau tautan modul QRIS."}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {rows.map((item) => {
            const levelBadges = parseLevelList(item);
            const tracks = parseTracks(item).filter((t) => t.audio_url);
            const completedCount = tracks.filter((t) => !!doneTracks[`${item.id}:${t.id}`]).length;
            const descText = String(item.description || "").trim();
            const isLongDesc = descText.length > 280 || descText.split(/\r?\n/).length > 6;
            const isExpanded = !!expandedDesc[item.id];

            return (
              <div key={item.id} className="card flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand">
                        <Headphones size={22} />
                      </span>
                      <div>
                        <h3 className="text-base font-extrabold text-slate-900">{item.title}</h3>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                          {(levelBadges.length ? levelBadges : ["Umum"]).map((lv) => (
                            <span key={lv} className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-bold text-indigo-700">
                              {lv}
                            </span>
                          ))}
                          {item.module_name && <span className="font-semibold text-slate-500">· {item.module_name}</span>}
                        </div>
                      </div>
                    </div>
                    {canManage && (
                      <div className="flex shrink-0 gap-1">
                        <button type="button" onClick={() => openModal(item)} className="rounded-lg p-1.5 text-brand hover:bg-brand-50" title="Edit Materi">
                          <Pencil size={15} />
                        </button>
                        <button type="button" onClick={() => remove(item)} className="rounded-lg p-1.5 text-red-500 hover:bg-red-50" title="Hapus Materi">
                          <Trash2 size={15} />
                        </button>
                      </div>
                    )}
                  </div>

                  {descText && (
                    <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
                      <div
                        className={`whitespace-pre-line break-words text-sm leading-relaxed text-slate-700 ${
                          isLongDesc && !isExpanded ? "line-clamp-6" : ""
                        }`}
                      >
                        {descText}
                      </div>
                      {isLongDesc && (
                        <button
                          type="button"
                          onClick={() => setExpandedDesc((prev) => ({ ...prev, [item.id]: !isExpanded }))}
                          className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-brand hover:text-brand-dark"
                        >
                          {isExpanded ? (
                            <>
                              <ChevronUp size={14} /> Sembunyikan sebagian teks
                            </>
                          ) : (
                            <>
                              <ChevronDown size={14} /> Lihat teks selengkapnya
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* To-Do List Daftar Audio per Bab & Meeting */}
                <div className="mt-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                      <ListChecks size={15} className="text-brand" />
                      <span>Daftar Audio Listening ({tracks.length})</span>
                      {tracks.length > 0 && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            completedCount === tracks.length
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {completedCount}/{tracks.length} selesai
                        </span>
                      )}
                    </div>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => openTrackModal(item, null)}
                        className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand transition hover:bg-brand hover:text-white"
                      >
                        <Plus size={13} /> Tambah Audio
                      </button>
                    )}
                  </div>

                  <div className="space-y-2">
                    {tracks.map((track, idx) => {
                      const isDone = !!doneTracks[`${item.id}:${track.id}`];
                      const url = resolveAssetUrl(track.audio_url);
                      const babText = formatBabLabel(track.chapter);
                      const meetingText = formatMeetingLabel(track.meeting);

                      return (
                        <div
                          key={track.id || idx}
                          className={`rounded-xl border p-3 transition ${
                            isDone
                              ? "border-emerald-200 bg-emerald-50/40"
                              : "border-slate-200 bg-slate-50/80"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2.5 min-w-0">
                              <button
                                type="button"
                                onClick={() => toggleTrackDone(item.id, track.id)}
                                title={isDone ? "Tandai belum selesai" : "Tandai sudah didengarkan"}
                                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                                  isDone
                                    ? "border-emerald-600 bg-emerald-600 text-white"
                                    : "border-slate-300 bg-white text-transparent hover:border-brand"
                                }`}
                              >
                                <Check size={13} strokeWidth={3} />
                              </button>

                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-xs font-extrabold text-slate-400">#{idx + 1}</span>
                                  {babText && (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-sky-800">
                                      <BookOpen size={11} /> {babText}
                                    </span>
                                  )}
                                  {meetingText && (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                                      <CalendarDays size={11} /> {meetingText}
                                    </span>
                                  )}
                                  {track.title && (
                                    <span
                                      className={`text-xs font-bold ${
                                        isDone ? "text-emerald-800 line-through" : "text-slate-800"
                                      }`}
                                    >
                                      {track.title}
                                    </span>
                                  )}
                                  {!track.title && !babText && !meetingText && (
                                    <span className="text-xs font-semibold text-slate-700">Audio {idx + 1}</span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {canManage && (
                              <div className="flex shrink-0 items-center gap-0.5">
                                <button
                                  type="button"
                                  onClick={() => openTrackModal(item, idx)}
                                  className="rounded-md p-1 text-slate-500 hover:bg-white hover:text-brand"
                                  title="Edit item audio ini"
                                >
                                  <Pencil size={13} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeSingleTrack(item, idx)}
                                  className="rounded-md p-1 text-slate-400 hover:bg-white hover:text-red-500"
                                  title="Hapus item audio ini"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            )}
                          </div>

                          <div className="mt-2">
                            <audio controls src={url} className="h-9 w-full" preload="metadata" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
                  <span>Diunggah oleh {item.author_name || "Admin/Tutor"}</span>
                  <span>{item.branch_name || "Semua Cabang"}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Tambah / Edit Materi Utama (Multi Level + Multiple Audio Tracks) */}
      <Modal
        open={!!modal}
        title={modal?.row ? "Edit Audio Listening" : "Tambah Audio Listening"}
        maxWidth="max-w-2xl"
        onClose={() => setModal(null)}
      >
        <form onSubmit={save} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700">Judul Materi Audio *</label>
              <input
                className="input"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="mis. Listening Unit 1 - Greetings"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700">Nama Modul / QRIS Modul</label>
              <input
                className="input"
                value={form.module_name}
                onChange={(e) => setForm({ ...form, module_name: e.target.value })}
                placeholder="mis. Modul QRIS Book 1"
              />
            </div>
          </div>

          {/* Multi-Level Selector */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-sm font-semibold text-slate-700">
                Target Level * <span className="text-xs font-normal text-slate-400">(bisa pilih lebih dari 1)</span>
              </label>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, levels: [...COURSE_LEVELS] }))}
                  className="font-semibold text-brand hover:underline"
                >
                  Pilih Semua
                </button>
                <span className="text-slate-300">|</span>
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, levels: [] }))}
                  className="font-semibold text-slate-500 hover:underline"
                >
                  Reset
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              {modalLevelOptions.map((lv) => {
                const selected = form.levels.includes(lv);
                return (
                  <button
                    key={lv}
                    type="button"
                    onClick={() => toggleFormLevel(lv)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                      selected
                        ? "border-brand bg-brand text-white shadow-xs"
                        : "border-slate-200 bg-white text-slate-600 hover:border-brand/50"
                    }`}
                  >
                    <span
                      className={`flex h-3.5 w-3.5 items-center justify-center rounded ${
                        selected ? "bg-white/25 text-white" : "border border-slate-300"
                      }`}
                    >
                      {selected && <Check size={10} strokeWidth={3} />}
                    </span>
                    {lv}
                  </button>
                );
              })}
            </div>
          </div>

          {STAFF.includes(user.role) && user.role !== "admin_cabang" && (
            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700">Cabang (opsional, kosong = semua)</label>
              <AsyncResourceSelect
                endpoint={API_ENDPOINTS.BRANCHES.LIST}
                value={form.branch_id}
                initialLabel={form.branch_name}
                isClearable
                onChange={(opt) => setForm({ ...form, branch_id: opt ? opt.value : null, branch_name: opt ? opt.label : "" })}
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-700">
              Deskripsi / Lirik / Instruksi{" "}
              <span className="text-xs font-normal text-slate-400">(baris baru / Enter akan dipertahankan rapi)</span>
            </label>
            <textarea
              rows={5}
              className="input leading-relaxed"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder={"Contoh:\nIntro: ...\n\nVerse 1:\n..."}
            />
          </div>

          {/* Dynamic Multiple Audio To-Do List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-sm font-semibold text-slate-700">
                Daftar Audio (To-Do List per Bab & Meeting) *
              </label>
              <button
                type="button"
                onClick={addFormTrack}
                className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand hover:bg-brand hover:text-white transition"
              >
                <Plus size={14} /> Tambah Baris Audio
              </button>
            </div>

            <div className="space-y-3">
              {form.audio_items.map((track, idx) => (
                <div key={track.id || idx} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
                      Audio #{idx + 1}
                    </span>
                    {form.audio_items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeFormTrack(idx)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold text-red-500 hover:bg-red-50"
                      >
                        <Trash2 size={13} /> Hapus
                      </button>
                    )}
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">Keterangan Bab</label>
                      <input
                        className="input !h-9 text-xs"
                        value={track.chapter}
                        onChange={(e) => updateFormTrack(idx, "chapter", e.target.value)}
                        placeholder="mis. Bab 1"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">Meeting ke-</label>
                      <input
                        className="input !h-9 text-xs"
                        value={track.meeting}
                        onChange={(e) => updateFormTrack(idx, "meeting", e.target.value)}
                        placeholder="mis. Meeting 2"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">Judul Audio (opsional)</label>
                      <input
                        className="input !h-9 text-xs"
                        value={track.title}
                        onChange={(e) => updateFormTrack(idx, "title", e.target.value)}
                        placeholder="mis. Dialogue Part A"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">File Audio / Link *</label>
                    <MediaUploadField
                      mode="audio"
                      value={track.audio_url}
                      onChange={(url) => updateFormTrack(idx, "audio_url", url)}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-ghost" onClick={() => setModal(null)}>
              Batal
            </button>
            <button className="btn-primary" disabled={saving}>
              {saving && <Loader2 size={15} className="animate-spin" />}
              Simpan Audio
            </button>
          </div>
        </form>
      </Modal>

      {/* Quick Modal Tambah / Edit 1 Item Audio pada Kartu */}
      <Modal
        open={!!trackModal}
        title={trackModal?.index !== null ? "Edit Item Audio" : `Tambah Audio ke "${trackModal?.row?.title || ""}"`}
        onClose={() => setTrackModal(null)}
      >
        {trackModal && (
          <form onSubmit={saveSingleTrack} className="space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">Keterangan Bab</label>
                <input
                  className="input"
                  value={trackModal.track.chapter}
                  onChange={(e) =>
                    setTrackModal((prev) => ({ ...prev, track: { ...prev.track, chapter: e.target.value } }))
                  }
                  placeholder="mis. Bab 1"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">Meeting ke-</label>
                <input
                  className="input"
                  value={trackModal.track.meeting}
                  onChange={(e) =>
                    setTrackModal((prev) => ({ ...prev, track: { ...prev.track, meeting: e.target.value } }))
                  }
                  placeholder="mis. Meeting 2"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700">Judul Audio (opsional)</label>
              <input
                className="input"
                value={trackModal.track.title}
                onChange={(e) =>
                  setTrackModal((prev) => ({ ...prev, track: { ...prev.track, title: e.target.value } }))
                }
                placeholder="mis. Listening Exercise 1"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700">File Audio / Link *</label>
              <MediaUploadField
                mode="audio"
                value={trackModal.track.audio_url}
                onChange={(url) =>
                  setTrackModal((prev) => ({ ...prev, track: { ...prev.track, audio_url: url } }))
                }
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="btn-ghost" onClick={() => setTrackModal(null)}>
                Batal
              </button>
              <button className="btn-primary" disabled={savingTrack}>
                {savingTrack && <Loader2 size={15} className="animate-spin" />}
                Simpan Item Audio
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
