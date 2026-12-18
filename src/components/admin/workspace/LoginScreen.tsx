'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Button, Callout, Field, TextInput, useAdminErrorMessage } from '@/components/admin/ui';
import { AuthCard, AuthIntro } from './AuthCard';
import { adminSend } from '@/lib/admin-api';
import { DEV_ADMIN_PASSWORD, DEV_ADMIN_PASSWORD_ENV } from '@/lib/admin-dev-defaults';

interface LoginScreenProps {
  isNonProd: boolean;
  /** 'shared': web chưa có tài khoản riêng, đăng nhập bằng mật khẩu chung. 'accounts': email và mật khẩu riêng. */
  mode: 'shared' | 'accounts';
  /** Đã có tài khoản riêng nhưng máy chủ vẫn cho dùng mật khẩu chung (để cứu khi mất hết tài khoản). */
  allowShared: boolean;
}

export function LoginScreen({ isNonProd, mode, allowShared }: LoginScreenProps) {
  const t = useTranslations('admin.login');
  const router = useRouter();
  const errorMessage = useAdminErrorMessage();
  const [view, setView] = useState<'login' | 'reset' | 'resetSent'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const usesEmail = mode === 'accounts';

  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await adminSend('/api/admin/login', 'POST', {
        email: usesEmail && email.trim() ? email : undefined,
        password,
      });
      setPassword('');
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setSubmitting(false);
    }
  }

  async function handleReset(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await adminSend('/api/admin/password-reset', 'POST', { email });
      setView('resetSent');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  function openView(next: 'login' | 'reset') {
    setError(null);
    setView(next);
  }

  const emailField = (required: boolean) => (
    <Field label={t('emailLabel')} hint={allowShared && view === 'login' ? t('sharedHint') : undefined}>
      {(ids) => (
        <TextInput
          id={ids.id}
          describedBy={ids.describedBy}
          type="email"
          autoComplete="username"
          placeholder={t('emailPlaceholder')}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required={required}
        />
      )}
    </Field>
  );

  return (
    <AuthCard title={view === 'login' ? t('title') : t('resetTitle')}>

        {view === 'resetSent' ? (
          <>
            <Callout tone="info" title={t('resetSent')} />
            <Button variant="secondary" onClick={() => openView('login')}>
              {t('backToLogin')}
            </Button>
          </>
        ) : view === 'reset' ? (
          <form className="flex flex-col gap-4" onSubmit={handleReset}>
            <AuthIntro>{t('resetIntro')}</AuthIntro>
            {emailField(true)}
            {error ? <Callout tone="warning" title={error} /> : null}
            <Button type="submit" variant="primary" size="lg" loading={submitting}>
              {t('resetSubmit')}
            </Button>
            <Button variant="ghost" onClick={() => openView('login')}>
              {t('backToLogin')}
            </Button>
          </form>
        ) : (
          <>
            <AuthIntro>{usesEmail ? t('intro') : t('introShared')}</AuthIntro>
            {isNonProd && !usesEmail ? (
              <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                {t.rich('devPasswordHint', {
                  password: DEV_ADMIN_PASSWORD,
                  envName: DEV_ADMIN_PASSWORD_ENV,
                  code: (chunks) => <code className="rounded bg-amber-100 px-1 font-mono">{chunks}</code>,
                })}
              </p>
            ) : null}
            <form className="flex flex-col gap-4" onSubmit={handleLogin}>
              {usesEmail ? emailField(!allowShared) : null}
              <Field label={t('passwordLabel')} error={error ?? undefined}>
                {(ids) => (
                  <TextInput
                    id={ids.id}
                    describedBy={ids.describedBy}
                    invalid={ids.invalid}
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                  />
                )}
              </Field>
              <Button type="submit" variant="primary" size="lg" loading={submitting}>
                {t('submit')}
              </Button>
              {usesEmail ? (
                <Button variant="ghost" onClick={() => openView('reset')}>
                  {t('forgotPassword')}
                </Button>
              ) : null}
              <Link href="/" className="self-center text-sm text-stone-600 underline-offset-2 hover:text-stone-900 hover:underline">
                {t('backToSite')}
              </Link>
            </form>
          </>
        )}
    </AuthCard>
  );
}
