import { useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  Eye,
  EyeOff,
  Info,
  Loader2,
  Lock,
  LogIn,
  Mail,
  Printer,
  Users,
  X,
} from 'lucide-react';
import { auth } from '../firebase';

const LOGIN_SCHOOL_NAME = 'SMK An-Nahdliyah';
const SCHOOL_LOGO_SRC = '/assets/aistudio/logo_2479db13.png';
const SCHOOL_PHOTO_SRC = '/assets/aistudio/Gemini_Generated_Image__1__5a700430.jpeg';

interface LoginViewProps {
  externalError?: string | null;
  onClearExternalError?: () => void;
  onGoogleLoginStart?: () => void;
  onGoogleLoginError?: () => void;
}

function mapFirebaseAuthError(error: unknown, context: 'login' | 'reset' = 'login'): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  const message =
    typeof error === 'object' && error !== null && 'message' in error
      ? String((error as { message?: unknown }).message)
      : '';
  const host = typeof window !== 'undefined' ? window.location.hostname : 'domain ini';

  if (code) {
    console.error('[Firebase Auth]', code, message);
  } else if (message) {
    console.error('[Firebase Auth]', message);
  }

  switch (code) {
    case 'auth/unauthorized-domain':
      return `Domain "${host}" belum diizinkan di Firebase Console. Tambahkan domain tersebut di Authentication → Settings → Authorized domains.`;
    case 'auth/invalid-api-key':
      return 'Konfigurasi Firebase API Key tidak valid. Periksa variabel lingkungan di Vercel.';
    case 'auth/app-not-authorized':
      return `Aplikasi tidak diizinkan menggunakan domain "${host}". Periksa Authorized domains dan pembatasan API Key di Google Cloud Console.`;
    case 'auth/web-storage-unsupported':
      return 'Browser tidak mendukung penyimpanan web atau cookie diblokir. Coba gunakan browser lain atau izinkan cookie.';
    case 'auth/internal-error':
      return `Terjadi gangguan internal layanan login Firebase. Pastikan domain "${host}" sudah terdaftar di Authorized domains.`;
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/invalid-login-credentials':
      return 'Email atau kata sandi tidak sesuai.';
    case 'auth/user-not-found':
      return context === 'reset'
        ? 'Alamat email tersebut tidak terdaftar di sistem.'
        : 'Email atau kata sandi tidak sesuai.';
    case 'auth/invalid-email':
      return 'Format alamat email tidak valid.';
    case 'auth/missing-email':
      return 'Mohon masukkan alamat email terlebih dahulu.';
    case 'auth/missing-password':
      return 'Mohon masukkan kata sandi terlebih dahulu.';
    case 'auth/user-disabled':
      return 'Akun ini telah dinonaktifkan. Hubungi Admin Operator.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan gagal, coba beberapa saat lagi.';
    case 'auth/network-request-failed':
      return 'Koneksi internet bermasalah. Periksa jaringan Anda dan coba lagi.';
    case 'auth/operation-not-allowed':
      return context === 'reset'
        ? 'Fitur atur ulang kata sandi belum diaktifkan. Hubungi Admin Operator.'
        : 'Metode login ini belum diaktifkan di Firebase Console.';
    case 'auth/popup-closed-by-user':
      return 'Jendela login Google ditutup sebelum proses selesai.';
    case 'auth/cancelled-popup-request':
      return 'Permintaan login Google dibatalkan. Silakan coba lagi.';
    case 'auth/popup-blocked':
      return 'Pop-up login diblokir oleh browser. Izinkan pop-up untuk situs ini.';
    case 'auth/account-exists-with-different-credential':
      return 'Email ini sudah terdaftar menggunakan metode login lain.';
    default: {
      if (message.includes('referer') || message.includes('HTTP_REFERER')) {
        return `Akses API Key diblokir untuk domain "${host}". Tambahkan https://${host}/* pada HTTP referrers di Google Cloud Console.`;
      }
      const suffix = code ? ` (Kode: ${code})` : '';
      return context === 'reset'
        ? `Gagal mengirim tautan atur ulang kata sandi. Silakan coba beberapa saat lagi.${suffix}`
        : `Gagal masuk ke sistem. Silakan coba beberapa saat lagi.${suffix}`;
    }
  }
}

