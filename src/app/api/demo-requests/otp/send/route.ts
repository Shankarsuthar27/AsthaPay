import { NextRequest, NextResponse } from 'next/server';
import { sendEmail } from '@/lib/emailService';
import {
  checkOtpSendRateLimit,
  createOtpChallenge,
  normalizeEmail,
  recordOtpSent,
} from '@/lib/emailOtp';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawEmail = typeof body?.email === 'string' ? body.email : '';
    const cleanEmail = normalizeEmail(rawEmail);

    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      return NextResponse.json(
        { error: 'Please enter a valid business email address.' },
        { status: 400 }
      );
    }

    const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown-ip';
    const rateCheck = checkOtpSendRateLimit(cleanEmail, clientIp);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: rateCheck.error, retryAfterSeconds: rateCheck.retryAfterSeconds },
        { status: 429 }
      );
    }

    const { otp, challengeToken, expiresInSeconds, cooldownSeconds } = createOtpChallenge(cleanEmail);

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px;">
        <div style="background: linear-gradient(135deg, #071F48 0%, #0c2b61 100%); color: #ffffff; padding: 18px 20px; border-radius: 12px; margin-bottom: 20px;">
          <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #FF5733;">AsthaPay Verification</div>
          <div style="font-size: 18px; font-weight: 800; margin-top: 4px;">Confirm Your Business Email</div>
        </div>
        <p style="margin: 0 0 14px; font-size: 14px; color: #334155; line-height: 1.6;">
          Use the 6-digit verification code below to verify your email address and complete your live product demo request:
        </p>
        <div style="margin: 18px 0; padding: 16px; background: #f8fafc; border: 1px dashed #cbd5e1; border-radius: 12px; text-align: center;">
          <span style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 28px; font-weight: 800; letter-spacing: 8px; color: #071F48;">${otp}</span>
        </div>
        <p style="margin: 0; font-size: 12px; color: #64748b; line-height: 1.5;">
          This code expires in <strong>10 minutes</strong>. If you did not request a demo on AsthaPay, you can safely ignore this email.
        </p>
      </div>
    `;

    const text = `AsthaPay Email Verification\n\nYour 6-digit OTP code is: ${otp}\n\nThis code expires in 10 minutes. Enter it on the demo request form to verify your email and submit your request.`;

    const emailResult = await sendEmail({
      to: cleanEmail,
      subject: `${otp} is your AsthaPay Demo Verification Code`,
      html,
      text,
    });

    if (!emailResult.success) {
      return NextResponse.json(
        { error: emailResult.error || 'Failed to send verification email. Please try again.' },
        { status: 502 }
      );
    }

    if (emailResult.simulated) {
      console.log(`[OTP SANDBOX] Verification OTP for ${cleanEmail}: ${otp}`);
    }

    recordOtpSent(cleanEmail, clientIp);

    return NextResponse.json({
      success: true,
      otpChallengeToken: challengeToken,
      expiresInSeconds,
      cooldownSeconds,
      simulated: Boolean(emailResult.simulated),
      message: emailResult.simulated
        ? `OTP generated in sandbox mode for ${cleanEmail}. Check server console logs.`
        : `A 6-digit verification OTP has been sent to ${cleanEmail}.`,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unable to send OTP.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
