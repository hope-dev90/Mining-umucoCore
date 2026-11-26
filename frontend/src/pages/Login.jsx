import React, { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { useLanguage } from '../shared/contexts/LanguageContext';
import { useAuth } from '../shared/contexts/AuthContext';
import UmucoLogo from '../shared/components/UmucoLogo';
import { UMUCO_URL } from '../lib/localize';

// Uses the shared UmucoCore auth (same /auth endpoints, same accounts).
// Registration stays on UmucoCore.rw so there is one sign-up flow for the ecosystem.
export default function Login() {
  const { t } = useLanguage();
  const { user, login, googleLogin, verifyCode } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || '/dashboard';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [needsConfirm, setNeedsConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  // Administrators confirm a one-time code after their password.
  const [needsCode, setNeedsCode] = useState(false);
  const [code, setCode] = useState('');

  if (user) return <Navigate to={from} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setNeedsConfirm(false);
    setBusy(true);
    try {
      if (needsCode) {
        await verifyCode(email, code);
      } else {
        await login(email, password);
      }
      navigate(from, { replace: true });
    } catch (err) {
      if (err.code === 'MFA_REQUIRED') {
        setNeedsCode(true);
        setCode('');
      }
      setError(err.message);
      setNeedsConfirm(err.code === 'EMAIL_NOT_VERIFIED');
    } finally {
      setBusy(false);
    }
  };

  // Codes, confirmation and password resets run on UmucoCore.rw (one account for both sites).
  const umucoLogin = (extra = '') => `${UMUCO_URL}/login?email=${encodeURIComponent(email.trim())}${extra}`;

  const input = 'w-full px-4 py-3 rounded-xl border border-[#EADBC8] bg-[#FDFBF7] text-sm outline-none focus:border-[#8D493A]';
  return (
    <div className="py-14 md:py-20 px-4">
      <div className="max-w-md mx-auto bg-white border border-[#ECE5DC] rounded-[18px] p-8 shadow-[0_8px_24px_rgba(44,26,20,0.09)]">
        <UmucoLogo style={{ width: 48, height: 48, borderRadius: '50%', overflow: 'hidden' }} />
        <h1 className="mt-5 text-2xl font-bold text-[#2C1A14]">{t('login.title')}</h1>
        <p className="mt-1.5 text-sm text-[#6F5B55]">{t('login.subtitle')}</p>
        <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
          <label className="text-sm font-medium text-[#2A211D]">
            {t('login.email')}
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={`${input} mt-1.5`} />
          </label>
          <label className="text-sm font-medium text-[#2A211D]">
            {t('login.password')}
            <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={`${input} mt-1.5`} />
          </label>
          {needsCode && (
            <label className="text-sm font-medium text-[#2A211D]">
              {t('login.code')}
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                className={`${input} mt-1.5 tracking-[0.4em] text-center`}
              />
            </label>
          )}
          {error && (
            <p className="text-sm text-[#8D493A] bg-[#FCDFD3]/50 rounded-lg px-3 py-2" role="alert">
              {error}
              {needsConfirm && (
                <>
                  {' '}<a href={umucoLogin()} className="font-semibold underline">{t('login.confirmOnUmuco')}</a>
                </>
              )}
            </p>
          )}
          <a href={umucoLogin('&reset=1')} className="-mt-1 self-end text-xs font-semibold text-[#8D493A] hover:underline">{t('login.forgot')}</a>
          <button disabled={busy} className="mt-1 bg-[#8D493A] hover:bg-[#3E2723] disabled:opacity-60 text-[#FDFBF7] py-3 rounded-[25px] text-sm font-semibold transition-colors">
            {busy ? t('login.submitting') : t('login.submit')}
          </button>
        </form>
        <div className="my-5 flex items-center gap-3 text-xs text-[#8C847E]"><span className="flex-1 h-px bg-[#EADBC8]" />{t('login.or')}<span className="flex-1 h-px bg-[#EADBC8]" /></div>
        <div className="flex justify-center">
          <GoogleLogin
            onSuccess={async (cred) => {
              try { await googleLogin(cred.credential); navigate(from, { replace: true }); } catch (err) { setError(err.message); }
            }}
            onError={() => setError('Google sign-in failed')}
            shape="pill"
          />
        </div>
        <p className="mt-6 text-center text-sm text-[#6F5B55]">
          {t('login.noAccount')} <a href={`${UMUCO_URL}/signup`} className="font-semibold text-[#8D493A] hover:underline">{t('login.signupOnUmuco')}</a>
        </p>
      </div>
    </div>
  );
}
