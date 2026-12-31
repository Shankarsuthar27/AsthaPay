'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  X, 
  Sparkles, 
  CheckCircle2, 
  ShieldCheck, 
  ArrowRight, 
  Building, 
  Phone, 
  Mail, 
  User, 
  Check, 
  Loader2,
  FileText,
  ExternalLink,
  Download,
  Layers,
  ChevronDown,
  RefreshCw,
  MailCheck,
  KeyRound
} from 'lucide-react';
import Link from 'next/link';

interface DemoModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const COUNTRY_CODES = [
  { code: '+91', country: 'IN', label: 'India (+91)' },
  { code: '+1', country: 'US', label: 'USA / Canada (+1)' },
  { code: '+44', country: 'GB', label: 'UK (+44)' },
  { code: '+971', country: 'AE', label: 'UAE (+971)' },
  { code: '+65', country: 'SG', label: 'Singapore (+65)' },
  { code: '+60', country: 'MY', label: 'Malaysia (+60)' },
  { code: '+966', country: 'SA', label: 'Saudi Arabia (+966)' },
];

const PARTNERSHIP_MODELS = [
  {
    name: 'White-Label B2B Portal & App',
    desc: 'Branded web portal, mobile app & full retailer/distributor management',
  },
  {
    name: 'Master Distributor Model',
    desc: 'Multi-level downline hierarchy, credit management & territory scale',
  },
  {
    name: 'Enterprise REST APIs',
    desc: 'Embeddable banking, payout rails, verification & webhooks',
  },
  {
    name: 'Hardware Micro ATM Distribution',
    desc: 'mPOS devices, EMV processing, terminal management & settlements',
  },
];

const RETAIL_NETWORKS = [
  'Starting New (1–10 Retailers)',
  '10–50 Retailers',
  '50–200 Retailers',
  '200–1,000+ Retailers',
  'Enterprise Bank Switch',
];

export const BASIC_SERVICES = [
  'Aadhaar Enabled Payment System (AePS)',
  'Domestic Money Transfer (DMT)',
  'Micro ATM',
  'Mobile Recharge',
  'DTH Recharge',
  'Electricity Bill Payment',
  'FASTag Recharge',
];

export const ADVANCED_SERVICES = [
  'Aadhaar Pay',
  'BBPS',
  'PAN Card Services',
  'Insurance Services',
  'Travel Booking',
  'UPI Services',
  'Distributor & Retailer Management',
];

export const PRO_SERVICES = [
  'Banking APIs',
  'Payout APIs',
  'Account Verification',
  'KYC / eKYC',
  'Merchant Onboarding',
  'Commission Management',
  'Other FinTech Services',
];

export const ALL_SERVICES = [
  ...BASIC_SERVICES,
  ...ADVANCED_SERVICES,
  ...PRO_SERVICES,
];

export const SERVICE_TIER_MAP: Record<string, 'Basic' | 'Advanced' | 'Pro'> = {};
BASIC_SERVICES.forEach((s) => { SERVICE_TIER_MAP[s] = 'Basic'; });
ADVANCED_SERVICES.forEach((s) => { SERVICE_TIER_MAP[s] = 'Advanced'; });
PRO_SERVICES.forEach((s) => { SERVICE_TIER_MAP[s] = 'Pro'; });

export const PLANS_CONFIG = [
  {
    id: 'Basic' as const,
    name: 'Basic Plan',
    countText: '7 Services',
    services: BASIC_SERVICES,
  },
  {
    id: 'Advanced' as const,
    name: 'Advanced Plan',
    countText: '14 Services',
    services: [...BASIC_SERVICES, ...ADVANCED_SERVICES],
  },
  {
    id: 'Pro' as const,
    name: 'Pro Plan',
    countText: 'All 21 Services',
    services: ALL_SERVICES,
  },
];

type SecurityOperator = '×' | '+';

interface SecurityChallenge {
  a: number;
  b: number;
  op: SecurityOperator;
  answer: number;
}

