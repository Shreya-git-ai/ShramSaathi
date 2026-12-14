import { useEffect, useMemo, useState, type ComponentType } from "react";
import {
  BadgeCheck,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  Car,
  Check,
  ChevronDown,
  ChevronLeft,
  CircleHelp,
  Clock3,
  Droplets,
  Hammer,
  HardHat,
  Headphones,
  Home,
  Leaf,
  LoaderCircle,
  MapPin,
  Mic,
  Minus,
  Paintbrush,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
  UserRound,
  UsersRound,
  Volume2,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AREAS } from "./data/mock";
import { acceptJob, completeJob, decideApplication, decideHiringRequest, editJob, getAdminStats, getAdminUsers, getApplications, getComplaints, getHiringRequests, getJobs, getUserRatings, getWorkers, postJob, rejectJob, reportComplaint, resolveComplaint, sendHiringRequest, setVerified, submitRating, updateJobStatus, type AdminComplaint, type AdminUser, type EmployerApplication, type HiringRequest } from "./lib/api";
import { rankJobsForWorker, rankWorkers, scoreWorker, type MatchBreakdown } from "./lib/matching";
import type { AdminStats, Job, Skill, Worker } from "./types";
import { authApi, type AuthRole, type AuthUser } from "./lib/auth";

type Role = "landing" | "worker" | "employer" | "admin";
type Language = "en" | "kn" | "hi";
type Icon = ComponentType<{ className?: string; strokeWidth?: number }>;

const SKILLS: { id: Skill; label: string; icon: Icon }[] = [
  { id: "mason", label: "Mason", icon: Building2 },
  { id: "painter", label: "Painter", icon: Paintbrush },
  { id: "carpenter", label: "Carpenter", icon: Hammer },
  { id: "plumber", label: "Plumber", icon: Droplets },
  { id: "electrician", label: "Electrician", icon: Zap },
  { id: "helper", label: "Helper", icon: UsersRound },
  { id: "loader", label: "Loader", icon: Truck },
  { id: "driver", label: "Driver", icon: Car },
  { id: "welder", label: "Welder", icon: Sparkles },
  { id: "tile-layer", label: "Tile-layer", icon: Wrench },
  { id: "gardener", label: "Gardener", icon: Leaf },
  { id: "cleaner", label: "Cleaner", icon: Home },
];

const copy = {
  en: {
    tagline: "Work near you. Fair pay. Today.",
    worker: "Worker",
    employer: "Employer",
    admin: "Admin",
    stepWork: "What work do you do?",
    stepWhere: "Where are you?",
    stepWage: "Daily wage & availability",
    chooseMany: "Choose one or more",
    continue: "Continue",
    back: "Back",
    useLocation: "Use my location",
    chooseArea: "Choose your area",
    travel: "How far can you travel?",
    expected: "Expected daily wage",
    available: "Days you are free",
    finish: "Show me jobs",
    jobs: "Jobs",
    profile: "Profile",
    myWork: "My Work",
    nearYou: "Jobs near you",
    bestFirst: "Best matches first",
    today: "Today",
    within: "Within 5 km",
    highest: "Highest pay",
    accept: "Accept",
    reject: "Reject",
    details: "See details",
    suits: "Why this job suits you",
    employerLabel: "Employer",
    report: "Report a problem",
    upcoming: "Upcoming",
    completed: "Completed",
    noWork: "No jobs here yet",
  },
  kn: {
    tagline: "ನಿಮ್ಮ ಹತ್ತಿರ ಕೆಲಸ. ನ್ಯಾಯವಾದ ಕೂಲಿ. ಇಂದೇ.",
    worker: "ಕಾರ್ಮಿಕ",
    employer: "ಉದ್ಯೋಗದಾತ",
    admin: "ನಿರ್ವಾಹಕ",
    stepWork: "ನೀವು ಯಾವ ಕೆಲಸ ಮಾಡುತ್ತೀರಿ?",
    stepWhere: "ನೀವು ಎಲ್ಲಿದ್ದೀರಿ?",
    stepWage: "ದಿನಗೂಲಿ ಮತ್ತು ಲಭ್ಯತೆ",
    chooseMany: "ಒಂದು ಅಥವಾ ಹೆಚ್ಚು ಆಯ್ಕೆಮಾಡಿ",
    continue: "ಮುಂದೆ",
    back: "ಹಿಂದೆ",
    useLocation: "ನನ್ನ ಸ್ಥಳ ಬಳಸಿ",
    chooseArea: "ನಿಮ್ಮ ಪ್ರದೇಶ ಆಯ್ಕೆಮಾಡಿ",
    travel: "ಎಷ್ಟು ದೂರ ಹೋಗಬಹುದು?",
    expected: "ನಿರೀಕ್ಷಿತ ದಿನಗೂಲಿ",
    available: "ನೀವು ಖಾಲಿ ಇರುವ ದಿನಗಳು",
    finish: "ಕೆಲಸಗಳನ್ನು ತೋರಿಸಿ",
    jobs: "ಕೆಲಸಗಳು",
    profile: "ಪ್ರೊಫೈಲ್",
    myWork: "ನನ್ನ ಕೆಲಸ",
    nearYou: "ನಿಮ್ಮ ಹತ್ತಿರದ ಕೆಲಸಗಳು",
    bestFirst: "ಉತ್ತಮ ಹೊಂದಾಣಿಕೆ ಮೊದಲು",
    today: "ಇಂದು",
    within: "5 ಕಿಮೀ ಒಳಗೆ",
    highest: "ಹೆಚ್ಚಿನ ಕೂಲಿ",
    accept: "ಒಪ್ಪಿಕೊಳ್ಳಿ",
    reject: "ಬೇಡ",
    details: "ವಿವರ ನೋಡಿ",
    suits: "ಈ ಕೆಲಸ ನಿಮಗೆ ಏಕೆ ಸೂಕ್ತ",
    employerLabel: "ಉದ್ಯೋಗದಾತ",
    report: "ಸಮಸ್ಯೆ ತಿಳಿಸಿ",
    upcoming: "ಮುಂದಿನ",
    completed: "ಮುಗಿದ",
    noWork: "ಇನ್ನೂ ಕೆಲಸಗಳಿಲ್ಲ",
  },
  hi: {
    tagline: "पास में काम। सही दाम। आज ही।",
    worker: "कामगार",
    employer: "नियोक्ता",
    admin: "एडमिन",
    stepWork: "आप क्या काम करते हैं?",
    stepWhere: "आप कहाँ हैं?",
    stepWage: "दिहाड़ी और उपलब्धता",
    chooseMany: "एक या अधिक चुनें",
    continue: "आगे",
    back: "पीछे",
    useLocation: "मेरी जगह चुनें",
    chooseArea: "अपना इलाका चुनें",
    travel: "कितनी दूर जा सकते हैं?",
    expected: "अपेक्षित दिहाड़ी",
    available: "जिन दिनों आप खाली हैं",
    finish: "काम दिखाएँ",
    jobs: "काम",
    profile: "प्रोफ़ाइल",
    myWork: "मेरा काम",
    nearYou: "आपके पास काम",
    bestFirst: "सबसे अच्छे मेल पहले",
    today: "आज",
    within: "5 किमी के अंदर",
    highest: "सबसे अधिक दाम",
    accept: "स्वीकार",
    reject: "छोड़ें",
    details: "पूरी जानकारी",
    suits: "यह काम आपके लिए सही क्यों है",
    employerLabel: "नियोक्ता",
    report: "समस्या बताएँ",
    upcoming: "आने वाले",
    completed: "पूरे हुए",
    noWork: "अभी कोई काम नहीं",
  },
};

const today = new Date().toISOString().slice(0, 10);
const futureDate = (offset: number) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return date.toISOString().slice(0, 10);
};
const prettyDate = (date: string) =>
  new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short" }).format(
    new Date(`${date}T10:00:00`),
  );
const labelSkill = (skill: Skill) => SKILLS.find((item) => item.id === skill)?.label ?? skill;
const getSkillIcon = (skill: Skill) => SKILLS.find((item) => item.id === skill)?.icon ?? Wrench;

