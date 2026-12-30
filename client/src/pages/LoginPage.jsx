import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  requestLoginOtp,
  requestRegisterOtp,
  verifyLoginOtp,
  verifyRegisterOtp,
} from '../services/api';

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

function LoginPage() {
  const navigate = useNavigate();
  const { isAuthenticated, user, establishSession } = useAuth();

  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [step, setStep] = useState('email'); // 'email' | 'otp'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [expiryMinutes, setExpiryMinutes] = useState(10);
  const [resendTimer, setResendTimer] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (resendTimer <= 0) return;
    const id = setInterval(() => {
      setResendTimer((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [resendTimer]);

  if (isAuthenticated && user) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">You&apos;re signed in</h1>
        <p className="mt-2 text-sm text-slate-600">
          Logged in as <span className="font-semibold">{user.name}</span> ({user.email})
        </p>
        <Link
          to="/"
          className="mt-6 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
        >
          Back to CartNova
        </Link>
      </div>
    );
  }

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setStep('email');
    setOtp('');
    setError('');
    setNotice('');
  };

  const getApiErrorMessage = (err, fallback) =>
    err?.response?.data?.message || fallback;

  const handleRequestOtp = async (e) => {
    if (e) e.preventDefault();
    setError('');
    setNotice('');

    const trimmedEmail = email.trim();
    if (mode === 'register' && name.trim().length < 2) {
      setError('Please enter your name (at least 2 characters).');
      return;
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const data =
        mode === 'register'
          ? await requestRegisterOtp(name.trim(), trimmedEmail)
          : await requestLoginOtp(trimmedEmail);

      setExpiryMinutes(data.expiryMinutes || 10);
      setResendTimer(data.resendCooldownSeconds || 60);
      setStep('otp');
      setNotice(data.message || 'OTP sent to your email.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not send OTP. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');

    const trimmedOtp = otp.trim();
    if (!/^\d{4,8}$/.test(trimmedOtp)) {
      setError('Please enter the numeric OTP sent to your email.');
      return;
    }

    setSubmitting(true);
    try {
      const data =
        mode === 'register'
          ? await verifyRegisterOtp({
              name: name.trim(),
              email: email.trim(),
              otp: trimmedOtp,
            })
          : await verifyLoginOtp(email.trim(), trimmedOtp);

      establishSession(data.token, data.user);
      navigate('/', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'OTP verification failed. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-4 sm:py-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <div className="text-center">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-base font-bold text-white">
            C
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
            {mode === 'login' ? 'Sign in to CartNova' : 'Create your account'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Passwordless login with a one-time passcode sent to your email.
          </p>
        </div>

        {/* Mode toggle */}
        <div className="mt-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-medium">
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`cursor-pointer rounded-lg py-2 transition ${
              mode === 'login'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Log In
          </button>
          <button
            type="button"
            onClick={() => switchMode('register')}
            className={`cursor-pointer rounded-lg py-2 transition ${
              mode === 'register'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Register
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
          >
            {error}
          </div>
        )}

        {notice && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-700">
            {notice}
          </div>
        )}

        {step === 'email' ? (
          <form onSubmit={handleRequestOtp} noValidate className="mt-6 space-y-4">
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-sm font-medium text-slate-700"
                >
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-sm font-medium text-slate-700"
              >
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full cursor-pointer rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Sending OTP...' : 'Send OTP'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} noValidate className="mt-6 space-y-4">
            <p className="text-xs text-slate-500">
              We sent a verification code to{' '}
              <span className="font-semibold text-slate-800">{email.trim()}</span>.
              It expires in <span className="font-semibold">{expiryMinutes} minutes</span>.
            </p>

            <div>
              <label
                htmlFor="auth-otp"
                className="block text-sm font-medium text-slate-700"
              >
                Enter OTP
              </label>
              <input
                id="auth-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={8}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="6-digit code"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-center text-lg font-semibold tracking-widest text-slate-900 placeholder:text-sm placeholder:font-normal placeholder:tracking-normal focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full cursor-pointer rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Verifying...' : 'Verify & Continue'}
            </button>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setStep('email');
                  setOtp('');
                  setError('');
                  setNotice('');
                }}
                className="cursor-pointer font-medium text-slate-600 hover:text-slate-900"
              >
                Change email
              </button>

              <button
                type="button"
                onClick={() => handleRequestOtp()}
                disabled={resendTimer > 0 || submitting}
                className="cursor-pointer font-semibold text-indigo-600 hover:text-indigo-500 disabled:cursor-not-allowed disabled:text-slate-400"
              >
                {resendTimer > 0 ? `Resend OTP in ${resendTimer}s` : 'Resend OTP'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default LoginPage;