const createSecurityChallenge = (prev?: SecurityChallenge): SecurityChallenge => {
  for (let i = 0; i < 6; i++) {
    const op: SecurityOperator = Math.random() < 0.6 ? '×' : '+';
    const a = Math.floor(Math.random() * 8) + 2; // 2..9
    const b = Math.floor(Math.random() * 8) + 2; // 2..9
    const answer = op === '×' ? a * b : a + b;
    if (!prev || prev.a !== a || prev.b !== b || prev.op !== op) {
      return { a, b, op, answer };
    }
  }
  return { a: 3, b: 5, op: '×', answer: 15 };
};

export const DemoModal: React.FC<DemoModalProps> = ({ isOpen, onClose }) => {
  const [step, setStep] = useState<'form' | 'success'>('form');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [generatedProposalId, setGeneratedProposalId] = useState<string | null>(null);
  const [emailStatus, setEmailStatus] = useState<string | null>(null);
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(null);

  const [countryCode, setCountryCode] = useState('+91');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [honeypot, setHoneypot] = useState('');

  const [securityChallenge, setSecurityChallenge] = useState<SecurityChallenge>({
    a: 3,
    b: 5,
    op: '×',
    answer: 15,
  });
  const [securityAnswer, setSecurityAnswer] = useState('');
  const [securityError, setSecurityError] = useState<string | null>(null);
  const securityInputRef = useRef<HTMLInputElement>(null);

  const [otpCode, setOtpCode] = useState('');
  const [otpChallengeToken, setOtpChallengeToken] = useState<string | null>(null);
  const [otpTargetEmail, setOtpTargetEmail] = useState<string | null>(null);
  const [emailVerificationToken, setEmailVerificationToken] = useState<string | null>(null);
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpNotice, setOtpNotice] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const otpInputRef = useRef<HTMLInputElement>(null);

  const [selectedPlan, setSelectedPlan] = useState<'Basic' | 'Advanced' | 'Pro' | 'Custom'>('Advanced');

  const [formData, setFormData] = useState({
    fullName: '',
    businessEmail: '',
    companyName: '',
    partnershipModel: 'White-Label B2B Portal & App',
    retailNetwork: '50–200 Retailers',
    selectedServices: [...BASIC_SERVICES, ...ADVANCED_SERVICES], // 14 services by default (Advanced Plan)
    additionalRequirements: '',
  });

  const normalizedBusinessEmail = formData.businessEmail.trim().toLowerCase();
  const isEmailFormatValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedBusinessEmail);
  const isEmailVerified = Boolean(
    emailVerificationToken &&
      verifiedEmail &&
      normalizedBusinessEmail === verifiedEmail
  );
  const hasActiveOtpForCurrentEmail = Boolean(
    otpChallengeToken &&
      otpTargetEmail &&
      normalizedBusinessEmail === otpTargetEmail
  );

  const handleRefreshSecurityCheck = useCallback(() => {
    setSecurityChallenge((prev) => createSecurityChallenge(prev));
    setSecurityAnswer('');
    setSecurityError(null);
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (isOpen) {
      setSecurityChallenge((prev) => createSecurityChallenge(prev));
      setSecurityAnswer('');
      setSecurityError(null);
      setOtpCode('');
      setOtpChallengeToken(null);
      setOtpTargetEmail(null);
      setEmailVerificationToken(null);
      setVerifiedEmail(null);
      setOtpError(null);
      setOtpNotice(null);
      setResendCooldown(0);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handlePlanSelect = (planId: 'Basic' | 'Advanced' | 'Pro') => {
    setSelectedPlan(planId);
    const plan = PLANS_CONFIG.find((p) => p.id === planId);
    if (plan) {
      setFormData((prev) => ({
        ...prev,
        selectedServices: [...plan.services],
      }));
    }
  };

  const handleServiceToggle = (serviceName: string) => {
    let nextServices: string[];
    if (formData.selectedServices.includes(serviceName)) {
      if (formData.selectedServices.length === 1) return; // keep at least 1
      nextServices = formData.selectedServices.filter((s) => s !== serviceName);
    } else {
      nextServices = [...formData.selectedServices, serviceName];
    }

    setFormData((prev) => ({
      ...prev,
      selectedServices: nextServices,
    }));

    // Auto-detect plan match
    const isBasicMatch =
      BASIC_SERVICES.length === nextServices.length &&
      BASIC_SERVICES.every((s) => nextServices.includes(s));
    const isAdvancedMatch =
      BASIC_SERVICES.length + ADVANCED_SERVICES.length === nextServices.length &&
      [...BASIC_SERVICES, ...ADVANCED_SERVICES].every((s) => nextServices.includes(s));
    const isProMatch = ALL_SERVICES.length === nextServices.length;

    if (isBasicMatch) {
      setSelectedPlan('Basic');
    } else if (isAdvancedMatch) {
      setSelectedPlan('Advanced');
    } else if (isProMatch) {
      setSelectedPlan('Pro');
    } else {
      setSelectedPlan('Custom');
    }
  };

  const handleSelectAllServices = () => {
    setSelectedPlan('Pro');
    setFormData((prev) => ({ ...prev, selectedServices: [...ALL_SERVICES] }));
  };

  const handleResetServices = () => {
    setSelectedPlan('Basic');
    setFormData((prev) => ({ ...prev, selectedServices: [...BASIC_SERVICES] }));
  };

  const handleSendOtp = async () => {
    setOtpError(null);
    setOtpNotice(null);
    setErrorMessage(null);

    if (!isEmailFormatValid) {
      setOtpError('Please enter a valid business email address above first.');
      return;
    }

    setSendingOtp(true);
    try {
      const res = await fetch('/api/demo-requests/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalizedBusinessEmail }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (typeof data?.retryAfterSeconds === 'number') {
          setResendCooldown(data.retryAfterSeconds);
        }
        throw new Error(data?.error || 'Failed to send verification OTP.');
      }

      setOtpChallengeToken(data.otpChallengeToken);
      setOtpTargetEmail(normalizedBusinessEmail);
      setEmailVerificationToken(null);
      setVerifiedEmail(null);
      setOtpCode('');
      setOtpNotice(data?.message || `6-digit OTP sent to ${normalizedBusinessEmail}.`);
      setResendCooldown(typeof data?.cooldownSeconds === 'number' ? data.cooldownSeconds : 59);

      setTimeout(() => {
        otpInputRef.current?.focus();
      }, 50);
    } catch (err: unknown) {
      setOtpError(err instanceof Error ? err.message : 'Unable to send OTP. Please try again.');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    setOtpError(null);
    setErrorMessage(null);

    if (!hasActiveOtpForCurrentEmail || !otpChallengeToken) {
      setOtpError('Please click Send OTP first.');
      return;
    }

    const cleanOtp = otpCode.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setOtpError('Please enter the 6-digit OTP code sent to your email.');
      otpInputRef.current?.focus();
      return;
    }

    setVerifyingOtp(true);
    try {
      const res = await fetch('/api/demo-requests/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: normalizedBusinessEmail,
          otp: cleanOtp,
          otpChallengeToken,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || 'OTP verification failed. Please try again.');
      }

      setEmailVerificationToken(data.emailVerificationToken);
      setVerifiedEmail(normalizedBusinessEmail);
      setOtpChallengeToken(null);
      setOtpTargetEmail(null);
      setOtpCode('');
      setOtpError(null);
      setOtpNotice(null);
      setResendCooldown(0);
    } catch (err: unknown) {
      setOtpError(err instanceof Error ? err.message : 'Invalid OTP code.');
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Basic client validation
    if (!formData.fullName.trim()) {
      setErrorMessage('Please enter your full name.');
      return;
    }
    if (!formData.businessEmail.trim() || !formData.businessEmail.includes('@')) {
      setErrorMessage('Please enter a valid business email address.');
      return;
    }
    if (!isEmailVerified || !emailVerificationToken) {
      setOtpError('Please verify your business email with OTP before submitting.');
      setErrorMessage('Please verify your business email with OTP before submitting.');
      return;
    }
    const cleanDigits = phoneDigits.replace(/\D/g, '');
    if (cleanDigits.length < 9) {
      setErrorMessage('Please enter a valid mobile number.');
      return;
    }
    if (formData.selectedServices.length === 0) {
      setErrorMessage('Please select at least one FinTech service.');
      return;
    }

    const trimmedSecurityAnswer = securityAnswer.trim();
    if (!trimmedSecurityAnswer) {
      setSecurityError('Please solve the security check.');
      setErrorMessage('Please complete the security check.');
      securityInputRef.current?.focus();
      return;
    }
    if (Number(trimmedSecurityAnswer) !== securityChallenge.answer) {
      setSecurityError('Incorrect answer. Please try again.');
      setErrorMessage('Incorrect security check answer. Please try again.');
      securityInputRef.current?.focus();
      return;
    }

    setSecurityError(null);
    setSubmitting(true);

    try {
      const fullMobile = `${countryCode} ${cleanDigits}`;
      const res = await fetch('/api/demo-requests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fullName: formData.fullName.trim(),
          mobileNumber: fullMobile,
          businessEmail: formData.businessEmail.trim().toLowerCase(),
          companyName: formData.companyName.trim() || `${formData.fullName.trim()}'s Network`,
          partnershipModel: formData.partnershipModel,
          retailNetwork: formData.retailNetwork,
          selectedPlan: `${selectedPlan} Plan`,
          selectedServices: formData.selectedServices,
          additionalRequirements: formData.additionalRequirements.trim(),
          emailVerificationToken,
          source: 'demo-modal',
          securityCheck: {
            a: securityChallenge.a,
            b: securityChallenge.b,
            operator: securityChallenge.op,
            answer: Number(trimmedSecurityAnswer),
          },
          honeypot: honeypot || undefined,
        }),
      });

      let data: any = null;
      try {
        const text = await res.text();
        data = text ? JSON.parse(text) : null;
      } catch {
        // Non-JSON response (e.g. server HTML error page)
      }

      if (!res.ok) {
        throw new Error(data?.error || `Server responded with status ${res.status}. Please try again.`);
      }

      if (!data) {
        throw new Error('Received an empty response from server.');
      }

      setGeneratedProposalId(data.proposalId);
      setEmailStatus(data.emailStatus || null);
      setConfirmationMessage(data.message || null);
      setStep('success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error submitting request. Please try again.';
      setErrorMessage(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetAndClose = () => {
    setStep('form');
    setErrorMessage(null);
    setSecurityError(null);
    setSecurityAnswer('');
    setOtpCode('');
    setOtpChallengeToken(null);
    setOtpTargetEmail(null);
    setEmailVerificationToken(null);
    setVerifiedEmail(null);
    setOtpError(null);
    setOtpNotice(null);
    setResendCooldown(0);
    setEmailStatus(null);
    setConfirmationMessage(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      {/* Dark Backdrop */}
      <div
        className="fixed inset-0 bg-[#051329]/80 backdrop-blur-sm transition-opacity"
        onClick={handleResetAndClose}
      />

      {/* Modal Card */}
      <div className="relative w-full max-w-2xl bg-white rounded-t-[28px] sm:rounded-3xl shadow-2xl border border-slate-100 overflow-hidden z-10 max-h-[94vh] sm:max-h-[92vh] flex flex-col animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-[#071F48] via-[#0c2b61] to-[#071F48] p-4 sm:p-5 text-white flex items-center justify-between shrink-0 border-b border-slate-700/60">
          <div className="pr-2">
            <div className="inline-flex items-center gap-1.5 text-[#FF5733] text-[11px] font-bold mb-0.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Automated Proposal Generation</span>
            </div>
            <h3 className="text-base sm:text-xl font-black text-white leading-tight">
              Schedule Your Free Live Product Demo
            </h3>
            <p className="text-[11px] text-slate-300 mt-0.5">
              Receive a personalized FinTech infrastructure proposal and immediate sandbox access.
            </p>
          </div>

          <button
            onClick={handleResetAndClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 active:bg-white/30 text-white flex items-center justify-center transition-colors shrink-0 -mr-1"
            aria-label="Close Modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain flex-1">
          {step === 'form' ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              
              {/* Anti-spam honeypot (hidden) */}
              <input
                type="text"
                name="website_url"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
                className="hidden"
                aria-hidden="true"
              />

              {errorMessage && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                  {errorMessage}
                </div>
              )}

              {/* Row 1: Full Name & Mobile Number (WhatsApp) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Full Name *
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      required
                      placeholder="Vikram Malhotra"
                      value={formData.fullName}
                      onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-[#FF5733]/20 focus:border-[#FF5733] bg-slate-50/50 focus:bg-white transition-all font-medium"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Mobile Number (WhatsApp) *
                  </label>
                  <div className="flex gap-1.5">
                    <div className="relative w-28 shrink-0">
                      <select
                        value={countryCode}
                        onChange={(e) => setCountryCode(e.target.value)}
                        className="w-full appearance-none pl-2.5 pr-6 py-2.5 rounded-xl border border-slate-200 text-slate-800 text-xs font-bold bg-slate-50/80 focus:bg-white focus:outline-none focus:border-[#FF5733]"
                      >
                        {COUNTRY_CODES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.code} ({c.country})
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3 h-3 text-slate-400 absolute right-2 top-3.5 pointer-events-none" />
                    </div>

                    <div className="relative flex-1">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type="tel"
                        required
                        placeholder="98765 43210"
                        value={phoneDigits}
                        onChange={(e) => setPhoneDigits(e.target.value)}
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-[#FF5733]/20 focus:border-[#FF5733] bg-slate-50/50 focus:bg-white transition-all font-medium"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Row 2: Business Email & Company / Brand Name */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Business Email *
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="email"
                      required
                      placeholder="vikram@malhotrapay.in"
                      value={formData.businessEmail}
                      onChange={(e) => {
                        const nextEmail = e.target.value;
                        const nextNormalized = nextEmail.trim().toLowerCase();
                        setFormData({ ...formData, businessEmail: nextEmail });
                        if (verifiedEmail && nextNormalized !== verifiedEmail) {
                          setVerifiedEmail(null);
                          setEmailVerificationToken(null);
                        }
                        if (otpTargetEmail && nextNormalized !== otpTargetEmail) {
                          setOtpChallengeToken(null);
                          setOtpTargetEmail(null);
                          setOtpCode('');
                          setResendCooldown(0);
                        }
                        if (otpError) setOtpError(null);
                        if (otpNotice) setOtpNotice(null);
                      }}
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-[#FF5733]/20 focus:border-[#FF5733] bg-slate-50/50 focus:bg-white transition-all font-medium"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Company / Brand Name
                  </label>
                  <div className="relative">
                    <Building className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      placeholder="Malhotra Digital Kendra"
                      value={formData.companyName}
                      onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-[#FF5733]/20 focus:border-[#FF5733] bg-slate-50/50 focus:bg-white transition-all font-medium"
                    />
                  </div>
                </div>
              </div>

              {/* Verify Email with OTP Section */}
              {isEmailVerified ? (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-emerald-900">
                        Email Verified via OTP
                      </p>
                      <p className="text-[11px] text-emerald-700 truncate">
                        {verifiedEmail}
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-white text-emerald-700 border border-emerald-200 text-[10px] font-bold uppercase tracking-wide shrink-0">
                    Verified
                  </span>
                </div>
              ) : (
                <div
                  className={`rounded-2xl border p-3.5 space-y-2.5 transition-colors ${
                    otpError
                      ? 'border-red-200 bg-red-50/40'
                      : 'border-slate-200 bg-slate-50/80'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <MailCheck className="w-4 h-4 text-[#FF5733] shrink-0" />
                        <span className="text-xs font-bold text-slate-800">
                          Verify Business Email (OTP) *
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {hasActiveOtpForCurrentEmail
                          ? `Enter the 6-digit OTP sent to ${otpTargetEmail}`
                          : isEmailFormatValid
                          ? `Send a 6-digit verification OTP to ${normalizedBusinessEmail}`
                          : 'Enter your Business Email above, then click Send OTP'}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleSendOtp}
                      disabled={sendingOtp || !isEmailFormatValid || resendCooldown > 0}
                      className="px-3.5 py-2 rounded-xl bg-[#071F48] hover:bg-[#0c2b61] text-white text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {sendingOtp ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Sending...</span>
                        </>
                      ) : resendCooldown > 0 ? (
                        <span>Resend in {resendCooldown}s</span>
                      ) : hasActiveOtpForCurrentEmail ? (
                        <span>Resend OTP</span>
                      ) : (
                        <span>Send OTP</span>
                      )}
                    </button>
                  </div>

                  {hasActiveOtpForCurrentEmail && (
                    <div className="flex items-center gap-2 pt-0.5">
                      <div className="relative flex-1">
                        <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                        <input
                          ref={otpInputRef}
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          maxLength={6}
                          autoComplete="one-time-code"
                          placeholder="Enter 6-digit OTP"
                          value={otpCode}
                          onChange={(e) => {
                            const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
                            setOtpCode(digits);
                            if (otpError) setOtpError(null);
                            if (errorMessage) setErrorMessage(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void handleVerifyOtp();
                            }
                          }}
                          className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white font-mono text-sm font-bold tracking-[0.2em] text-slate-900 placeholder:font-sans placeholder:tracking-normal placeholder:font-normal placeholder:text-xs focus:outline-none focus:ring-2 focus:ring-[#FF5733]/20 focus:border-[#FF5733] transition-all"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={handleVerifyOtp}
                        disabled={verifyingOtp || otpCode.trim().length !== 6}
                        className="px-4 py-2 rounded-xl bg-[#FF5733] hover:bg-[#E03E1D] text-white text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {verifyingOtp ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Verifying...</span>
                          </>
                        ) : (
                          <span>Verify OTP</span>
                        )}
                      </button>
                    </div>
                  )}

                  {otpError && (
                    <p className="text-[11px] font-semibold text-red-600">
                      {otpError}
                    </p>
                  )}
                  {!otpError && otpNotice && (
                    <p className="text-[11px] font-semibold text-emerald-700">
                      {otpNotice}
                    </p>
                  )}
                </div>
              )}

              {/* Partnership Model Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  Partnership Model *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {PARTNERSHIP_MODELS.map((model) => {
                    const isSelected = formData.partnershipModel === model.name;
                    return (
                      <button
                        type="button"
                        key={model.name}
                        onClick={() => setFormData({ ...formData, partnershipModel: model.name })}
                        className={`p-2.5 rounded-xl border text-left transition-all flex items-start justify-between gap-2 ${
                          isSelected
                            ? 'bg-[#071F48] text-white border-[#071F48] shadow-sm'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <div>
                          <p className={`text-xs font-bold ${isSelected ? 'text-white' : 'text-slate-900'}`}>
                            {model.name}
                          </p>
                          <p className={`text-[10px] mt-0.5 leading-tight ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                            {model.desc}
                          </p>
                        </div>
                        {isSelected && <Check className="w-4 h-4 text-[#FF5733] shrink-0 mt-0.5" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Estimated Retail Network */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  Estimated Retail Network *
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                  {RETAIL_NETWORKS.map((opt) => {
                    const isSelected = formData.retailNetwork === opt;
                    return (
                      <button
                        type="button"
                        key={opt}
                        onClick={() => setFormData({ ...formData, retailNetwork: opt })}
                        className={`py-2 px-1 rounded-xl border text-center text-[11px] font-bold transition-all ${
                          isSelected
                            ? 'bg-[#FF5733] text-white border-[#FF5733] shadow-sm'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Select Plan & Services */}
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 mb-2">
                  <div className="flex items-center gap-2">
                    <label className="block text-xs font-bold text-slate-800">
                      Select Plan &amp; Services ({formData.selectedServices.length} of {ALL_SERVICES.length}) *
                    </label>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        selectedPlan === 'Basic'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : selectedPlan === 'Advanced'
                          ? 'bg-blue-50 text-blue-700 border border-blue-200'
                          : selectedPlan === 'Pro'
                          ? 'bg-orange-50 text-[#FF5733] border border-orange-200'
                          : 'bg-slate-100 text-slate-700 border border-slate-200'
                      }`}
                    >
                      {selectedPlan === 'Custom' ? 'Custom Selection' : `${selectedPlan} Plan`}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={handleSelectAllServices}
                      className="text-[#FF5733] font-bold hover:underline"
                    >
                      Select All (21)
                    </button>
                    <span className="text-slate-300">&bull;</span>
                    <button
                      type="button"
                      onClick={handleResetServices}
                      className="text-slate-500 hover:underline"
                    >
                      Reset
                    </button>
                  </div>
                </div>

                {/* 3 Simple Plan Toggle Buttons */}
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100/90 rounded-xl mb-2.5">
                  {PLANS_CONFIG.map((plan) => {
                    const isActive = selectedPlan === plan.id;
                    return (
                      <button
                        type="button"
                        key={plan.id}
                        onClick={() => handlePlanSelect(plan.id)}
                        className={`py-1.5 px-2 rounded-lg text-center transition-all ${
                          isActive
                            ? 'bg-white text-slate-900 shadow-xs border border-slate-200/90 font-bold'
                            : 'text-slate-600 hover:text-slate-900 font-medium'
                        }`}
                      >
                        <span className="block text-xs font-bold leading-tight">{plan.name}</span>
                        <span className={`block text-[10px] leading-tight mt-0.5 ${isActive ? 'text-[#FF5733] font-bold' : 'text-slate-400'}`}>
                          {plan.countText}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Clean Services Checklist (Clean 3-column layout matching reference screenshot) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5 max-h-52 overflow-y-auto p-2.5 bg-slate-50/80 rounded-2xl border border-slate-200/80">
                  {ALL_SERVICES.map((service) => {
                    const isChecked = formData.selectedServices.includes(service);
                    return (
                      <button
                        type="button"
                        key={service}
                        onClick={() => handleServiceToggle(service)}
                        className={`px-3 py-2 rounded-xl text-left text-xs flex items-center justify-between transition-all ${
                          isChecked
                            ? 'bg-white border border-[#FF5733] text-slate-900 shadow-2xs font-bold'
                            : 'bg-transparent border border-transparent text-slate-700 hover:bg-white/60'
                        }`}
                      >
                        <span className="truncate pr-1.5">{service}</span>
                        {isChecked ? (
                          <CheckCircle2 className="w-4 h-4 text-[#FF5733] shrink-0" />
                        ) : (
                          <div className="w-4 h-4 rounded-full border border-slate-300 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Additional Requirements / Message */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Additional Requirements / Message <span className="font-normal text-slate-400">(Optional)</span>
                </label>
                <textarea
                  rows={2}
                  placeholder="Share any custom switch requirements, bank preference, API specs, or launch timelines..."
                  value={formData.additionalRequirements}
                  onChange={(e) => setFormData({ ...formData, additionalRequirements: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-slate-200 text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-[#FF5733]/20 focus:border-[#FF5733] bg-slate-50/50 focus:bg-white resize-none"
                />
              </div>

              {/* Security Check Box */}
              <div>
                <div
                  className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 px-4 sm:px-5 py-3 rounded-2xl border transition-colors ${
                    securityError
                      ? 'bg-red-50/40 border-red-200'
                      : 'bg-slate-50/70 border-slate-200'
                  }`}
                >
                  <label
                    htmlFor="demo-security-check-input"
                    className="font-mono text-xs sm:text-sm font-bold tracking-wider text-slate-900 select-none"
                  >
                    SECURITY CHECK: {securityChallenge.a} {securityChallenge.op} {securityChallenge.b} =
                  </label>

                  <div className="flex items-center gap-2.5 shrink-0 ml-auto">
                    <input
                      id="demo-security-check-input"
                      ref={securityInputRef}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={4}
                      aria-label="Security check answer"
                      value={securityAnswer}
                      onChange={(e) => {
                        const digitsOnly = e.target.value.replace(/\D/g, '');
                        setSecurityAnswer(digitsOnly);
                        if (securityError) setSecurityError(null);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      className={`w-20 sm:w-24 h-10 px-3 rounded-xl border bg-white text-center font-mono text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 transition-all ${
                        securityError
                          ? 'border-red-400 focus:ring-red-200 focus:border-red-500'
                          : 'border-slate-200 focus:ring-[#FF5733]/20 focus:border-[#FF5733]'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={handleRefreshSecurityCheck}
                      aria-label="Refresh security check"
                      title="Generate a new security check"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 active:scale-95 transition-all cursor-pointer shrink-0"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                {securityError && (
                  <p className="mt-1.5 text-[11px] font-semibold text-red-600 px-1">
                    {securityError}
                  </p>
                )}
              </div>

              {/* Submit Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={!isEmailVerified || submitting}
                  className={`w-full py-3.5 rounded-xl bg-gradient-to-r from-[#FF5733] via-[#FF6247] to-[#EA5843] text-white font-black text-sm shadow-coral-glow transition-all flex items-center justify-center gap-2 ${
                    !isEmailVerified || submitting
                      ? 'opacity-50 cursor-not-allowed'
                      : 'hover:shadow-lg active:scale-[0.98] cursor-pointer'
                  }`}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Generating Proposal &amp; Sending Email...</span>
                    </>
                  ) : (
                    <>
                      <span>Confirm &amp; Request Live Demo</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
                {!isEmailVerified && (
                  <p className="text-center text-[11px] font-semibold text-amber-700 mt-1.5">
                    Verify your Business Email via OTP above to submit your demo request.
                  </p>
                )}
              </div>

              {/* Trust Subtext */}
              <div className="flex items-center justify-center gap-3 text-[11px] text-slate-500 pt-0.5">
                <span className="flex items-center gap-1 font-semibold text-slate-700">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Instant Sandbox Access
                </span>
                <span>&bull;</span>
                <span className="font-semibold text-slate-700">No Credit Card Needed</span>
              </div>
            </form>
          ) : (
            /* Post-Submission Success State */
            <div className="text-center py-6 sm:py-8 space-y-5 animate-in zoom-in-95 duration-200">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto text-2xl font-black shadow-soft-sm">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <div>
                <span className="font-mono text-xs font-extrabold px-3 py-1 rounded-full bg-orange-100 text-[#FF5733] border border-orange-200">
                  Proposal Ref: {generatedProposalId}
                </span>
                <h3 className="text-xl sm:text-2xl font-black text-slate-900 mt-2.5">
                  Requirements Received Successfully!
                </h3>
                <p className="text-xs sm:text-sm text-slate-700 max-w-md mx-auto mt-2 leading-relaxed">
                  {confirmationMessage || 'Thank you! Your requirements have been received and your personalized FinTech proposal has been prepared.'}
                </p>
                <div className="mt-2.5 flex justify-center">
                  {emailStatus === 'sent' ? (
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      Dispatched to your email: {formData.businessEmail}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold">
                      <FileText className="w-3.5 h-3.5 text-[#FF5733] shrink-0" />
                      Ready for instant review &amp; PDF download
                    </span>
                  )}
                </div>
              </div>

              {/* Quick Summary Card */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 max-w-md mx-auto text-left space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-bold">Partnership Model:</span>
                  <span className="font-bold text-slate-900">{formData.partnershipModel}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-bold">Retail Network:</span>
                  <span className="font-bold text-slate-900">{formData.retailNetwork}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-bold">Selected Services:</span>
                  <span className="font-bold text-slate-900">{formData.selectedServices.length} Services Selected</span>
                </div>
              </div>

              {/* Proposal Actions */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
                {generatedProposalId && (
                  <>
                    <Link
                      href={`/proposals/${generatedProposalId}`}
                      target="_blank"
                      className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#FF5733] to-[#E03E1D] text-white font-bold text-xs shadow-md flex items-center justify-center gap-2 hover:brightness-105"
                    >
                      <FileText className="w-4 h-4" />
                      <span>View Interactive Proposal</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>

                    <a
                      href={`/api/proposals/${generatedProposalId}/pdf`}
                      download
                      className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#071F48] hover:bg-[#0c2b61] text-white font-bold text-xs shadow-md flex items-center justify-center gap-2"
                    >
                      <Download className="w-4 h-4 text-[#FF5733]" />
                      <span>Download PDF Proposal</span>
                    </a>
                  </>
                )}

                <button
                  onClick={handleResetAndClose}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors"
                >
                  Close Window
                </button>
              </div>

              {/* Required Trust Callout */}
              <div className="flex items-center justify-center gap-4 text-xs font-bold text-slate-700 pt-2 border-t border-slate-100">
                <span className="flex items-center gap-1.5 text-emerald-700">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Instant Sandbox Access
                </span>
                <span className="text-slate-300">&bull;</span>
                <span className="text-slate-700">No Credit Card Needed</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