function Button({
  children,
  variant = "primary",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "success" | "danger" | "ghost";
}) {
  const variants = {
    primary: "bg-[#2B2D6E] text-white hover:bg-[#202253] shadow-[0_6px_16px_rgba(43,45,110,.18)]",
    secondary: "bg-white text-[#2B2D6E] border-2 border-[#DFE0EC] hover:border-[#2B2D6E]",
    success: "bg-[#16855B] text-white hover:bg-[#116B49]",
    danger: "bg-[#FFF1EF] text-[#B42318] border-2 border-[#F6C4BE] hover:bg-[#FFE7E4]",
    ghost: "bg-transparent text-[#2B2D6E] hover:bg-[#EEEFF7]",
  };
  return (
    <button
      className={`min-h-14 rounded-2xl px-5 font-bold transition active:scale-[.98] disabled:opacity-40 ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

function LanguageToggle({
  language,
  setLanguage,
}: {
  language: Language;
  setLanguage: (language: Language) => void;
}) {
  return (
    <div
      className="flex rounded-xl bg-white/90 p-1 shadow-sm ring-1 ring-black/5"
      aria-label="Choose language"
    >
      {(["en", "kn", "hi"] as Language[]).map((key) => (
        <button
          key={key}
          onClick={() => setLanguage(key)}
          className={`min-h-10 min-w-12 rounded-lg px-2 text-sm font-bold transition ${language === key ? "bg-[#2B2D6E] text-white" : "text-[#57576B]"}`}
          aria-pressed={language === key}
        >
          {key === "en" ? "EN" : key === "kn" ? "ಕ" : "हि"}
        </button>
      ))}
    </div>
  );
}

function VoiceButton({ label = "Voice help" }: { label?: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[#FFF0C9] text-[#8A5700] transition hover:bg-[#FFE29A]"
    >
      <Volume2 className="size-6" strokeWidth={2.5} />
    </button>
  );
}

function AppHeader({
  language,
  setLanguage,
  onBack,
  title,
}: {
  language: Language;
  setLanguage: (language: Language) => void;
  onBack?: () => void;
  title?: string;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E8E2DA] bg-[#FFFBF5]/95 px-4 py-3 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          {onBack && (
            <button
              onClick={onBack}
              aria-label="Go back"
              className="grid size-11 place-items-center rounded-xl bg-white text-[#2B2D6E]"
            >
              <ChevronLeft />
            </button>
          )}
          <div className="grid size-10 place-items-center rounded-xl bg-[#F59E0B] text-[#2B2D6E]">
            <HardHat className="size-6" strokeWidth={2.7} />
          </div>
          <div className="min-w-0">
            <p className="truncate text-lg font-black leading-none text-[#2B2D6E]">
              {title ?? "ShramSaathi"}
            </p>
            {!title && (
              <p className="mt-1 text-[10px] font-bold uppercase tracking-[.15em] text-[#777184]">
                ಶ್ರಮ ಸಾಥಿ
              </p>
            )}
          </div>
        </div>
        <LanguageToggle language={language} setLanguage={setLanguage} />
      </div>
    </header>
  );
}

function SkillGrid({
  selected,
  onToggle,
}: {
  selected: Skill[];
  onToggle: (skill: Skill) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
      {SKILLS.map(({ id, label, icon: SkillIcon }) => {
        const active = selected.includes(id);
        return (
          <button
            key={id}
            onClick={() => onToggle(id)}
            aria-pressed={active}
            className={`relative flex min-h-28 flex-col items-center justify-center gap-2 rounded-2xl border-2 px-2 transition active:scale-95 ${active ? "border-[#2B2D6E] bg-[#EEEFFB] text-[#2B2D6E]" : "border-[#E7E0D7] bg-white text-[#494657]"}`}
          >
            <span
              className={`grid size-12 place-items-center rounded-xl ${active ? "bg-[#2B2D6E] text-white" : "bg-[#FFF3D6] text-[#8A5700]"}`}
            >
              <SkillIcon className="size-7" strokeWidth={2.4} />
            </span>
            <span className="text-sm font-extrabold leading-tight">{label}</span>
            {active && (
              <span className="absolute right-2 top-2 grid size-6 place-items-center rounded-full bg-[#16855B] text-white">
                <Check className="size-4" strokeWidth={3} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function ScoreRing({ score, size = "large" }: { score: number; size?: "small" | "large" }) {
  const color = score >= 80 ? "#16855B" : score >= 60 ? "#F59E0B" : "#C76B12";
  return (
    <div
      className={`score-ring ${size === "large" ? "size-[74px]" : "size-14"}`}
      style={{ "--score": `${score * 3.6}deg`, "--ring": color } as React.CSSProperties}
      aria-label={`${score}% match`}
    >
      <span className={size === "large" ? "text-base" : "text-xs"}>{score}%</span>
      {size === "large" && <small>match</small>}
    </div>
  );
}

function Landing({
  language,
  setLanguage,
  onRole,
}: {
  language: Language;
  setLanguage: (language: Language) => void;
  onRole: (role: Role) => void;
}) {
  const t = copy[language];
  const roles = [
    {
      role: "worker" as Role,
      label: t.worker,
      note:
        language === "en"
          ? "Find work near you"
          : language === "kn"
            ? "ಹತ್ತಿರದ ಕೆಲಸ ಹುಡುಕಿ"
            : "पास में काम पाएँ",
      icon: HardHat,
      color: "bg-[#2B2D6E] text-white",
    },
    {
      role: "employer" as Role,
      label: t.employer,
      note:
        language === "en"
          ? "Find trusted workers"
          : language === "kn"
            ? "ವಿಶ್ವಾಸಾರ್ಹ ಕಾರ್ಮಿಕರು"
            : "भरोसेमंद कामगार पाएँ",
      icon: BriefcaseBusiness,
      color: "bg-[#F59E0B] text-[#332000]",
    },
    {
      role: "admin" as Role,
      label: t.admin,
      note:
        language === "en"
          ? "Safety & support"
          : language === "kn"
            ? "ಸುರಕ್ಷತೆ ಮತ್ತು ಸಹಾಯ"
            : "सुरक्षा और सहायता",
      icon: ShieldCheck,
      color: "bg-white text-[#2B2D6E] border-2 border-[#D9D9E8]",
    },
  ];
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#FFFBF5] px-5 py-6">
      <div className="absolute -right-28 -top-20 size-72 rounded-full bg-[#FFE8AF]" />
      <div className="absolute -bottom-36 -left-32 size-80 rounded-full bg-[#E4E5F4]" />
      <div className="relative mx-auto flex min-h-[calc(100vh-3rem)] max-w-md flex-col">
        <div className="flex justify-end">
          <LanguageToggle language={language} setLanguage={setLanguage} />
        </div>
        <div className="mt-8 flex flex-1 flex-col justify-center">
          <div className="mb-8 text-center">
            <div className="mx-auto mb-4 grid size-24 place-items-center rounded-[2rem] bg-[#2B2D6E] text-[#F59E0B] shadow-[0_12px_28px_rgba(43,45,110,.22)]">
              <HardHat className="size-14" strokeWidth={2.5} />
            </div>
            <h1 className="text-4xl font-black tracking-tight text-[#2B2D6E]">ShramSaathi</h1>
            <p className="mt-2 text-sm font-bold text-[#8A5700]">ಶ್ರಮ ಸಾಥಿ • श्रम साथी</p>
            <p className="mx-auto mt-4 max-w-xs text-xl font-extrabold leading-snug text-[#373346]">
              {t.tagline}
            </p>
          </div>
          <div className="space-y-3">
            {roles.filter(({ role }) => role !== "admin").map(({ role, label, note, icon: RoleIcon, color }) => (
              <button
                key={role}
                onClick={() => onRole(role)}
                className={`flex min-h-[84px] w-full items-center gap-4 rounded-2xl px-5 text-left shadow-[0_6px_18px_rgba(50,45,35,.08)] transition hover:-translate-y-0.5 active:scale-[.99] ${color}`}
              >
                <span className="grid size-12 place-items-center rounded-xl bg-white/20">
                  <RoleIcon className="size-7" strokeWidth={2.6} />
                </span>
                <span>
                  <strong className="block text-xl">{label}</strong>
                  <span className="text-sm font-semibold opacity-75">{note}</span>
                </span>
                <ChevronLeft className="ml-auto rotate-180 opacity-70" />
              </button>
            ))}
          </div>
        </div>
        <p className="mt-6 text-center text-xs font-semibold text-[#777184]">
          Demo app • No login needed
        </p>
      </div>
    </main>
  );
}

function AuthScreen({ role, onBack, onAuthenticated }: { role: AuthRole; onBack: () => void; onAuthenticated: (user: AuthUser) => void }) {
  const [registering, setRegistering] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [values, setValues] = useState<Record<string, string>>({ role });
  const set = (key: string) => (event: React.ChangeEvent<HTMLInputElement>) => setValues((old) => ({ ...old, [key]: event.target.value }));
  const fields: [string, string, string?][] = registering
    ? [["full_name", "Full name"], ["email", "Email address", "email"], ["phone", "Phone number", "tel"], ["password", "Password (12+ characters)", "password"], ["confirm_password", "Confirm password", "password"], ...(role === "worker" ? [["location", "Your location"], ["primary_skill", "Primary skill"]] as [string,string][] : [["business_name", "Business / company name"], ["business_location", "Business location"]] as [string,string][])]
    : [["email", "Email address", "email"], ["password", "Password", "password"]];
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setError(""); setBusy(true);
    try {
      if (registering) { await authApi.register({ ...values, role }); setRegistering(false); setValues((old) => ({ ...old, password: "", confirm_password: "" })); }
      else { const result = await authApi.login(values.email ?? "", values.password ?? ""); onAuthenticated(result.user); }
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to connect. Please try again."); }
    finally { setBusy(false); }
  };
  return <main className="min-h-screen bg-[#FFFBF5] px-5 py-8"><div className="mx-auto max-w-md">
    <button onClick={onBack} className="mb-5 min-h-11 font-bold text-[#2B2D6E]">← Back</button>
    <section className="rounded-3xl bg-white p-6 shadow-lg ring-1 ring-[#E7E0D7] sm:p-8">
      <div className="mb-6"><p className="font-bold text-[#8A5700]">ShramSaathi · {role === "worker" ? "Worker" : role === "employer" ? "Employer" : "Admin"}</p><h1 className="mt-2 text-3xl font-black text-[#2B2D6E]">{registering ? "Create your account" : "Welcome back"}</h1><p className="mt-2 text-sm font-medium text-[#777184]">{registering ? "Create a secure account to get started." : "Sign in to continue to your dashboard."}</p></div>
      <form onSubmit={submit} className="space-y-4">{fields.map(([key, label, type]) => <label key={key} className="block text-sm font-bold text-[#373346]">{label}<input required type={type ?? "text"} minLength={key.includes("password") ? 12 : undefined} autoComplete={key === "password" ? (registering ? "new-password" : "current-password") : key === "email" ? "email" : undefined} value={values[key] ?? ""} onChange={set(key)} className="mt-1 min-h-12 w-full rounded-xl border-2 border-[#E7E0D7] px-3 outline-none focus:border-[#2B2D6E]" /></label>)}
        {error && <p role="alert" className="rounded-xl bg-[#FFF1EF] p-3 text-sm font-bold text-[#B42318]">{error}</p>}
        <Button type="submit" disabled={busy} className="w-full">{busy ? "Please wait…" : registering ? "Create account" : "Sign in"}</Button>
      </form>
      {role !== "admin" && <p className="mt-5 text-center text-sm font-semibold text-[#625D67]">{registering ? "Already have an account?" : "New to ShramSaathi?"} <button onClick={() => { setError(""); setRegistering(!registering); }} className="font-black text-[#2B2D6E] underline">{registering ? "Sign in" : "Create account"}</button></p>}
    </section></div></main>;
}

type ProfileDraft = {
  skills: Skill[];
  areaName: string;
  maxTravelKm: number;
  expectedWage: number;
  availableDates: string[];
};

function WorkerSetup({
  language,
  setLanguage,
  onDone,
  onExit,
}: {
  language: Language;
  setLanguage: (l: Language) => void;
  onDone: (draft: ProfileDraft) => Promise<void>;
  onExit: () => void;
}) {
  const t = copy[language];
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<ProfileDraft>({
    skills: [],
    areaName: "Hebbal",
    maxTravelKm: 10,
    expectedWage: 750,
    availableDates: [today, futureDate(1), futureDate(2)],
  });
  const titles = [t.stepWork, t.stepWhere, t.stepWage];
  const dayLabels =
    language === "kn"
      ? ["ಇಂದು", "ನಾಳೆ", "ಬುಧ", "ಗುರು", "ಶುಕ್ರ", "ಶನಿ", "ಭಾನು"]
      : language === "hi"
        ? ["आज", "कल", "बुध", "गुरु", "शुक्र", "शनि", "रवि"]
        : ["Today", "Tomorrow", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const canContinue = step > 0 || draft.skills.length > 0;
  return (
    <div className="min-h-screen bg-[#FFFBF5] pb-28">
      <AppHeader
        language={language}
        setLanguage={setLanguage}
        onBack={step ? () => setStep(step - 1) : onExit}
      />
      <main className="mx-auto max-w-xl px-4 pt-6">
        <div className="mb-6 flex items-center justify-center gap-2">
          {[0, 1, 2].map((item) => (
            <span
              key={item}
              className={`h-2.5 rounded-full transition-all ${item === step ? "w-10 bg-[#F59E0B]" : item < step ? "w-4 bg-[#16855B]" : "w-4 bg-[#D9D5CF]"}`}
            />
          ))}
        </div>
        <div className="mb-6 flex items-start justify-between gap-3">
          <div>
            <p className="mb-1 text-sm font-bold text-[#8A5700]">Step {step + 1} of 3</p>
            <h2 className="text-2xl font-black text-[#292643]">{titles[step]}</h2>
            {step === 0 && <p className="mt-2 font-semibold text-[#716B78]">{t.chooseMany}</p>}
          </div>
          <VoiceButton />
        </div>
        {step === 0 && (
          <SkillGrid
            selected={draft.skills}
            onToggle={(skill) =>
              setDraft({
                ...draft,
                skills: draft.skills.includes(skill)
                  ? draft.skills.filter((item) => item !== skill)
                  : [...draft.skills, skill],
              })
            }
          />
        )}
        {step === 1 && (
          <div className="space-y-6">
            <Button
              className="flex w-full items-center justify-center gap-2"
              onClick={() => setDraft({ ...draft, areaName: "Hebbal" })}
            >
              <MapPin className="size-6" /> {t.useLocation}
            </Button>
            <section>
              <h3 className="mb-3 text-lg font-extrabold text-[#343145]">{t.chooseArea}</h3>
              <div className="grid grid-cols-2 gap-3">
                {Object.keys(AREAS).map((area) => (
                  <button
                    key={area}
                    onClick={() => setDraft({ ...draft, areaName: area })}
                    className={`min-h-16 rounded-2xl border-2 px-3 font-bold ${draft.areaName === area ? "border-[#2B2D6E] bg-[#EEEFFB] text-[#2B2D6E]" : "border-[#E6DFD6] bg-white text-[#4E4A57]"}`}
                  >
                    {area}
                  </button>
                ))}
              </div>
            </section>
            <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-[#E9E2D8]">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-extrabold">{t.travel}</h3>
                <strong className="rounded-xl bg-[#FFF0C9] px-3 py-2 text-[#754A00]">
                  {draft.maxTravelKm} km
                </strong>
              </div>
              <input
                aria-label={t.travel}
                type="range"
                min="1"
                max="15"
                value={draft.maxTravelKm}
                onChange={(event) => setDraft({ ...draft, maxTravelKm: +event.target.value })}
                className="w-full accent-[#2B2D6E]"
              />
              <div className="mt-2 flex justify-between text-xs font-bold text-[#7B7580]">
                <span>1 km</span>
                <span>15 km</span>
              </div>
            </section>
          </div>
        )}
        {step === 2 && (
          <div className="space-y-7">
            <section className="rounded-2xl bg-white p-5 text-center shadow-sm ring-1 ring-[#E9E2D8]">
              <h3 className="font-extrabold text-[#4A4653]">{t.expected}</h3>
              <p className="my-4 text-5xl font-black text-[#16855B]">₹{draft.expectedWage}</p>
              <div className="flex items-center justify-center gap-4">
                <button
                  aria-label="Reduce wage"
                  onClick={() =>
                    setDraft({ ...draft, expectedWage: Math.max(300, draft.expectedWage - 50) })
                  }
                  className="grid size-14 place-items-center rounded-2xl bg-[#EEEFF7] text-[#2B2D6E]"
                >
                  <Minus />
                </button>
                <span className="font-bold text-[#777184]">₹50</span>
                <button
                  aria-label="Increase wage"
                  onClick={() =>
                    setDraft({ ...draft, expectedWage: Math.min(1500, draft.expectedWage + 50) })
                  }
                  className="grid size-14 place-items-center rounded-2xl bg-[#2B2D6E] text-white"
                >
                  <Plus />
                </button>
              </div>
            </section>
            <section>
              <h3 className="mb-3 text-lg font-extrabold">{t.available}</h3>
              <div className="flex gap-2 overflow-x-auto pb-2">
                {dayLabels.map((label, index) => {
                  const date = futureDate(index);
                  const active = draft.availableDates.includes(date);
                  return (
                    <button
                      key={date}
                      onClick={() =>
                        setDraft({
                          ...draft,
                          availableDates: active
                            ? draft.availableDates.filter((item) => item !== date)
                            : [...draft.availableDates, date],
                        })
                      }
                      className={`flex min-h-20 min-w-[74px] flex-col items-center justify-center rounded-2xl border-2 px-2 font-bold ${active ? "border-[#16855B] bg-[#E9F8F1] text-[#116B49]" : "border-[#E4DED5] bg-white text-[#6B6572]"}`}
                    >
                      <span className="text-xs">{label}</span>
                      <span className="mt-1 text-xl">{new Date(`${date}T10:00:00`).getDate()}</span>
                      {active && <Check className="mt-1 size-4" />}
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}
      </main>
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#E2DCD4] bg-[#FFFBF5]/95 p-4 backdrop-blur">
        <div className="mx-auto flex max-w-xl gap-3">
          {step > 0 && (
            <Button variant="secondary" onClick={() => setStep(step - 1)}>
              {t.back}
            </Button>
          )}
          <Button
            className="flex flex-1 items-center justify-center gap-2"
            disabled={!canContinue || saving}
            onClick={() => { if (step < 2) setStep(step + 1); else { setSaving(true); setError(""); void onDone(draft).catch((e) => setError(e instanceof Error ? e.message : "Could not save your profile.")).finally(() => setSaving(false)); } }}
          >
            {saving ? "Saving…" : step === 2 ? t.finish : t.continue}
            <ChevronLeft className="size-5 rotate-180" />
          </Button>
          <VoiceButton />
        </div>
        {error && <p role="alert" className="mx-auto mt-2 max-w-xl text-sm font-bold text-[#B42318]">{error}</p>}
      </div>
    </div>
  );
}

function WorkerBottomNav({
  active,
  setActive,
  t,
}: {
  active: string;
  setActive: (tab: string) => void;
  t: typeof copy.en;
}) {
  const tabs = [
    { id: "jobs", label: t.jobs, icon: BriefcaseBusiness },
    { id: "profile", label: t.profile, icon: UserRound },
    { id: "work", label: t.myWork, icon: CalendarDays },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-[#DFD9D1] bg-white px-3 pb-[max(8px,env(safe-area-inset-bottom))] pt-2">
      <div className="mx-auto flex max-w-xl justify-around">
        {tabs.map(({ id, label, icon: TabIcon }) => (
          <button
            key={id}
            onClick={() => setActive(id)}
            className={`flex min-h-14 min-w-24 flex-col items-center justify-center rounded-xl text-xs font-extrabold ${active === id ? "bg-[#EEEFFB] text-[#2B2D6E]" : "text-[#777184]"}`}
          >
            <TabIcon className="mb-1 size-5" strokeWidth={active === id ? 2.8 : 2} />
            {label}
          </button>
        ))}
      </div>
    </nav>
  );
}

function JobCard({
  job,
  worker,
  onOpen,
  onAccepted,
  onRejected,
  t,
}: {
  job: Job;
  worker: Worker;
  onOpen: () => void;
  onAccepted: () => void;
  onRejected: () => void;
  t: typeof copy.en;
}) {
  const match = scoreWorker(job, worker);
  const SkillIcon = getSkillIcon(job.skills[0]);
  return (
    <article className="rounded-[1.4rem] bg-white p-4 shadow-[0_5px_18px_rgba(53,43,25,.07)] ring-1 ring-[#E9E2D8]">
      <div className="flex items-start gap-3">
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[#FFF0C9] text-[#865500]">
          <SkillIcon className="size-7" strokeWidth={2.5} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-extrabold uppercase tracking-wide text-[#8A5700]">
            {labelSkill(job.skills[0])}
          </p>
          <h3 className="mt-0.5 text-lg font-black leading-tight text-[#2E2A3D]">{job.title}</h3>
          <p className="mt-2 text-3xl font-black text-[#16855B]">
            ₹{job.wage}
            <span className="text-sm font-bold text-[#6D6875]"> / day</span>
          </p>
        </div>
        <ScoreRing score={match.total} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-[#F8F5F0] p-3 text-sm font-bold text-[#5B5663]">
        <span className="flex items-center gap-2">
          <MapPin className="size-4 text-[#D57E00]" />
          {match.breakdown.distanceKm == null ? "Distance unavailable" : `${match.breakdown.distanceKm.toFixed(1)} km`}
        </span>
        <span className="flex items-center gap-2">
          <CalendarDays className="size-4 text-[#D57E00]" />
          {prettyDate(job.date)}
        </span>
        <span className="col-span-2 flex items-center gap-2">
          <Clock3 className="size-4 text-[#D57E00]" />
          {job.duration}
        </span>
      </div>
      <div className="mt-3 flex items-center text-sm font-bold text-[#4E4A57]">
        <span className="truncate">{job.employerName}</span>
        {job.employerVerified && <BadgeCheck className="ml-1 size-5 fill-[#16855B] text-white" />}
        <Star className="ml-auto size-4 fill-[#F59E0B] text-[#F59E0B]" />
        <span className="ml-1">{job.employerRating}</span>
      </div>
      <button
        onClick={onOpen}
        className="mt-2 min-h-12 w-full text-sm font-extrabold text-[#2B2D6E] underline decoration-2 underline-offset-4"
      >
        {t.details}
      </button>
      <div className="mt-2 grid grid-cols-2 gap-3">
        <Button
          variant="danger"
          onClick={onRejected}
          className="flex items-center justify-center gap-2 px-2"
        >
          <X className="size-5" />
          {t.reject}
        </Button>
        <Button
          variant="success"
          onClick={onAccepted}
          className="flex items-center justify-center gap-2 px-2"
        >
          <Check className="size-5" />
          {t.accept}
        </Button>
      </div>
    </article>
  );
}

function WorkerApp({
  language,
  setLanguage,
  profile,
  user,
  onSaveProfile,
  onExit,
}: {
  language: Language;
  setLanguage: (l: Language) => void;
  profile: ProfileDraft;
  user: AuthUser;
  onSaveProfile: (draft: ProfileDraft) => Promise<void>;
  onExit: () => void;
}) {
  const t = copy[language];
  const [tab, setTab] = useState("jobs");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<Job | null>(null);
  const [filters, setFilters] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [applications, setApplications] = useState<EmployerApplication[]>([]);
  const [requests, setRequests] = useState<HiringRequest[]>([]);
  const worker: Worker = {
    id: String(user.id), name: user.full_name, avatar: user.full_name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2), phone: user.phone,
    jobsCompleted: 0, rating: 0, verified: user.is_verified,
    skills: profile.skills,
    area: AREAS[profile.areaName],
    maxTravelKm: profile.maxTravelKm,
    expectedWage: profile.expectedWage,
    availableDates: profile.availableDates,
  };
  useEffect(() => {
    Promise.all([getJobs(), getApplications(), getHiringRequests()]).then(([j,a,r]) => { setJobs(j); setApplications(a); setRequests(r); }).catch((error) => setMessage(error.message)).finally(() => setLoading(false));
  }, []);
  let ranked = rankJobsForWorker(worker, jobs).filter(({ job }) => job.status === "Open" || job.status === "Hiring");
  if (filters.includes("Today")) ranked = ranked.filter(({ job }) => job.date === today);
  if (filters.includes("Within 5 km"))
    ranked = ranked.filter(({ score }) => score.breakdown.distanceKm != null && score.breakdown.distanceKm <= 5);
  if (filters.includes("Highest pay")) ranked = [...ranked].sort((a, b) => b.job.wage - a.job.wage);
  const accepted = jobs.filter((job) => job.status === "Worker accepted" || job.status === "Completed");
  const toggleFilter = (filter: string) =>
    setFilters(
      filters.includes(filter) ? filters.filter((item) => item !== filter) : [...filters, filter],
    );
  const handleAccept = async (job: Job) => {
    try { await acceptJob(job.id); setJobs(await getJobs()); setDetail(null); setMessage("Application sent. The employer will review it."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not apply for this job."); }
    setTimeout(() => setMessage(""), 3000);
  };
  const handleReject = async (job: Job) => {
    try { await rejectJob(job.id); setJobs(await getJobs()); setMessage("Job removed from your feed."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not dismiss this job."); }
    setTimeout(() => setMessage(""), 2000);
  };
  if (detail)
    return (
      <JobDetail
        job={detail}
        worker={worker}
        language={language}
        setLanguage={setLanguage}
        onBack={() => setDetail(null)}
        onAccept={() => handleAccept(detail)}
      />
    );
  return (
    <div className="min-h-screen bg-[#FFFBF5] pb-24">
      <AppHeader language={language} setLanguage={setLanguage} />
      {message && (
        <div
          role="status"
          className="fixed left-1/2 top-20 z-50 -translate-x-1/2 rounded-2xl bg-[#163E31] px-5 py-3 text-center font-bold text-white shadow-xl"
        >
          {message}
        </div>
      )}
      <main className="mx-auto max-w-xl px-4 py-6">
        {tab === "jobs" && (
          <>
            <div className="mb-4 flex items-start justify-between">
              <div>
                <h2 className="text-2xl font-black text-[#292643]">{t.nearYou}</h2>
                <p className="mt-1 font-semibold text-[#756F7B]">{t.bestFirst}</p>
              </div>
              <VoiceButton />
            </div>
            <div className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1">
              {[
                ["Today", t.today],
                ["Within 5 km", t.within],
                ["Highest pay", t.highest],
              ].map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => toggleFilter(id)}
                  className={`min-h-12 shrink-0 rounded-full border-2 px-4 text-sm font-extrabold ${filters.includes(id) ? "border-[#2B2D6E] bg-[#2B2D6E] text-white" : "border-[#DFD9D1] bg-white text-[#55505C]"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {loading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((item) => (
                  <div key={item} className="h-72 animate-pulse rounded-2xl bg-[#EDE9E3]" />
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                {ranked.map(({ job }) => (
                  <JobCard
                    key={job.id}
                    job={job}
                    worker={worker}
                    onOpen={() => setDetail(job)}
                    onAccepted={() => handleAccept(job)}
                    onRejected={() => handleReject(job)}
                    t={t}
                  />
                ))}
                {!ranked.length && <EmptyState text={t.noWork} />}
              </div>
            )}
          </>
        )}
        {tab === "profile" && <WorkerProfile worker={worker} profile={profile} t={t} onSave={onSaveProfile} onExit={onExit} />}
        {tab === "work" && <><MyWork jobs={accepted} t={t} /><WorkerActions applications={applications} requests={requests} jobs={accepted} onDecision={async (id,status) => { await decideHiringRequest(id,status); setRequests(await getHiringRequests()); setJobs(await getJobs()); }} onRate={async (job,to,stars) => submitRating({id:"",fromId:String(user.id),toId:String(to),jobId:job,stars})} onComplaint={async (job,reason) => reportComplaint({id:"",jobId:job,reporterName:user.full_name,reason,status:"Open"})} /></>}
      </main>
      <WorkerBottomNav active={tab} setActive={setTab} t={t} />
    </div>
  );
}

function JobDetail({
  job,
  worker,
  language,
  setLanguage,
  onBack,
  onAccept,
}: {
  job: Job;
  worker: Worker;
  language: Language;
  setLanguage: (l: Language) => void;
  onBack: () => void;
  onAccept: () => void;
}) {
  const t = copy[language];
  const match = scoreWorker(job, worker);
  return (
    <div className="min-h-screen bg-[#FFFBF5] pb-28">
      <AppHeader
        language={language}
        setLanguage={setLanguage}
        onBack={onBack}
        title="Job details"
      />
      <main className="mx-auto max-w-xl">
        <div className="map-pattern relative h-52 overflow-hidden bg-[#EAE7DB]">
          <div className="absolute left-[22%] top-[28%] h-3 w-32 rotate-12 rounded-full bg-white" />
          <div className="absolute right-[8%] top-[50%] h-3 w-40 -rotate-45 rounded-full bg-white" />
          <span className="absolute left-1/2 top-1/2 grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[#2B2D6E] text-white shadow-xl">
            <MapPin className="size-8" />
          </span>
          <div className="absolute bottom-3 left-3 rounded-xl bg-white px-3 py-2 text-sm font-bold shadow">
            {job.area.name} • {match.breakdown.distanceKm == null ? "Distance unavailable" : `${match.breakdown.distanceKm.toFixed(1)} km`}
          </div>
        </div>
        <div className="px-4 py-5">
          <div className="flex items-start gap-3">
            <div className="flex-1">
              <p className="font-bold text-[#8A5700]">{job.skills.map(labelSkill).join(" + ")}</p>
              <h1 className="mt-1 text-2xl font-black">{job.title}</h1>
              <p className="mt-2 text-4xl font-black text-[#16855B]">
                ₹{job.wage}
                <span className="text-sm text-[#6D6875]"> / day</span>
              </p>
            </div>
            <ScoreRing score={match.total} />
          </div>
          <div className="my-5 rounded-2xl bg-white p-4 ring-1 ring-[#E6DFD6]">
            <p className="font-semibold leading-relaxed text-[#58535F]">{job.description}</p>
            <div className="mt-4 grid gap-3 font-bold">
              <span className="flex gap-2">
                <CalendarDays className="text-[#D57E00]" />
                {prettyDate(job.date)}
              </span>
              <span className="flex gap-2">
                <Clock3 className="text-[#D57E00]" />
                {job.duration}
              </span>
              <span className="flex gap-2">
                <UsersRound className="text-[#D57E00]" />
                {job.workersNeeded} worker needed
              </span>
            </div>
          </div>
          <section className="rounded-2xl bg-[#EEF8F3] p-5">
            <div className="mb-4 flex items-center gap-3">
              <h2 className="flex-1 text-lg font-black text-[#12583F]">{t.suits}</h2>
              <VoiceButton />
            </div>
            <ul className="space-y-3">
              {match.reasons.slice(0, 4).map((reason) => (
                <li key={reason} className="flex items-center gap-3 font-bold text-[#274E41]">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#16855B] text-white">
                    <Check className="size-4" />
                  </span>
                  {reason}
                </li>
              ))}
            </ul>
          </section>
          <div className="mt-5 flex items-center rounded-2xl bg-white p-4 ring-1 ring-[#E6DFD6]">
            <div>
              <p className="text-xs font-bold uppercase text-[#7B7580]">{t.employerLabel}</p>
              <p className="font-black">{job.employerName}</p>
            </div>
            {job.employerVerified && <BadgeCheck className="ml-2 fill-[#16855B] text-white" />}
            <span className="ml-auto flex font-bold">
              <Star className="mr-1 fill-[#F59E0B] text-[#F59E0B]" />
              {job.employerRating}
            </span>
          </div>
        </div>
      </main>
      <div className="fixed inset-x-0 bottom-0 border-t bg-[#FFFBF5]/95 p-4 backdrop-blur">
        <div className="mx-auto flex max-w-xl gap-3">
          <Button
            variant="success"
            onClick={onAccept}
            className="flex flex-1 items-center justify-center gap-2"
          >
            <Check />
            {t.accept} job
          </Button>
          <VoiceButton />
        </div>
      </div>
    </div>
  );
}

function WorkerProfile({
  worker,
  profile,
  t,
  onSave,
  onExit,
}: {
  worker: Worker;
  profile: ProfileDraft;
  t: typeof copy.en;
  onSave: (draft: ProfileDraft) => Promise<void>;
  onExit: () => void;
}) {
  const [draft,setDraft]=useState(profile);
  const [saving,setSaving]=useState(false);
  const [message,setMessage]=useState("");
  return (
    <div>
      <div className="rounded-2xl bg-[#2B2D6E] p-6 text-white">
        <div className="flex items-center gap-4">
          <div className="grid size-20 place-items-center rounded-2xl bg-[#F59E0B] text-2xl font-black text-[#2B2D6E]">
            {worker.avatar}
          </div>
          <div>
            <h2 className="text-2xl font-black">{worker.name}</h2>
            <p className="mt-1 flex items-center gap-1 font-semibold text-white/75">
              <MapPin className="size-4" />
              {worker.area.name}
            </p>
            <p className="mt-1 flex items-center gap-1 font-bold text-[#FFE19B]">
              <BadgeCheck className="size-5" />
              Verified worker
            </p>
          </div>
        </div>
      </div>
      <div className="mt-5 rounded-2xl bg-white p-5 ring-1 ring-[#E6DFD6]">
        <h3 className="font-black">Skills</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {worker.skills.map((skill) => (
            <span
              key={skill}
              className="rounded-full bg-[#EEEFFB] px-4 py-2 font-bold text-[#2B2D6E]"
            >
              {labelSkill(skill)}
            </span>
          ))}
        </div>
        <div className="mt-5 flex justify-between border-t pt-4">
          <span className="font-bold text-[#6D6875]">{t.expected}</span>
          <strong className="text-xl text-[#16855B]">₹{worker.expectedWage}</strong>
        </div>
        <h3 className="mt-5 font-black">Update profile</h3>
        <SkillGrid selected={draft.skills} onToggle={(skill)=>setDraft({...draft,skills:draft.skills.includes(skill)?draft.skills.filter((s)=>s!==skill):[...draft.skills,skill]})}/>
        <label className="mt-4 block font-bold">Area<select className="mt-2 min-h-12 w-full rounded-xl border p-3" value={draft.areaName} onChange={(e)=>setDraft({...draft,areaName:e.target.value})}>{Object.keys(AREAS).map((area)=><option key={area}>{area}</option>)}</select></label>
        <label className="mt-4 block font-bold">Maximum travel (km)<input className="mt-2 min-h-12 w-full rounded-xl border p-3" type="number" min="1" max="200" value={draft.maxTravelKm} onChange={(e)=>setDraft({...draft,maxTravelKm:Number(e.target.value)})}/></label>
        <label className="mt-4 block font-bold">Expected daily wage<input className="mt-2 min-h-12 w-full rounded-xl border p-3" type="number" min="1" value={draft.expectedWage} onChange={(e)=>setDraft({...draft,expectedWage:Number(e.target.value)})}/></label>
        <label className="mt-4 block font-bold">Available dates (comma separated, YYYY-MM-DD)<input className="mt-2 min-h-12 w-full rounded-xl border p-3" value={draft.availableDates.join(",")} onChange={(e)=>setDraft({...draft,availableDates:e.target.value.split(",").map((d)=>d.trim()).filter(Boolean)})}/></label>
        {message&&<p role="status" className="mt-3 font-bold">{message}</p>}
        <Button className="mt-4 w-full" disabled={saving||!draft.skills.length} onClick={async()=>{setSaving(true);try{await onSave(draft);setMessage("Profile saved.")}catch(e){setMessage(e instanceof Error?e.message:"Could not save profile.")}finally{setSaving(false)}}}>{saving?"Saving…":"Save profile"}</Button>
      </div>
      <Button variant="secondary" onClick={onExit} className="mt-6 w-full">
        Change role
      </Button>
    </div>
  );
}

function MyWork({ jobs, t }: { jobs: Job[]; t: typeof copy.en }) {
  const [active, setActive] = useState("upcoming");
  const visibleJobs = jobs.filter((job) => active === "completed" ? job.status === "Completed" : job.status !== "Completed");
  return (
    <div>
      <h2 className="text-2xl font-black">{t.myWork}</h2>
      <div className="my-5 grid grid-cols-2 rounded-2xl bg-[#ECE8E2] p-1">
        <button
          onClick={() => setActive("upcoming")}
          className={`min-h-12 rounded-xl font-bold ${active === "upcoming" ? "bg-white text-[#2B2D6E] shadow-sm" : "text-[#6B6572]"}`}
        >
          {t.upcoming}
        </button>
        <button
          onClick={() => setActive("completed")}
          className={`min-h-12 rounded-xl font-bold ${active === "completed" ? "bg-white text-[#2B2D6E] shadow-sm" : "text-[#6B6572]"}`}
        >
          {t.completed}
        </button>
      </div>
      {visibleJobs.length ? (
          visibleJobs.map((job) => (
            <div key={job.id} className="mb-3 rounded-2xl bg-white p-4 ring-1 ring-[#E6DFD6]">
              <p className="text-xl font-black">{job.title}</p>
              <p className="mt-1 font-semibold text-[#6B6572]">{job.status}</p>
              <p className="mt-2 flex items-center gap-2 font-bold text-[#6B6572]">
                <CalendarDays className="size-5 text-[#D57E00]" />
                {prettyDate(job.date)}
              </p>
              <p className="mt-2 text-2xl font-black text-[#16855B]">₹{job.wage}</p>
            </div>
          ))
      ) : (
        <EmptyState text={t.noWork} />
      )}
    </div>
  );
}

function WorkerActions({ applications, requests, jobs, onDecision, onRate, onComplaint }: { applications: EmployerApplication[]; requests: HiringRequest[]; jobs: Job[]; onDecision: (id: number, status: "accepted" | "rejected") => Promise<void>; onRate: (job: string, to: number, stars: number) => Promise<void>; onComplaint: (job: string, reason: string) => Promise<void> }) {
  const [stars, setStars] = useState(5);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [complaints, setComplaintRows] = useState<AdminComplaint[]>([]);
  const [ratedPairs, setRatedPairs] = useState<string[]>([]);
  useEffect(() => { Promise.all([getComplaints(), getUserRatings()]).then(([rows, ratings]) => { setComplaintRows(rows); setRatedPairs(ratings.given.map((item) => `${item.job_id}:${item.to_user_id}`)); }).catch((e) => setMessage(e instanceof Error ? e.message : "Could not load your work history.")); }, []);
  const act = async (fn: () => Promise<void>, success: string, after?: () => void) => { try { await fn(); after?.(); setMessage(success); } catch (e) { setMessage(e instanceof Error ? e.message : "Action failed."); } };
  return <section className="mt-6 space-y-3"><h3 className="text-xl font-black">Applications & hiring requests</h3>
    {message && <p role="status" className="rounded-xl bg-[#E9F8F1] p-3 font-bold">{message}</p>}
    {applications.map((a) => <article key={`a${a.id}`} className="rounded-2xl bg-white p-4 ring-1 ring-[#E6DFD6]"><p className="font-black">{a.job_title}</p><p className="text-sm">Application: {a.status}</p></article>)}
    {requests.map((r) => <article key={`r${r.id}`} className="rounded-2xl bg-white p-4 ring-1 ring-[#E6DFD6]"><p className="font-black">Hiring request: {r.job_title}</p><p className="text-sm">From {r.employer_name} · {r.status}</p>{r.status === "pending" && ["open", "in_progress"].includes(r.job_status) && <div className="mt-2 flex gap-2"><Button onClick={() => void act(() => onDecision(r.id, "accepted"), "Request accepted.")}>Accept</Button><Button variant="danger" onClick={() => void act(() => onDecision(r.id, "rejected"), "Request declined.")}>Reject</Button></div>}</article>)}
    {!applications.length && !requests.length && <p className="rounded-xl bg-white p-4 font-semibold text-[#777184]">No applications or hiring requests yet.</p>}
    <h3 className="mt-6 text-lg font-black">Completed work</h3>
    {jobs.filter((job) => job.status === "Completed").map((job) => { const key = `${job.id}:${job.employerId}`; return <article key={`c${job.id}`} className="rounded-2xl bg-white p-4 ring-1 ring-[#E6DFD6]"><p className="font-black">{job.title} · {job.employerName}</p>{ratedPairs.includes(key) ? <p className="mt-2 font-bold text-[#16855B]">Employer rated</p> : <><label className="mt-2 block">Rate employer<select className="ml-2 min-h-11 rounded border p-2" value={stars} onChange={(e) => setStars(Number(e.target.value))}>{[1,2,3,4,5].map((n) => <option key={n} value={n}>{n} star{n === 1 ? "" : "s"}</option>)}</select></label><Button className="mt-2 w-full" onClick={() => void act(async () => { await onRate(job.id, Number(job.employerId), stars); }, "Rating submitted.", () => setRatedPairs([...ratedPairs, key]))}>Submit rating</Button></>}
      <label className="mt-3 block font-bold">Report a work issue<textarea className="mt-2 min-h-20 w-full rounded-xl border p-3" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Describe the issue"/></label><Button variant="danger" className="mt-2 w-full" disabled={!reason.trim()} onClick={() => void act(() => onComplaint(job.id, reason.trim()), "Complaint submitted.", () => { setReason(""); void getComplaints().then(setComplaintRows); })}>Submit complaint</Button>
    </article>; })}
    <h3 className="mt-6 text-lg font-black">My complaints</h3>{complaints.map((c) => <p key={c.id} className="rounded-xl bg-white p-3 text-sm font-semibold">{c.category}: {c.description} · {c.status}</p>)}{!complaints.length && <p className="font-semibold text-[#777184]">No complaints yet.</p>}
  </section>;
}
function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-[#DCD5CC] p-10 text-center">
      <BriefcaseBusiness className="mx-auto size-12 text-[#A29AA6]" />
      <p className="mt-3 font-bold text-[#777184]">{text}</p>
    </div>
  );
}

