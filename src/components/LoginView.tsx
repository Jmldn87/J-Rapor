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
  Eye,
  EyeOff,
  Loader2,
  LogIn,
  Mail,
  X,
} from 'lucide-react';
import { auth } from '../firebase';

const LOGIN_SCHOOL_NAME = 'SMK An-Nahdliyah';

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

  switch (code) {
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
      return 'Akun ini telah dinonaktifkan. Hubungi Admin Kurikulum.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan gagal, coba beberapa saat lagi.';
    case 'auth/network-request-failed':
      return 'Koneksi internet bermasalah. Periksa jaringan Anda dan coba lagi.';
    case 'auth/operation-not-allowed':
      return context === 'reset'
        ? 'Fitur atur ulang kata sandi belum diaktifkan. Hubungi Admin Kurikulum.'
        : 'Metode login ini belum diaktifkan di Firebase Console.';
    case 'auth/popup-closed-by-user':
      return 'Jendela login Google ditutup sebelum proses selesai.';
    case 'auth/cancelled-popup-request':
      return 'Permintaan login Google dibatalkan. Silakan coba lagi.';
    case 'auth/popup-blocked':
      return 'Pop-up login diblokir oleh browser. Izinkan pop-up untuk situs ini.';
    case 'auth/account-exists-with-different-credential':
      return 'Email ini sudah terdaftar menggunakan metode login lain.';
    default:
      return context === 'reset'
        ? 'Gagal mengirim tautan atur ulang kata sandi. Silakan coba beberapa saat lagi.'
        : 'Gagal masuk ke sistem. Silakan coba beberapa saat lagi.';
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
    <div className="flex min-h-screen flex-col justify-center bg-slate-900 px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto w-full max-w-md">
        <div className="rounded-xl border border-slate-800 bg-white p-5 shadow-xl sm:p-8">
          <div className="flex flex-col items-center text-center">
            <img
              src="/assets/aistudio/logo_2479db13.png"
              alt={`Logo ${LOGIN_SCHOOL_NAME}`}
              className="h-16 w-16 object-contain sm:h-20 sm:w-20"
            />
            <h1 className="mt-3.5 text-lg font-bold tracking-tight text-slate-900 sm:mt-4 sm:text-xl">
              J-Rapor · {LOGIN_SCHOOL_NAME}
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Masuk menggunakan akun Admin Kurikulum atau Wali Kelas
            </p>
          </div>

          {displayError && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs leading-relaxed text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{displayError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-slate-700">
                Alamat Email
              </label>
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
                className="mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 disabled:bg-slate-50"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="login-password" className="text-xs font-medium text-slate-700">
                  Kata Sandi
                </label>
                <button
                  type="button"
                  onClick={openResetModal}
                  disabled={isBusy}
                  className="text-xs font-medium text-slate-600 underline-offset-2 transition-colors hover:text-slate-900 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Lupa kata sandi?
                </button>
              </div>
              <div className="relative mt-1.5">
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
                  className="block w-full rounded-md border border-slate-300 bg-white py-2.5 pl-3.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 disabled:bg-slate-50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-700"
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-md bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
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

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-[11px] font-medium text-slate-400">atau</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={isBusy}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {googleLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Memproses...
              </>
            ) : (
              <>
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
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

          <p className="mt-5 text-center text-[11px] leading-relaxed text-slate-400">
            Jika belum memiliki akun wali kelas, hubungi Admin Kurikulum untuk pembuatan akun dan penugasan kelas.
          </p>
        </div>
        <p className="mt-5 text-center text-xs font-medium tracking-wide text-slate-200">
          Crafted by{' '}
          <span className="font-semibold text-white">Jamaludin, S.Kom</span>
        </p>
      </div>

      {resetModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[1px]"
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
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{resetError}</span>
              </div>
            )}

            {resetSuccess && (
              <div
                role="status"
                className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs leading-relaxed text-emerald-800"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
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
                  className="mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 disabled:bg-slate-50"
                />
              </div>

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeResetModal}
                  disabled={resetLoading}
                  className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {resetSuccess ? 'Tutup' : 'Batal'}
                </button>
                <button
                  type="submit"
                  disabled={resetLoading}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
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
