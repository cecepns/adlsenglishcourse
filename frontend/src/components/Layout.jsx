import { useEffect, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { api } from "@/utils/api";
import { API_ENDPOINTS } from "@/utils/endpoints";
import {
  Banknote,
  BookOpenCheck,
  Building2,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CalendarOff,
  Clock,
  FileQuestion,
  FileText,
  Film,
  Gift,
  GraduationCap,
  Headphones,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquareWarning,
  Receipt,
  School,
  ShoppingBag,
  Sparkles,
  TableProperties,
  Trophy,
  UserCheck,
  UserCog,
  Video,
  Wallet,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

const STAFF = ["owner", "admin_pusat", "admin_cabang"];
const ALL = [...STAFF, "tutor", "siswa", "ortu"];

const ROLE_LABELS = {
  owner: "Owner",
  admin_pusat: "Admin Pusat",
  admin_cabang: "Admin Cabang",
  tutor: "Tutor",
  siswa: "Siswa / Karyawan",
  ortu: "Orang Tua",
};

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, roles: [...STAFF, "siswa", "ortu"], end: true },
  { to: "/", label: "Portal Tutor", icon: LayoutDashboard, roles: ["tutor"], end: true },
  { to: "/tutor_attendance", label: "Riwayat Absensi Tutor", icon: Clock, roles: [...STAFF, "tutor"] },
  { to: "/employee-attendance", label: "Absensi Karyawan", icon: UserCheck, roles: [...STAFF, "tutor"] },
  { to: "/attendance", label: "Absensi Siswa", icon: CalendarCheck, roles: ["admin_pusat", "admin_cabang", "tutor", "siswa", "ortu"] },
  {
    to: "/monthly-evaluations",
    label: "Design Laporan Belajar Setiap Kelas Bulanan",
    parentLabel: "Laporan Belajar Bulanan",
    studentLabel: "Laporan Belajar Bulanan",
    tutorLabel: "Master Penilaian Bulanan",
    icon: BookOpenCheck,
    roles: ALL,
  },
  { to: "/students", label: "Siswa", icon: GraduationCap, roles: STAFF },
  { to: "/students-database", label: "Database Siswa (Rekap)", icon: TableProperties, roles: STAFF },
  { to: "/placement-test-admin", label: "Placement Test", icon: FileQuestion, roles: [...STAFF, "tutor"] },
  { to: "/speaking-progress", label: "Speaking Before-After", icon: Sparkles, roles: [...STAFF, "tutor"] },
  { to: "/classes", label: "Kelas", icon: School, roles: [...STAFF, "tutor"] },
  { to: "/meetings", label: "Meeting Online", icon: Video, roles: ALL },
  { to: "/audio", label: "Audio Listening", icon: Headphones, roles: ALL },
  { to: "/lesson_materials", label: "Materi Pembelajaran", icon: FileText, roles: [...STAFF, "tutor"] },
  {
    to: "/learning_reports",
    label: "Laporan Belajar",
    parentLabel: "Laporan Belajar Harian",
    studentLabel: "Laporan Belajar Harian",
    tutorLabel: "Laporan Belajar Bulanan",
    icon: CalendarCheck,
    roles: ALL,
  },
  { to: "/videos", label: "Project Video", icon: Film, roles: ALL },
  { to: "/achievements", label: "Prestasi Nilai 100", icon: Trophy, roles: [...STAFF, "tutor", "ortu"] },
  { to: "/bills", label: "Tagihan SPP", icon: Receipt, roles: [...STAFF, "ortu"] },
  { to: "/referrals", label: "Komisi Referral", icon: Gift, roles: [...STAFF, "ortu"] },
  { to: "/products", label: "Katalog & Order", icon: ShoppingBag, roles: ALL },
  { to: "/payroll", label: "Payroll Tutor", icon: Banknote, roles: ["owner", "admin_pusat"] },
  { to: "/expenses", label: "Pengeluaran", icon: Wallet, roles: STAFF },
  { to: "/leaves", label: "Izin & Cuti", studentLabel: "Izin", icon: CalendarOff, roles: ["owner", "admin_pusat", "admin_cabang", "tutor", "siswa"] },
  { to: "/reschedules", label: "Reschedule Siswa", icon: CalendarClock, roles: STAFF },
  { to: "/complaints", label: "Komplen", icon: MessageSquareWarning, roles: ALL },
  { to: "/academic-calendar", label: "Kalender Akademik", icon: CalendarDays, roles: ALL },
  { to: "/announcements", label: "Pusat Informasi", icon: Megaphone, roles: ALL },
  { to: "/users", label: "Manajemen Users", icon: UserCog, roles: STAFF },
  { to: "/branches", label: "Cabang", icon: Building2, roles: STAFF },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [childrenNames, setChildrenNames] = useState(user?.children_names || []);

  useEffect(() => {
    if (user?.role === "ortu") {
      if (user?.children_names?.length) {
        setChildrenNames(user.children_names);
      } else {
        api
          .get(API_ENDPOINTS.MY_STUDENTS)
          .then((r) => setChildrenNames((r.data.data || []).map((s) => s.name).filter(Boolean)))
          .catch(() => {});
      }
    }
  }, [user?.role, user?.children_names]);

  const childrenLabel = childrenNames.join(", ");

  const linkClass = ({ isActive }) =>
    `flex items-center gap-3.5 rounded-xl px-4 py-3 text-base font-semibold transition-all ${
      isActive
        ? "bg-gradient-to-r from-brand-dark via-brand to-sky-700 text-white shadow-md shadow-brand/25"
        : "text-slate-700 hover:bg-slate-100 hover:text-brand-dark"
    }`;

  const items = NAV_ITEMS.filter((item) => item.roles.includes(user.role));

  return (
    <div className="flex min-h-screen bg-slate-100">
      {open && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 backdrop-blur-[1px] lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-screen w-72 shrink-0 flex-col border-r border-slate-200 bg-white transition-transform duration-300 lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="ADLS" className="h-11 w-11 rounded-xl object-contain" />
            <div>
              <div className="text-base font-extrabold leading-tight text-brand-dark">ADLS English</div>
              <div className="text-xs font-medium text-slate-400">Course Management</div>
            </div>
          </div>
          <button
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
            onClick={() => setOpen(false)}
            aria-label="Tutup menu"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain p-4" onClick={() => setOpen(false)}>
          {items.map((item) => {
            const label =
              user.role === "siswa" && item.studentLabel
                ? item.studentLabel
                : user.role === "ortu" && item.parentLabel
                ? item.parentLabel
                : user.role === "tutor" && item.tutorLabel
                ? item.tutorLabel
                : item.label;
            return (
              <NavLink key={item.to + label} to={item.to} end={item.end} className={linkClass}>
                <item.icon size={20} className="shrink-0" />
                <span className="leading-snug">{label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="shrink-0 border-t border-slate-100 p-4">
          <div className="rounded-xl bg-gradient-to-r from-brand-50 to-sky-50 px-3.5 py-2.5 border border-brand-light/30">
            <div className="truncate text-sm font-bold text-slate-800">{user.name}</div>
            {user.role === "ortu" && childrenLabel && (
              <div className="mt-0.5 truncate text-xs font-bold text-brand-dark" title={childrenLabel}>
                {childrenLabel}
              </div>
            )}
            <div className="mt-0.5 text-[11px] font-semibold text-brand">
              {ROLE_LABELS[user.role] || user.role}
              {user.branch_name ? ` · ${user.branch_name}` : user.role === "tutor" ? " · Multi-Cabang" : ""}
            </div>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col lg:pl-72">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3.5 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              onClick={() => setOpen(true)}
              aria-label="Buka menu"
            >
              <Menu size={22} />
            </button>
            <span className="text-base font-extrabold text-brand-dark sm:text-lg">ADLS English Course</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2.5 sm:flex">
              <div className="text-right leading-tight">
                <div className="text-sm font-bold text-slate-800">{user.name}</div>
                {user.role === "ortu" && childrenLabel && (
                  <div className="max-w-[220px] truncate text-[11px] font-semibold text-brand" title={`Siswa: ${childrenLabel}`}>
                    {childrenLabel}
                  </div>
                )}
              </div>
              <span className="rounded-full bg-gradient-to-r from-brand-dark via-brand to-sky-700 px-3 py-1 text-xs font-bold text-white shadow-sm">
                {ROLE_LABELS[user.role] || user.role}
                {user.branch_name ? ` · ${user.branch_name}` : ""}
              </span>
            </div>
            <button
              onClick={logout}
              aria-label="Keluar"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
            >
              <LogOut size={16} />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
          <footer className="mt-8 border-t border-slate-200/80 pt-4 text-center text-xs font-semibold text-slate-400">
            PT. ADLS Solusi Indonesia
          </footer>
        </main>
      </div>
    </div>
  );
}