type PostDraft = {
  skills: Skill[];
  areaName: string;
  date: string;
  duration: string;
  wage: number;
  workersNeeded: number;
};

function EmployerApp({
  language,
  setLanguage,
  onExit,
}: {
  language: Language;
  setLanguage: (l: Language) => void;
  onExit: () => void;
}) {
  const [tab, setTab] = useState("post");
  const [draft, setDraft] = useState<PostDraft>({
    skills: [],
    areaName: "Hebbal",
    date: futureDate(1),
    duration: "Full day",
    wage: 800,
    workersNeeded: 1,
  });
  const [postedJob, setPostedJob] = useState<Job | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [applications, setApplications] = useState<EmployerApplication[]>([]);
  const [hiringRequests,setHiringRequests]=useState<HiringRequest[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [ratedPairs, setRatedPairs] = useState<string[]>([]);
  const [loadError, setLoadError] = useState("");
  const [postError, setPostError] = useState("");
  const [posting, setPosting] = useState(false);
  useEffect(() => { Promise.all([getJobs(), getApplications(), getHiringRequests(), getUserRatings()]).then(([j,a,r,ratings]) => { setJobs(j); setApplications(a); setHiringRequests(r); setRatedPairs(ratings.given.map((item) => `${item.job_id}:${item.to_user_id}`)); }).catch((e) => setLoadError(e instanceof Error ? e.message : "Could not load employer data.")).finally(() => setLoadingData(false)); }, []);
  const submit = async () => {
    if (!draft.skills.length) { setPostError("Choose at least one skill."); return; }
    setPosting(true); setPostError("");
    try {
    const job = await postJob({
      title: `${labelSkill(draft.skills[0])} needed`,
      skills: draft.skills,
      area: AREAS[draft.areaName],
      date: draft.date,
      duration: draft.duration,
      wage: draft.wage,
      workersNeeded: draft.workersNeeded,
      employerId: "",
      employerName: "",
      employerRating: 0,
      employerVerified: false,
      description: `${draft.duration} work in ${draft.areaName}.`,
      status: "Open",
    });
    setJobs([job, ...jobs]);
    setPostedJob(job);
    setTab("workers");
    } catch (error) { setPostError(error instanceof Error ? error.message : "Could not post the job."); }
    finally { setPosting(false); }
  };
  const tabs = [
    { id: "post", label: "Post Job", icon: Plus },
    { id: "jobs", label: "My Jobs", icon: BriefcaseBusiness },
    { id: "workers", label: "Workers", icon: UsersRound },
    { id: "profile", label: "Profile", icon: UserRound },
  ];
  return (
    <div className="min-h-screen bg-[#FFFBF5] pb-24">
      <AppHeader language={language} setLanguage={setLanguage} title="Employer" />
      <main className="mx-auto max-w-2xl px-4 py-6">
        {tab === "post" && <>{postError && <p role="alert" className="mb-4 rounded-xl bg-[#FFF1EF] p-3 font-bold text-[#B42318]">{postError}</p>}<PostJob draft={draft} setDraft={setDraft} onSubmit={submit} saving={posting} /></>}
        {tab === "profile" && <EmployerProfileForm />}
        {loadError && <p role="alert" className="mb-4 rounded-xl bg-[#FFF1EF] p-3 font-bold text-[#B42318]">{loadError}</p>}
        {tab === "workers" && postedJob ? (
          <RankedWorkers job={postedJob} onSend={async(workerIds)=>{await Promise.all(workerIds.map((id)=>sendHiringRequest(postedJob.id,id)));setHiringRequests(await getHiringRequests());}} />
        ) : tab === "workers" ? (
          <EmptyState text="Post a job to see matching workers" />
        ) : null}
        {tab === "jobs" && (loadingData ? <p className="rounded-xl bg-white p-5 font-bold">Loading your jobs…</p> : <EmployerJobs jobs={jobs} applications={applications} requests={hiringRequests} ratedPairs={ratedPairs} onDecision={async (id, status) => { await decideApplication(id, status); setApplications(await getApplications()); setJobs(await getJobs()); }} onJobStatus={async(job,status)=>{if(status==="completed")await completeJob(job);else await updateJobStatus(job,status);setJobs(await getJobs());}} onEdit={async(job)=>{const {id,...data}=job;await editJob(id,data);setJobs(await getJobs());}} onRate={async(job,workerId,stars)=>{await submitRating({id:"",fromId:"",toId:String(workerId),jobId:job,stars});setRatedPairs([...ratedPairs,`${job}:${workerId}`]);}} onExit={onExit} />)}
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t bg-white p-2">
        <div className="mx-auto flex max-w-2xl justify-around">
          {tabs.map(({ id, label, icon: TabIcon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex min-h-16 min-w-24 flex-col items-center justify-center rounded-xl text-xs font-extrabold ${tab === id ? "bg-[#EEEFFB] text-[#2B2D6E]" : "text-[#777184]"}`}
            >
              <TabIcon className="mb-1 size-5" />
              {label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}

function EmployerProfileForm() {
  const [profile, setProfile] = useState({ business_name: "", business_location: "", description: "" });
  const [verification, setVerification] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { authApi.getEmployerProfile().then((p) => { setProfile({ business_name: p.business_name, business_location: p.business_location, description: p.description ?? "" }); setVerification(p.verification_status); }).catch((e) => setStatus(e.message)); }, []);
  const change = (key: keyof typeof profile) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setProfile({ ...profile, [key]: e.target.value });
  const save = async () => { setBusy(true); setStatus(""); try { await authApi.saveEmployerProfile(profile); setStatus("Profile saved."); } catch (e) { setStatus(e instanceof Error ? e.message : "Could not save profile."); } finally { setBusy(false); } };
  return <section className="rounded-2xl bg-white p-5 ring-1 ring-[#E6DFD6]"><h1 className="text-2xl font-black">Employer profile</h1>{(["business_name", "business_location"] as const).map((key) => <label key={key} className="mt-4 block font-bold">{key.replace("_", " ")}<input className="mt-2 min-h-12 w-full rounded-xl border p-3" value={profile[key]} onChange={change(key)}/></label>)}<label className="mt-4 block font-bold">Description<textarea className="mt-2 min-h-24 w-full rounded-xl border p-3" value={profile.description} onChange={change("description")}/></label><p className="mt-3 font-semibold">Verification status: {verification || "Loading…"}</p>{status && <p role={status.includes("saved") ? "status" : "alert"} className="mt-2 font-bold">{status}</p>}<Button disabled={busy} className="mt-4 w-full" onClick={() => void save()}>{busy ? "Saving…" : "Save profile"}</Button></section>;
}
function PostJob({
  draft,
  setDraft,
  onSubmit,
  saving,
}: {
  draft: PostDraft;
  setDraft: (draft: PostDraft) => void;
  onSubmit: () => void;
  saving: boolean;
}) {
  return (
    <div>
      <div className="mb-6 flex items-start justify-between">
        <div>
          <p className="font-bold text-[#8A5700]">Quick job post</p>
          <h1 className="text-3xl font-black text-[#292643]">What help do you need?</h1>
        </div>
        <VoiceButton />
      </div>
      <section>
        <h2 className="mb-3 text-lg font-black">1. Pick work type</h2>
        <SkillGrid
          selected={draft.skills}
          onToggle={(skill) =>
            setDraft({
              ...draft,
              skills: draft.skills.includes(skill)
                ? draft.skills.filter((item) => item !== skill)
                : [skill],
            })
          }
        />
      </section>
      <section className="mt-7 space-y-4">
        <h2 className="text-lg font-black">2. Place & day</h2>
        <label className="block font-bold">
          Area
          <select
            value={draft.areaName}
            onChange={(event) => setDraft({ ...draft, areaName: event.target.value })}
            className="mt-2 min-h-14 w-full rounded-2xl border-2 border-[#DED7CF] bg-white px-4 outline-none focus:border-[#2B2D6E]"
          >
            {Object.keys(AREAS).map((area) => (
              <option key={area}>{area}</option>
            ))}
          </select>
        </label>
        <label className="block font-bold">
          Date
          <input
            value={draft.date}
            min={today}
            onChange={(event) => setDraft({ ...draft, date: event.target.value })}
            type="date"
            className="mt-2 min-h-14 w-full rounded-2xl border-2 border-[#DED7CF] bg-white px-4 outline-none focus:border-[#2B2D6E]"
          />
        </label>
        <div>
          <p className="mb-2 font-bold">Duration</p>
          <div className="grid grid-cols-2 gap-2">
            {["Half day", "Full day", "2–3 days", "1 week"].map((duration) => (
              <button
                key={duration}
                onClick={() => setDraft({ ...draft, duration })}
                className={`min-h-14 rounded-2xl border-2 font-bold ${draft.duration === duration ? "border-[#2B2D6E] bg-[#EEEFFB] text-[#2B2D6E]" : "border-[#DED7CF] bg-white"}`}
              >
                {duration}
              </button>
            ))}
          </div>
        </div>
      </section>
      <section className="mt-7 grid gap-4 sm:grid-cols-2">
        <Stepper
          label="Wage per day"
          value={`₹${draft.wage}`}
          onMinus={() => setDraft({ ...draft, wage: Math.max(300, draft.wage - 50) })}
          onPlus={() => setDraft({ ...draft, wage: Math.min(2000, draft.wage + 50) })}
        />
        <Stepper
          label="Workers needed"
          value={String(draft.workersNeeded)}
          onMinus={() =>
            setDraft({ ...draft, workersNeeded: Math.max(1, draft.workersNeeded - 1) })
          }
          onPlus={() =>
            setDraft({ ...draft, workersNeeded: Math.min(10, draft.workersNeeded + 1) })
          }
        />
      </section>
      <Button
        disabled={!draft.skills.length || saving}
        onClick={onSubmit}
        className="mt-7 flex w-full items-center justify-center gap-2 text-lg"
      >
        <UsersRound />
        {saving ? "Posting…" : "Find workers"}
      </Button>
    </div>
  );
}

function Stepper({
  label,
  value,
  onMinus,
  onPlus,
}: {
  label: string;
  value: string;
  onMinus: () => void;
  onPlus: () => void;
}) {
  return (
    <div className="rounded-2xl bg-white p-4 ring-1 ring-[#E6DFD6]">
      <p className="text-center font-bold">{label}</p>
      <div className="mt-3 flex items-center justify-between">
        <button
          aria-label={`Reduce ${label}`}
          onClick={onMinus}
          className="grid size-14 place-items-center rounded-xl bg-[#EEEFF7] text-[#2B2D6E]"
        >
          <Minus />
        </button>
        <strong className="text-2xl text-[#16855B]">{value}</strong>
        <button
          aria-label={`Increase ${label}`}
          onClick={onPlus}
          className="grid size-14 place-items-center rounded-xl bg-[#2B2D6E] text-white"
        >
          <Plus />
        </button>
      </div>
    </div>
  );
}

const breakdownItems: {
  key: keyof Omit<MatchBreakdown, "distanceKm">;
  label: string;
  weight: number;
}[] = [
  { key: "skill", label: "Skill match", weight: 35 },
  { key: "distance", label: "Distance", weight: 25 },
  { key: "wage", label: "Wage fit", weight: 15 },
  { key: "availability", label: "Availability", weight: 15 },
  { key: "rating", label: "Rating", weight: 10 },
];

function RankedWorkers({ job, onSend }: { job: Job; onSend:(workerIds:string[])=>Promise<void> }) {
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string[]>([]);
  const [shortlist, setShortlist] = useState<Worker[]>([]);
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error,setError]=useState("");
  useEffect(() => {
    getWorkers(job.id)
      .then(setWorkers)
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load matching workers."))
      .finally(() => setLoading(false));
  }, []);
  const ranked = rankWorkers(job, workers);
  return (
    <div>
      <div className="mb-5">
        <p className="font-bold text-[#8A5700]">Best matches</p>
        <h1 className="text-3xl font-black">Workers for your job</h1>
        <p className="mt-2 font-semibold text-[#716B78]">
          {job.title} • {job.area.name} •{" "}
          <strong className="text-[#16855B]">₹{job.wage}/day</strong>
        </p>
      </div>
      {shortlist.length > 0 && (
        <div className="sticky top-[73px] z-20 mb-4 rounded-2xl bg-[#2B2D6E] p-4 text-white shadow-lg">
          <div className="flex items-center gap-3">
            <div className="flex -space-x-2">
              {shortlist.map((worker) => (
                <span
                  key={worker.id}
                  className="grid size-10 place-items-center rounded-full border-2 border-[#2B2D6E] bg-[#F59E0B] text-xs font-black text-[#2B2D6E]"
                >
                  {worker.avatar}
                </span>
              ))}
            </div>
            <div>
              <p className="font-black">Shortlist · {shortlist.length}</p>
              <p className="text-xs text-white/70">Phone hidden until accepted</p>
            </div>
            <Button
              disabled={sending || sent}
              onClick={() => { setSending(true); setError(""); void onSend(shortlist.map((worker)=>worker.id)).then(()=>setSent(true)).catch(async (e) => { setError(e instanceof Error ? e.message : "Could not send requests."); try { const fresh = await getWorkers(job.id); setWorkers(fresh); setShortlist(shortlist.filter((selected) => fresh.some((worker) => worker.id === selected.id))); } catch { /* Keep the error visible if the match refresh also fails. */ } }).finally(() => setSending(false)); }}
              className="ml-auto min-h-12 bg-[#F59E0B] px-3 text-sm text-[#332000] shadow-none"
            >
              {sent ? "Request sent" : sending ? "Sending…" : "Send request"}
            </Button>
          </div>
        </div>
      )}
      {loading ? (
        <div className="h-80 animate-pulse rounded-2xl bg-[#EDE9E3]" />
      ) : (
        <div className="space-y-4">
          {ranked.slice(0, 8).map(({ worker, score }) => {
            const open = expanded.includes(worker.id);
            const chosen = shortlist.some((item) => item.id === worker.id);
            return (
              <article
                key={worker.id}
                className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-[#E6DFD6]"
              >
                <div className="p-4">
                  <div className="flex items-start gap-3">
                    <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[#E9EAF6] font-black text-[#2B2D6E]">
                      {worker.avatar}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center">
                        <h2 className="truncate text-lg font-black">{worker.name}</h2>
                        {worker.verified && (
                          <BadgeCheck className="ml-1 size-5 fill-[#16855B] text-white" />
                        )}
                      </div>
                      <p className="mt-1 text-sm font-bold text-[#6B6572]">
                        {worker.skills.map(labelSkill).slice(0, 2).join(" • ")}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm font-bold">
                        <span>
                          <MapPin className="mr-1 inline size-4 text-[#D57E00]" />
                          {score.breakdown.distanceKm == null ? "Distance unavailable" : `${score.breakdown.distanceKm.toFixed(1)} km`}
                        </span>
                        <span className="text-[#16855B]">₹{worker.expectedWage}</span>
                        <span>
                          <Star className="mr-1 inline size-4 fill-[#F59E0B] text-[#F59E0B]" />
                          {worker.rating}
                        </span>
                      </div>
                    </div>
                    <ScoreRing score={score.total} />
                  </div>
                  <button
                    onClick={() =>
                      setExpanded(
                        open ? expanded.filter((id) => id !== worker.id) : [...expanded, worker.id],
                      )
                    }
                    className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#F2F0EC] font-extrabold text-[#2B2D6E]"
                  >
                    <CircleHelp className="size-5" />
                    Why this match?
                    <ChevronDown className={`size-5 transition ${open ? "rotate-180" : ""}`} />
                  </button>
                  {open && (
                    <div className="mt-4 border-t pt-4">
                      {breakdownItems.map(({ key, label, weight }) => {
                        const earned = Math.round(score.breakdown[key] * weight);
                        return (
                          <div key={key} className="mb-3">
                            <div className="mb-1 flex justify-between text-xs font-bold">
                              <span>
                                {label} ({weight}%)
                              </span>
                              <span>
                                {earned}/{weight}
                              </span>
                            </div>
                            <div className="h-2 overflow-hidden rounded-full bg-[#E7E3DD]">
                              <div
                                className="h-full rounded-full bg-[#2B2D6E]"
                                style={{ width: `${score.breakdown[key] * 100}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                      <p className="rounded-xl bg-[#FFF6DD] p-3 text-sm font-semibold leading-relaxed">
                        <strong>Matched because:</strong> {score.reasons.join(", ").toLowerCase()}.
                      </p>
                    </div>
                  )}
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <Button variant="secondary" onClick={() => setWorkers(workers.filter((item) => item.id !== worker.id))}>Skip</Button>
                    <Button
                      variant={chosen ? "success" : "primary"}
                      onClick={() =>
                        setShortlist(
                          chosen
                            ? shortlist.filter((item) => item.id !== worker.id)
                            : [...shortlist, worker],
                        )
                      }
                    >
                      {chosen ? "Selected" : "Select"}
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
          {!ranked.length && <EmptyState text="No matching workers are available for this job." />}
        </div>
      )}
      {error&&<p role="alert" className="mt-3 rounded-xl bg-[#FFF1EF] p-3 font-bold text-[#B42318]">{error}</p>}
    </div>
  );
}

function EmployerJobs({ jobs, applications, requests, ratedPairs, onDecision, onJobStatus, onEdit, onRate, onExit }: { jobs: Job[]; applications: EmployerApplication[]; requests: HiringRequest[]; ratedPairs: string[]; onDecision: (id: number, status: "accepted" | "rejected") => Promise<void>; onJobStatus: (job: string, status: "completed" | "cancelled" | "open") => Promise<void>; onEdit: (job: Job) => Promise<void>; onRate: (job: string, workerId: number, stars: number) => Promise<void>; onExit: () => void }) {
  const [editing, setEditing] = useState<Job | null>(null);
  const [stars, setStars] = useState(5);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<void>) => { setBusy(true); setMessage(""); try { await action(); setEditing(null); setMessage("Saved."); } catch (error) { setMessage(error instanceof Error ? error.message : "Action failed."); } finally { setBusy(false); } };
  return <div>
    <h1 className="mb-5 text-3xl font-black">My posted jobs</h1>
    {message && <p role="status" className="mb-4 rounded-xl bg-[#FFF1EF] p-3 font-bold">{message}</p>}
    <div className="space-y-3">
      {jobs.map((job) => {
        const isEditing = editing?.id === job.id;
        const assigned = [...applications.filter((a) => a.job_id === Number(job.id) && a.status === "accepted").map((a) => ({ id: a.worker_id, name: a.worker_name })), ...requests.filter((r) => r.job_id === Number(job.id) && r.status === "accepted").map((r) => ({ id: r.worker_id, name: r.worker_name }))];
        return <article key={job.id} className="rounded-2xl bg-white p-4 ring-1 ring-[#E6DFD6]">
          <div className="flex items-start justify-between gap-3"><div><h2 className="text-lg font-black">{job.title}</h2><p className="mt-1 font-bold text-[#6D6875]">{job.area.name} · {prettyDate(job.date)}</p></div><span className="rounded-full bg-[#FFF0C9] px-3 py-1 text-xs font-black">{job.status}</span></div>
          <p className="mt-3 text-2xl font-black text-[#16855B]">₹{job.wage}/day</p>
          {isEditing && editing ? <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="font-bold">Title<input className="mt-1 min-h-11 w-full rounded-xl border p-2" value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })}/></label>
            <label className="font-bold">Start date<input type="date" min={today} className="mt-1 min-h-11 w-full rounded-xl border p-2" value={editing.date} onChange={(e) => setEditing({ ...editing, date: e.target.value })}/></label>
            <label className="font-bold">Daily wage<input type="number" min="1" className="mt-1 min-h-11 w-full rounded-xl border p-2" value={editing.wage} onChange={(e) => setEditing({ ...editing, wage: Number(e.target.value) })}/></label>
            <label className="font-bold">Duration<input className="mt-1 min-h-11 w-full rounded-xl border p-2" value={editing.duration} onChange={(e) => setEditing({ ...editing, duration: e.target.value })}/></label>
            <div className="flex gap-2 sm:col-span-2"><Button disabled={busy} onClick={() => void run(() => onEdit(editing))}>Save changes</Button><Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button></div>
          </div> : <div className="mt-3 flex flex-wrap gap-2">
            {job.status === "Open" && <><Button variant="secondary" className="min-h-11 px-3" onClick={() => setEditing(job)}>Edit job</Button><Button variant="danger" className="min-h-11 px-3" onClick={() => void run(() => onJobStatus(job.id, "cancelled"))}>Close job</Button></>}
            {job.status === "In progress" && <Button className="min-h-11 px-3" onClick={() => void run(() => onJobStatus(job.id, "completed"))}>Mark completed</Button>}
            {job.status === "Cancelled" && <Button variant="secondary" className="min-h-11 px-3" onClick={() => void run(() => onJobStatus(job.id, "open"))}>Reopen job</Button>}
          </div>}
          {job.status === "Completed" && assigned.map((worker) => { const key = `${job.id}:${worker.id}`; return <div key={key} className="mt-4 flex flex-wrap items-center gap-2 border-t pt-3"><span className="mr-auto font-bold">Rate {worker.name}</span>{ratedPairs.includes(key) ? <span className="font-semibold text-[#16855B]">Rated</span> : <><select aria-label={`Rating for ${worker.name}`} className="min-h-11 rounded-xl border px-2" value={stars} onChange={(e) => setStars(Number(e.target.value))}>{[1,2,3,4,5].map((n) => <option key={n} value={n}>{n} star{n === 1 ? "" : "s"}</option>)}</select><Button disabled={busy} onClick={() => void run(() => onRate(job.id, worker.id, stars))}>Submit rating</Button></>}</div>; })}
        </article>;
      })}
      {!jobs.length && <EmptyState text="You have not posted any jobs yet."/>}
    </div>
    <h2 className="mb-3 mt-8 text-2xl font-black">Applications</h2>
    <div className="space-y-3">{applications.map((application) => <article key={application.id} className="rounded-2xl bg-white p-4 ring-1 ring-[#E6DFD6]"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-black">{application.worker_name}</h3><p className="text-sm font-semibold text-[#6D6875]">{application.job_title} · {application.status}</p>{application.phone && <p className="mt-1 text-sm font-bold">Contact: {application.phone}</p>}</div>{application.status === "pending" && jobs.some((job) => Number(job.id) === application.job_id && (job.status === "Open" || job.status === "In progress")) && <div className="flex gap-2"><Button disabled={busy} className="min-h-11 px-3" onClick={() => void run(() => onDecision(application.id, "accepted"))}>Accept</Button><Button disabled={busy} variant="danger" className="min-h-11 px-3" onClick={() => void run(() => onDecision(application.id, "rejected"))}>Reject</Button></div>}</div></article>)}{!applications.length && <p className="rounded-2xl bg-white p-5 text-center font-semibold text-[#777184]">No applications yet.</p>}</div>
    <h2 className="mb-3 mt-8 text-2xl font-black">Hiring requests</h2><div className="space-y-3">{requests.map((r) => <article key={r.id} className="rounded-2xl bg-white p-4 ring-1 ring-[#E6DFD6]"><p className="font-black">{r.worker_name} · {r.job_title}</p><p className="text-sm font-semibold">{r.status}{r.phone ? ` · ${r.phone}` : " · Contact hidden until accepted"}</p></article>)}{!requests.length && <p className="rounded-2xl bg-white p-5 text-center font-semibold text-[#777184]">No hiring requests yet.</p>}</div>
    <Button variant="secondary" onClick={onExit} className="mt-6 w-full">Sign out</Button>
  </div>;
}
function AdminDashboard({
  language,
  setLanguage,
  onExit,
}: {
  language: Language;
  setLanguage: (l: Language) => void;
  onExit: () => void;
}) {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [complaints, setComplaints] = useState<AdminComplaint[]>([]);
  const [adminError, setAdminError] = useState("");
  const [adminLoading, setAdminLoading] = useState(true);
  useEffect(() => {
    Promise.all([getAdminStats(), getComplaints(), getAdminUsers()]).then(([s,c,u]) => { setStats(s); setComplaints(c); setAdminUsers(u); }).catch((e) => setAdminError(e instanceof Error ? e.message : "Could not load the admin dashboard.")).finally(() => setAdminLoading(false));
  }, []);
  const updateVerification = async (id: number, status: "verified" | "rejected") => { try { await setVerified(id,status); setAdminUsers(await getAdminUsers()); setAdminError(""); } catch (e) { setAdminError(e instanceof Error ? e.message : "Verification update failed."); } };
  const closeComplaint = async (id: number) => { try { await resolveComplaint(id); setComplaints(await getComplaints()); setAdminError(""); } catch (e) { setAdminError(e instanceof Error ? e.message : "Complaint update failed."); } };
  const metrics = [
    ["Registered workers", stats?.workers ?? "—", UsersRound],
    ["Employers", stats?.employers ?? "—", BriefcaseBusiness],
    ["Jobs posted", stats?.jobsPosted ?? "—", CalendarDays],
    ["Active jobs", stats?.activeJobs ?? "—", Check],
    ["Completed jobs", stats?.jobsFilled ?? "—", CalendarDays],
    ["Open complaints", stats?.pendingComplaints ?? "—", CircleHelp],
    ["Pending verifications", stats?.pendingVerifications ?? "—", Clock3],
  ] as const;
  return (
    <div className="min-h-screen bg-[#F7F4EF]">
      <AppHeader language={language} setLanguage={setLanguage} title="Safety dashboard" />
      <main className="mx-auto max-w-7xl px-4 py-7 md:px-8">
        {adminError && <p role="alert" className="mb-4 rounded-xl bg-[#FFF1EF] p-3 font-bold text-[#B42318]">{adminError}</p>}
        <div className="mb-7 flex items-center justify-between">
          <div>
            <p className="font-bold text-[#8A5700]">ShramSaathi Admin</p>
            <h1 className="text-3xl font-black text-[#292643]">Community overview</h1>
          </div>
          <Button variant="secondary" onClick={onExit} className="hidden md:block">
            Exit admin
          </Button>
        </div>
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          {metrics.map(([label, value, MetricIcon]) => (
            <div key={label} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-[#E6DFD6]">
              <span className="grid size-11 place-items-center rounded-xl bg-[#EEEFFB] text-[#2B2D6E]">
                <MetricIcon />
              </span>
              <p className="mt-4 text-3xl font-black text-[#292643]">{value}</p>
              <p className="mt-1 text-sm font-bold text-[#777184]">{label}</p>
            </div>
          ))}
        </section>
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_.7fr]">
          <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-[#E6DFD6]">
            <div className="border-b p-5">
              <h2 className="text-xl font-black">Verification queue</h2>
              <p className="text-sm font-semibold text-[#777184]">
                Employer verification requests are counted below; document review is not available.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left">
                <thead className="bg-[#F7F4EF] text-xs uppercase text-[#777184]">
                  <tr>
                    <th className="p-4">User</th>
                    <th className="p-4">Email</th>
                    <th className="p-4">Verification</th>
                    <th className="p-4">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {adminUsers.filter((worker) => worker.verification_status === "pending").map((worker) => (
                    <tr key={worker.id} className="border-t">
                      <td className="p-4 font-black">{worker.full_name} · {worker.role}</td>
                      <td className="p-4 font-semibold">{worker.email}</td>
                      <td className="p-4 font-semibold">{worker.verification_status}</td>
                      <td className="p-4">
                        <div className="flex gap-2">
                          <button
                            onClick={() => void updateVerification(worker.id,"verified")}
                            className="min-h-10 rounded-xl bg-[#16855B] px-3 font-bold text-white"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => void updateVerification(worker.id,"rejected")}
                            className="min-h-10 rounded-xl bg-[#FFF1EF] px-3 font-bold text-[#B42318]"
                          >
                            Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!adminLoading && !adminUsers.some((user) => user.verification_status === "pending") && (
                <p className="p-8 text-center font-bold text-[#777184]">All verification requests are reviewed.</p>
              )}
            </div>
          </section>
          <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-[#E6DFD6]">
            <h2 className="text-xl font-black">Open complaints</h2>
            <div className="mt-4 space-y-3">
              {complaints
              .filter((item) => item.status === "open")
                .map((complaint) => (
                  <div key={complaint.id} className="rounded-xl bg-[#FFF8E9] p-4">
                    <div className="flex justify-between">
                      <strong>User #{complaint.user_id}</strong>
                      <span className="text-xs font-black text-[#A15D00]">OPEN</span>
                    </div>
                    <p className="my-2 text-sm font-semibold text-[#625D67]">{complaint.category}: {complaint.description}</p>
                    <button
                      onClick={() => void closeComplaint(complaint.id)}
                      className="min-h-10 font-black text-[#2B2D6E]"
                    >
                      Mark resolved
                    </button>
                  </div>
                ))}
              {!adminLoading && !complaints.some((item) => item.status === "open") && (
                <p className="py-8 text-center font-bold text-[#777184]">No open complaints</p>
              )}
            </div>
          </section>
        </div>

        <Button variant="secondary" onClick={onExit} className="mt-6 w-full md:hidden">
          Exit admin
        </Button>
      </main>
    </div>
  );
}

export default function App() {
  const [role, setRole] = useState<Role>("landing");
  const [authRole, setAuthRole] = useState<AuthRole | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [language, setLanguage] = useState<Language>("en");
  const [profile, setProfile] = useState<ProfileDraft | null>(null);
  const [showSetup, setShowSetup] = useState(false);
  useEffect(() => {
    let active = true;
    authApi.me().catch(() => authApi.refresh().then((result) => result.user)).then(async (user) => {
      if (active) { setAuthUser(user); setRole(user.role); }
      if (user.role === "worker") {
        const p = await authApi.getWorkerProfile();
        if (active && p.skills?.length) {
          setProfile({ skills: p.skills as Skill[], areaName: p.location, maxTravelKm: p.max_travel_km, expectedWage: p.expected_wage, availableDates: p.availability.split(",").filter(Boolean) });
          if (!p.availability) setShowSetup(true);
        }
      }
    }).catch(() => {}).finally(() => { if (active) setAuthReady(true); });
    return () => { active = false; };
  }, []);
  const chooseRole = (next: Role) => {
    if (next === "worker" || next === "employer" || next === "admin") { setAuthRole(next); return; }
    setRole(next);
  };
  const exit = async () => {
    try { if (authUser) await authApi.logout(); } catch { /* The local UI still leaves the authenticated area when offline. */ }
    setAuthUser(null); setRole("landing"); setAuthRole(null); setShowSetup(false); setProfile(null);
  };
  if (!authReady) return <main className="grid min-h-screen place-items-center bg-[#FFFBF5] font-bold text-[#2B2D6E]">Checking your session…</main>;
  if (authRole && !authUser) return <AuthScreen role={authRole} onBack={() => setAuthRole(null)} onAuthenticated={(user) => {
    setAuthUser(user); setRole(user.role); setAuthRole(null);
    if (user.role === "worker" && !profile) setShowSetup(true);
  }} />;
  if (role === "landing")
    return <Landing language={language} setLanguage={setLanguage} onRole={chooseRole} />;
  if (role === "worker" && authUser?.role === "worker" && (showSetup || !profile))
    return (
      <WorkerSetup
        language={language}
        setLanguage={setLanguage}
        onExit={exit}
            onDone={async (draft) => {
          await authApi.saveWorkerProfile({ location: draft.areaName, primary_skill: draft.skills[0], skills: draft.skills, max_travel_km: draft.maxTravelKm, expected_wage: draft.expectedWage, availability: draft.availableDates.join(","), latitude: AREAS[draft.areaName].lat, longitude: AREAS[draft.areaName].lng });
          setProfile(draft);
          setShowSetup(false);
        }}
      />
    );
  if (role === "worker" && authUser?.role === "worker" && profile)
    return (
      <WorkerApp language={language} setLanguage={setLanguage} profile={profile} user={authUser} onSaveProfile={async (draft) => { await authApi.saveWorkerProfile({ location:draft.areaName, primary_skill:draft.skills[0], skills:draft.skills, max_travel_km:draft.maxTravelKm, expected_wage:draft.expectedWage, availability:draft.availableDates.join(","), latitude:AREAS[draft.areaName].lat, longitude:AREAS[draft.areaName].lng }); setProfile(draft); }} onExit={exit} />
    );
  if (role === "employer" && authUser?.role === "employer")
    return <EmployerApp language={language} setLanguage={setLanguage} onExit={exit} />;
  if (role !== "admin") { setRole("landing"); return <Landing language={language} setLanguage={setLanguage} onRole={chooseRole} />; }
  return <AdminDashboard language={language} setLanguage={setLanguage} onExit={exit} />;
}
