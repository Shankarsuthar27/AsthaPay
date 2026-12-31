'use client';

import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, ArrowRight, ShieldCheck, CheckCircle2, Send, Loader2, MailCheck, KeyRound } from 'lucide-react';

interface DarkHeroCTAProps {
  onOpenDemoModal: () => void;
}

export const DarkHeroCTA: React.FC<DarkHeroCTAProps> = ({ onOpenDemoModal }) => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const [otpCode, setOtpCode] = useState('');
  const [otpChallengeToken, setOtpChallengeToken] = useState<string | null>(null);
  const [otpTargetEmail, setOtpTargetEmail] = useState<string | null>(null);
  const [emailVerificationToken, setEmailVerificationToken] = useState<string | null>(null);
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [otpNotice, setOtpNotice] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const otpInputRef = useRef<HTMLInputElement>(null);

  const normalizedEmail = email.trim().toLowerCase();
  const isEmailFormatValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail);
  const isEmailVerified = Boolean(
    emailVerificationToken && verifiedEmail && normalizedEmail === verifiedEmail
  );
  const hasActiveOtpForCurrentEmail = Boolean(
    otpChallengeToken && otpTargetEmail && normalizedEmail === otpTargetEmail
  );

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const handleSendOtp = async () => {
    setOtpError('');
    setOtpNotice('');
    setErrorMessage('');
    if (!isEmailFormatValid) {
      setOtpError('Enter a valid work email first.');
      return;
    }

    setSendingOtp(true);
    try {
      const res = await fetch('/api/demo-requests/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalizedEmail }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (typeof data?.retryAfterSeconds === 'number') {
          setResendCooldown(data.retryAfterSeconds);
        }
        throw new Error(data?.error || 'Failed to send verification OTP.');
      }

      setOtpChallengeToken(data.otpChallengeToken);
      setOtpTargetEmail(normalizedEmail);
      setEmailVerificationToken(null);
      setVerifiedEmail(null);
      setOtpCode('');
      setOtpNotice(data?.message || `6-digit OTP sent to ${normalizedEmail}.`);
      setResendCooldown(typeof data?.cooldownSeconds === 'number' ? data.cooldownSeconds : 59);
      setTimeout(() => otpInputRef.current?.focus(), 50);
    } catch (err: unknown) {
      setOtpError(err instanceof Error ? err.message : 'Unable to send OTP.');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    setOtpError('');
    setErrorMessage('');
    if (!hasActiveOtpForCurrentEmail || !otpChallengeToken) {
      setOtpError('Click Send OTP first.');
      return;
    }
    const cleanOtp = otpCode.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setOtpError('Enter the 6-digit OTP sent to your email.');
      otpInputRef.current?.focus();
      return;
    }

    setVerifyingOtp(true);
    try {
      const res = await fetch('/api/demo-requests/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: normalizedEmail,
          otp: cleanOtp,
          otpChallengeToken,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || 'OTP verification failed.');
      }

      setEmailVerificationToken(data.emailVerificationToken);
      setVerifiedEmail(normalizedEmail);
      setOtpChallengeToken(null);
      setOtpTargetEmail(null);
      setOtpCode('');
      setOtpError('');
      setOtpNotice('');
      setResendCooldown(0);
    } catch (err: unknown) {
      setOtpError(err instanceof Error ? err.message : 'Invalid OTP code.');
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEmailFormatValid) return;
    if (!isEmailVerified || !emailVerificationToken) {
      setErrorMessage('Please verify your email via OTP before requesting sandbox access.');
      return;
    }
    setLoading(true);
    setErrorMessage('');
    try {
      const res = await fetch('/api/demo-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: 'Sandbox Partner',
          businessEmail: normalizedEmail,
          mobileNumber: '+91 9999999999',
          companyName: normalizedEmail.split('@')[1]?.split('.')[0]?.toUpperCase() || 'Sandbox Partner',
          partnershipModel: 'Enterprise REST APIs',
          retailNetwork: '50–200 Retailers',
          selectedServices: ['Aadhaar Enabled Payment System (AePS)', 'Micro ATM', 'BBPS', 'Payout APIs'],
          additionalRequirements: 'Requested Instant Sandbox & API Swagger Documentation via Homepage CTA',
          emailVerificationToken,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit request');
      }
      setSubmitted(true);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Error sending credentials. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section id="demo" className="py-16 sm:py-24 relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 40, scale: 0.98 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="relative rounded-[40px] bg-gradient-to-br from-brand-navy via-brand-navy-card to-brand-navy-deep p-8 sm:p-14 lg:p-20 text-white shadow-2xl border border-slate-700/80 overflow-hidden"
        >
          {/* Background Geometric Mesh & Ambient Blobs */}
          <motion.div
            animate={{
              scale: [1, 1.1, 1],
              opacity: [0.2, 0.28, 0.2],
            }}
            transition={{
              duration: 8,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            className="absolute top-0 right-0 w-[500px] h-[500px] bg-brand-coral/20 rounded-full blur-3xl pointer-events-none -z-0"
          />
          <motion.div
            animate={{
              scale: [1, 1.12, 1],
              opacity: [0.2, 0.25, 0.2],
            }}
            transition={{
              duration: 9,
              repeat: Infinity,
              ease: 'easeInOut',
              delay: 1.5,
            }}
            className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-blue-600/20 rounded-full blur-3xl pointer-events-none -z-0"
          />
          <div className="absolute inset-0 bg-dot-pattern-dark opacity-30 pointer-events-none" />

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Content */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="lg:col-span-7 space-y-5 text-center lg:text-left"
            >
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-[11px] font-bold text-brand-coral">
                <Sparkles className="w-3 h-3" />
                <span>Zero Upfront Engineering</span>
              </div>

              <h2 className="text-2xl sm:text-4xl lg:text-4xl font-black tracking-tight leading-[1.15] text-white">
                Scale Your Network.{' '}
                <span className="gradient-text-coral">Power More Services.</span>
              </h2>

              <p className="text-sm sm:text-base text-slate-300 max-w-xl font-normal leading-relaxed">
                Join 1,200+ FinTechs, master distributors, and rural banking partners on AsthaPay.
              </p>

              {/* CTAs */}
              <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 pt-1.5">
                <motion.button
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={onOpenDemoModal}
                  className="w-full sm:w-auto px-6 py-3 rounded-full bg-gradient-to-r from-brand-coral via-[#FF6247] to-brand-coral-hover text-white font-black text-sm shadow-coral-glow hover:shadow-xl transition-all duration-300 flex items-center justify-center gap-2 group relative overflow-hidden"
                >
                  <span className="relative z-10 flex items-center gap-2">
                    <span>Schedule a Demo</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </span>
                  <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
                </motion.button>

                <motion.a
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  href="#services"
                  className="w-full sm:w-auto px-5 py-3 rounded-full bg-white/10 hover:bg-white/20 text-white font-bold text-sm border border-white/20 transition-all flex items-center justify-center gap-2"
                >
                  <span>Explore Solutions</span>
                </motion.a>
              </div>

              {/* Feature Points */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 text-[11px] font-semibold text-slate-300">
                <div className="flex items-center gap-1.5 justify-center lg:justify-start">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>24-Hour Deployment</span>
                </div>
                <div className="flex items-center gap-1.5 justify-center lg:justify-start">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Your Brand & Logo</span>
                </div>
                <div className="flex items-center gap-1.5 justify-center lg:justify-start">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Multi-Bank Switch</span>
                </div>
              </div>
            </motion.div>

            {/* Right Card / Interactive Quick Contact Form */}
            <motion.div
              initial={{ opacity: 0, x: 30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="lg:col-span-5 bg-white/10 backdrop-blur-xl p-6 sm:p-7 rounded-3xl border border-white/20 shadow-2xl"
            >
              <h3 className="text-lg sm:text-xl font-bold text-white mb-1.5">
                Instant Sandbox & Pricing
              </h3>
              <p className="text-xs text-slate-300 mb-4">
                Enter your work email for Swagger API docs and commission slabs.
              </p>

              {submitted ? (
                <div className="bg-emerald-500/20 border border-emerald-400/40 rounded-2xl p-4 text-center space-y-1.5">
                  <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center mx-auto text-sm">
                    ✓
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-white">Access Credentials Sent!</div>
                  <p className="text-[11px] text-slate-300">
                    Check your inbox for API keys and sandbox docs.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      Business Email
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="email"
                        required
                        placeholder="founder@yourfintech.com"
                        value={email}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          const nextNorm = nextVal.trim().toLowerCase();
                          setEmail(nextVal);
                          if (verifiedEmail && nextNorm !== verifiedEmail) {
                            setVerifiedEmail(null);
                            setEmailVerificationToken(null);
                          }
                          if (otpTargetEmail && nextNorm !== otpTargetEmail) {
                            setOtpChallengeToken(null);
                            setOtpTargetEmail(null);
                            setOtpCode('');
                            setResendCooldown(0);
                          }
                          if (otpError) setOtpError('');
                          if (otpNotice) setOtpNotice('');
                        }}
                        className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-slate-900/80 border border-slate-700 text-white placeholder-slate-500 text-xs focus:outline-none focus:border-brand-coral transition-colors"
                      />
                      {!isEmailVerified && (
                        <button
                          type="button"
                          onClick={handleSendOtp}
                          disabled={sendingOtp || !isEmailFormatValid || resendCooldown > 0}
                          className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-[11px] font-bold shrink-0 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {sendingOtp
                            ? 'Sending...'
                            : resendCooldown > 0
                            ? `${resendCooldown}s`
                            : hasActiveOtpForCurrentEmail
                            ? 'Resend OTP'
                            : 'Send OTP'}
                        </button>
                      )}
                    </div>
                  </div>

                  {isEmailVerified ? (
                    <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[11px] font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>Email verified via OTP</span>
                    </div>
                  ) : (
                    hasActiveOtpForCurrentEmail && (
                      <div className="space-y-1.5">
                        <div className="flex gap-2">
                          <div className="relative flex-1">
                            <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                            <input
                              ref={otpInputRef}
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              maxLength={6}
                              placeholder="Enter 6-digit OTP"
                              value={otpCode}
                              onChange={(e) => {
                                setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                                if (otpError) setOtpError('');
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  void handleVerifyOtp();
                                }
                              }}
                              className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-900/90 border border-slate-700 text-white font-mono text-xs font-bold tracking-[0.2em] placeholder:font-sans placeholder:tracking-normal placeholder:font-normal placeholder-slate-500 focus:outline-none focus:border-brand-coral"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={handleVerifyOtp}
                            disabled={verifyingOtp || otpCode.trim().length !== 6}
                            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold shrink-0 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {verifyingOtp ? 'Verifying...' : 'Verify OTP'}
                          </button>
                        </div>
                      </div>
                    )
                  )}

                  {otpError && (
                    <div className="p-2 rounded-lg bg-rose-500/20 border border-rose-400/30 text-rose-300 text-[11px]">
                      {otpError}
                    </div>
                  )}
                  {!otpError && otpNotice && !isEmailVerified && (
                    <div className="flex items-center gap-1.5 text-[11px] text-emerald-300">
                      <MailCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>{otpNotice}</span>
                    </div>
                  )}

                  {errorMessage && (
                    <div className="p-2 rounded-lg bg-rose-500/20 border border-rose-400/30 text-rose-300 text-[11px]">
                      {errorMessage}
                    </div>
                  )}

                  <motion.button
                    whileHover={{ scale: loading || !isEmailVerified ? 1 : 1.02 }}
                    whileTap={{ scale: loading || !isEmailVerified ? 1 : 0.98 }}
                    type="submit"
                    disabled={loading || !isEmailVerified}
                    className="w-full py-3 px-5 rounded-xl bg-brand-coral hover:bg-brand-coral-hover text-white text-[11px] font-black uppercase tracking-wider shadow-coral-glow transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Sending Sandbox Access...</span>
                      </>
                    ) : (
                      <>
                        <span>Get Sandbox Access</span>
                        <Send className="w-3 h-3" />
                      </>
                    )}
                  </motion.button>

                  <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1.5 border-t border-white/10">
                    <span className="flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3 text-emerald-400" /> 100% Privacy
                    </span>
                    <span>Support: 1800-123-4567</span>
                  </div>
                </form>
              )}
            </motion.div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
