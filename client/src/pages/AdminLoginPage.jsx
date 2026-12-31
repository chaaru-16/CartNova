import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getApiErrorMessage,
  requestAdminLoginOtpApi,
  setAdminToken,
  verifyAdminLoginOtpApi,
} from '../services/api';

function AdminLoginPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await requestAdminLoginOtpApi(email.trim());
      setStep('otp');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not send admin OTP.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await verifyAdminLoginOtpApi(email.trim(), otp.trim());
      setAdminToken(data.token);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Admin verification failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-4 sm:py-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">Admin Portal Login</h1>
        <p className="mt-1 text-sm text-slate-500">
          Only active admin accounts can authenticate.
        </p>

        {error && (
          <div className="mt-4 rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}

        {step === 'email' ? (
          <form onSubmit={handleRequestOtp} className="mt-6 space-y-4">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@example.com"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full cursor-pointer rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-600"
            >
              {submitting ? 'Sending OTP...' : 'Send Admin OTP'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="mt-6 space-y-4">
            <input
              type="text"
              required
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="Enter Admin OTP"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-center text-lg font-semibold tracking-widest"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full cursor-pointer rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-600"
            >
              {submitting ? 'Verifying...' : 'Verify & Enter Admin Dashboard'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default AdminLoginPage;
