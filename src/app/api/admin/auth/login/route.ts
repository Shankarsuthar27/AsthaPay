import { NextRequest, NextResponse } from 'next/server';
import {
  attachAdminSessionCookie,
  createAdminSessionToken,
  getConfiguredAdminEmail,
  isServerAllowedAdminEmail,
  verifyConfiguredAdminCredentials,
} from '@/lib/adminSession';
import type { AdminUser } from '@/types/admin';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Please enter both email address and password.' },
        { status: 400 }
      );
    }

    const configuredEmail = getConfiguredAdminEmail();

    if (configuredEmail && email === configuredEmail) {
      if (!verifyConfiguredAdminCredentials(email, password)) {
        return NextResponse.json(
          { error: 'Invalid email or password.' },
          { status: 401 }
        );
      }

      const adminUser: AdminUser = {
        uid: 'admin-asthasoft',
        email: configuredEmail,
        displayName: 'AsthaSoft Admin',
        isAdmin: true,
      };

      const token = createAdminSessionToken(adminUser);
      if (!token) {
        return NextResponse.json(
          { error: 'Admin session secret is not configured on the server.' },
          { status: 500 }
        );
      }

      const res = NextResponse.json({
        success: true,
        user: adminUser,
      });
      attachAdminSessionCookie(res, token);
      return res;
    }

    if (isServerAllowedAdminEmail(email)) {
      return NextResponse.json(
        { error: 'Use Firebase authentication for this account.', tryFirebase: true },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { error: 'Invalid email or password.' },
      { status: 401 }
    );
  } catch {
    return NextResponse.json(
      { error: 'Unable to process login request.' },
      { status: 400 }
    );
  }
}
