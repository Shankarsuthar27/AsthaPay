import { NextRequest, NextResponse } from 'next/server';
import { normalizeEmail, verifyOtpChallenge } from '@/lib/emailOtp';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = typeof body?.email === 'string' ? normalizeEmail(body.email) : '';
    const otp = typeof body?.otp === 'string' ? body.otp.trim() : '';
    const challengeToken = typeof body?.otpChallengeToken === 'string' ? body.otpChallengeToken : '';

    if (!email || !challengeToken) {
      return NextResponse.json(
        { error: 'Please request a new OTP for your business email first.' },
        { status: 400 }
      );
    }

    const result = verifyOtpChallenge(challengeToken, email, otp);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({
      success: true,
      verified: true,
      email,
      emailVerificationToken: result.verificationToken,
      message: `Email verified (${email}). You can now submit your demo request.`,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unable to verify OTP.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