export function LoginView({
  externalError,
  onClearExternalError,
  onGoogleLoginStart,
  onGoogleLoginError,
}: LoginViewProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetSuccess, setResetSuccess] = useState<string | null>(null);

  const isBusy = loading || googleLoading;
  const displayError = errorMsg || externalError || null;

  useEffect(() => {
    if (!resetModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !resetLoading) {
        setResetModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [resetModalOpen, resetLoading]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    onClearExternalError?.();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMsg('Mohon lengkapi alamat email dan kata sandi.');
      return;
    }

    setErrorMsg(null);
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, trimmedEmail, password);
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err, 'login'));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (isBusy) return;
    onClearExternalError?.();
    setErrorMsg(null);
    setGoogleLoading(true);
    onGoogleLoginStart?.();
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
    } catch (err) {
      onGoogleLoginError?.();
      setErrorMsg(mapFirebaseAuthError(err, 'login'));
    } finally {
      setGoogleLoading(false);
    }
  };

  const openResetModal = () => {
    onClearExternalError?.();
    setResetEmail(email.trim());
    setResetError(null);
    setResetSuccess(null);
    setResetModalOpen(true);
  };

  const closeResetModal = () => {
    if (resetLoading) return;
    setResetModalOpen(false);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resetLoading) return;
    const targetEmail = resetEmail.trim();
    if (!targetEmail) {
      setResetError('Mohon masukkan alamat email akun Anda.');
      setResetSuccess(null);
      return;
    }

    setResetError(null);
    setResetSuccess(null);
    setResetLoading(true);
    try {
      await sendPasswordResetEmail(auth, targetEmail);
      setEmail(targetEmail);
      setResetSuccess(
        `Tautan atur ulang kata sandi telah dikirim ke ${targetEmail}. Silakan periksa kotak masuk atau folder spam email Anda.`
      );
    } catch (err) {
      setResetError(mapFirebaseAuthError(err, 'reset'));
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="relative grid h-[100dvh] max-h-[100dvh] w-full grid-cols-1 overflow-hidden bg-slate-900 lg:grid-cols-12">
      {/* Desktop Left Panel: Full-bleed School Photo Showcase */}
      <section
        aria-label="Profil SMK An-Nahdliyah"
        className="relative hidden h-full flex-col justify-end overflow-hidden bg-slate-900 lg:col-span-7 lg:flex"
      >
        {!photoFailed ? (
          <img
            src={SCHOOL_PHOTO_SRC}
            alt={`Gedung ${LOGIN_SCHOOL_NAME}`}
            referrerPolicy="no-referrer"
            onError={() => setPhotoFailed(true)}
            className="absolute inset-0 h-full w-full object-cover object-[50%_35%]"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-slate-800 via-slate-900 to-emerald-950"
          />
        )}

        {/* Measured contrast scrims harmonized with J-Rapor slate-900 */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-slate-900/95 via-slate-900/45 to-slate-900/15"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-slate-900/65 via-slate-900/15 to-slate-900/35"
        />

        <div className="relative z-10 p-12 xl:p-14">
          {!logoFailed ? (
            <img
              src={SCHOOL_LOGO_SRC}
              alt={`Logo ${LOGIN_SCHOOL_NAME}`}
              referrerPolicy="no-referrer"
              onError={() => setLogoFailed(true)}
              className="h-16 w-16 rounded-xl bg-white p-1.5 object-contain shadow-lg"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-white text-base font-bold text-emerald-700 shadow-lg">
              SMK
            </div>
          )}

          <h2 className="mt-4 text-3xl font-bold tracking-tight text-white xl:text-4xl">
            {LOGIN_SCHOOL_NAME}
          </h2>
          <p className="mt-1.5 text-base font-medium text-slate-200">
            Pusat Keunggulan · Kurikulum Merdeka
          </p>

          <ul className="mt-6 max-w-sm space-y-2.5 border-t border-white/20 pt-5 text-sm text-slate-100">
            <li className="flex items-center gap-3">
              <Printer className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              <span>Cetak Resmi F4 (215 × 330 mm)</span>
            </li>
            <li className="flex items-center gap-3">
              <Cloud className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              <span>Sinkronisasi Cloud Real-time</span>
            </li>
            <li className="flex items-center gap-3">
              <Users className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              <span>Akses Admin &amp; Wali Kelas</span>
            </li>
          </ul>
        </div>
      </section>

      {/* Right Panel (Desktop Split-Screen) / Full-Viewport (Mobile) — Unified Dark Glassmorphism */}
      <main className="relative flex h-full flex-col items-center justify-center gap-2 overflow-y-auto px-5 py-2.5 lg:col-span-5 lg:px-10 xl:px-14 [@media(min-height:740px)]:gap-4 [@media(min-height:740px)]:py-6">
        {/* Mobile full-bleed school photo backdrop + slate-emerald gradient + subtle grid */}
        <div
          aria-hidden="true"
          className="fixed inset-0 z-0 overflow-hidden bg-slate-900 lg:hidden"
        >
          {!photoFailed ? (
            <img
              src={SCHOOL_PHOTO_SRC}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setPhotoFailed(true)}
              className="h-full w-full object-cover object-center"
            />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950" />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-slate-900/75 via-slate-900/65 to-emerald-950/90" />
          <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.22)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.22)_1px,transparent_1px)] bg-[size:36px_36px] opacity-15" />
          <div className="pointer-events-none absolute -right-10 top-12 h-40 w-40 rounded-full bg-emerald-500/15 blur-3xl" />
          <div className="pointer-events-none absolute -left-10 bottom-10 h-44 w-44 rounded-full bg-emerald-500/15 blur-3xl" />
        </div>

        {/* Desktop layered slate + emerald atmospheric background */}
        <div
          aria-hidden="true"
          className="absolute inset-0 hidden bg-gradient-to-br from-slate-900 via-[#0e1e24] to-emerald-950 lg:block"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 hidden bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:32px_32px] lg:block"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 hidden h-80 w-80 rounded-full bg-emerald-500/20 blur-3xl lg:block"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 hidden h-72 w-72 rounded-full bg-slate-400/10 blur-3xl lg:block"
        />

        {/* Unified transparent branding header (Mobile & Desktop) */}
        <div className="relative z-10 flex shrink-0 flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-400/50 bg-emerald-950/60 p-1 shadow-[0_0_20px_rgba(16,185,129,0.25)] ring-4 ring-emerald-500/15 backdrop-blur-md [@media(min-height:740px)]:h-16 [@media(min-height:740px)]:w-16 [@media(min-height:740px)]:rounded-2xl [@media(min-height:740px)]:p-1.5">
            {!logoFailed ? (
              <img
                src={SCHOOL_LOGO_SRC}
                alt={`Logo ${LOGIN_SCHOOL_NAME}`}
                referrerPolicy="no-referrer"
                onError={() => setLogoFailed(true)}
                className="h-full w-full object-contain"
              />
            ) : (
              <span className="text-sm font-bold text-emerald-300 [@media(min-height:740px)]:text-lg">JR</span>
            )}
          </div>

          <h1 className="mt-1.5 text-2xl font-bold leading-none tracking-tight text-white [@media(min-height:740px)]:mt-2.5 [@media(min-height:740px)]:text-3xl">
            <span className="text-emerald-400">J</span>-Rapor
          </h1>
          <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-widest text-white/95 [@media(min-height:740px)]:mt-1 [@media(min-height:740px)]:text-xs">
            {LOGIN_SCHOOL_NAME}
          </p>
        </div>

        {/* Unified Dark Glassmorphism Login Card (Mobile & Desktop) */}
        <div className="relative z-10 w-full max-w-sm shrink-0 lg:max-w-[400px]">
          <div className="w-full overflow-hidden rounded-2xl border border-white/15 bg-slate-900/65 px-4 py-3.5 shadow-2xl backdrop-blur-xl [@media(min-height:740px)]:p-6">
            <div className="space-y-2.5 [@media(min-height:740px)]:space-y-3.5">
              {displayError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-400/35 bg-rose-950/65 px-3 py-2 text-[11px] leading-snug text-rose-100 [@media(min-height:740px)]:text-xs"
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-300 [@media(min-height:740px)]:h-4 [@media(min-height:740px)]:w-4" aria-hidden="true" />
                  <span>{displayError}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-2.5 [@media(min-height:740px)]:space-y-3.5">
                <div>
                  <label
                    htmlFor="login-email"
                    className="flex items-center gap-1.5 text-[11px] font-medium text-slate-200 [@media(min-height:740px)]:text-xs"
                  >
                    <Mail className="h-3.5 w-3.5 text-slate-300" aria-hidden="true" />
                    <span>Alamat Email</span>
                  </label>
                  <div className="relative mt-1 [@media(min-height:740px)]:mt-1.5">
                    <input
                      id="login-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                        if (externalError) onClearExternalError?.();
                      }}
                      placeholder="nama@gmail.com"
                      disabled={isBusy}
                      className="block w-full rounded-xl border border-white/15 bg-slate-950/65 px-3.5 py-2 text-[13px] text-white placeholder:text-slate-400 transition focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/20 disabled:opacity-60 [@media(min-height:740px)]:py-2.5 [@media(min-height:740px)]:text-sm"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="login-password"
                      className="flex items-center gap-1.5 text-[11px] font-medium text-slate-200 [@media(min-height:740px)]:text-xs"
                    >
                      <Lock className="h-3.5 w-3.5 text-slate-300" aria-hidden="true" />
                      <span>Kata Sandi</span>
                    </label>
                    <button
                      type="button"
                      onClick={openResetModal}
                      disabled={isBusy}
                      className="text-[11px] font-medium text-emerald-400 underline-offset-2 transition hover:text-emerald-300 hover:underline disabled:cursor-not-allowed disabled:opacity-50 [@media(min-height:740px)]:text-xs"
                    >
                      Lupa kata sandi?
                    </button>
                  </div>
                  <div className="relative mt-1 [@media(min-height:740px)]:mt-1.5">
                    <input
                      id="login-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                        if (externalError) onClearExternalError?.();
                      }}
                      placeholder="Masukkan kata sandi"
                      disabled={isBusy}
                      className="block w-full rounded-xl border border-white/15 bg-slate-950/65 py-2 pl-3.5 pr-10 text-[13px] text-white placeholder:text-slate-400 transition focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/20 disabled:opacity-60 [@media(min-height:740px)]:py-2.5 [@media(min-height:740px)]:text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 transition hover:text-white"
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-[13px] font-semibold text-white shadow-lg shadow-emerald-950/40 transition hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 [@media(min-height:740px)]:h-11 [@media(min-height:740px)]:text-sm"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Memproses...
                    </>
                  ) : (
                    <>
                      <LogIn className="h-4 w-4" />
                      Masuk ke Sistem
                    </>
                  )}
                </button>
              </form>

              <div className="my-0.5 flex items-center gap-3 [@media(min-height:740px)]:my-1">
                <div className="h-px flex-1 bg-white/15" />
                <span className="text-[10px] font-medium text-slate-400 [@media(min-height:740px)]:text-[11px]">atau</span>
                <div className="h-px flex-1 bg-white/15" />
              </div>

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={isBusy}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white px-4 text-[13px] font-semibold text-slate-900 shadow-sm transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/50 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 [@media(min-height:740px)]:h-11 [@media(min-height:740px)]:text-sm"
              >
                {googleLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Memproses...
                  </>
                ) : (
                  <>
                    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                      />
                    </svg>
                    Masuk dengan Google (Admin)
                  </>
                )}
              </button>

              <div className="flex items-start gap-2 rounded-xl border border-white/15 bg-emerald-950/40 px-3 py-2 text-[10.5px] leading-snug text-slate-200/90 [@media(min-height:740px)]:py-2.5 [@media(min-height:740px)]:text-[11px]">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                <p>
                  Belum memiliki akun wali kelas? Hubungi Admin Operator untuk pembuatan akun dan penugasan kelas.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Unified footer (Mobile & Desktop) */}
        <footer className="relative z-10 shrink-0 text-center">
          <p className="text-[11px] text-slate-200/90 [@media(min-height:740px)]:text-xs">
            Crafted by <span className="font-semibold text-white">Jamaludin, S.Kom</span>
          </p>
        </footer>
      </main>

      {resetModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[2px]"
          onClick={closeResetModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-password-title"
            className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="reset-password-title"
                  className="text-base font-semibold text-slate-900"
                >
                  Atur Ulang Kata Sandi
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Masukkan alamat email terdaftar. Kami akan mengirimkan tautan untuk membuat kata sandi baru.
                </p>
              </div>
              <button
                type="button"
                onClick={closeResetModal}
                disabled={resetLoading}
                className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
                aria-label="Tutup dialog atur ulang kata sandi"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {resetError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs leading-relaxed text-rose-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                <span>{resetError}</span>
              </div>
            )}

            {resetSuccess && (
              <div
                role="status"
                className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs leading-relaxed text-emerald-800"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>{resetSuccess}</span>
              </div>
            )}

            <form onSubmit={handleResetPassword} className="mt-4 space-y-4">
              <div>
                <label htmlFor="reset-email" className="block text-xs font-medium text-slate-700">
                  Alamat Email
                </label>
                <input
                  id="reset-email"
                  name="reset-email"
                  type="email"
                  autoComplete="email"
                  autoFocus
                  value={resetEmail}
                  onChange={(e) => {
                    setResetEmail(e.target.value);
                    if (resetError) setResetError(null);
                    if (resetSuccess) setResetSuccess(null);
                  }}
                  placeholder="nama@gmail.com"
                  disabled={resetLoading}
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 disabled:bg-slate-50"
                />
              </div>

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeResetModal}
                  disabled={resetLoading}
                  className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {resetSuccess ? 'Tutup' : 'Batal'}
                </button>
                <button
                  type="submit"
                  disabled={resetLoading}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {resetLoading ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Memproses...
                    </>
                  ) : (
                    <>
                      <Mail className="h-3.5 w-3.5" />
                      Kirim Tautan Reset
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
