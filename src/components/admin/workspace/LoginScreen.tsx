'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Lock } from 'lucide-react';
import { Button, Callout, Field, Panel, TextInput, useAdminErrorMessage } from '@/components/admin/ui';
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
    <div className="aui-root admin-login">
      <Panel className="admin-login__panel">
        <h1 className="admin-login__title">
          <Lock size={20} aria-hidden="true" />
          {view === 'login' ? t('title') : t('resetTitle')}
        </h1>

        {view === 'resetSent' ? (
          <>
            <Callout tone="info" title={t('resetSent')} />
            <Button variant="secondary" onClick={() => openView('login')}>
              {t('backToLogin')}
            </Button>
          </>
        ) : view === 'reset' ? (
          <form className="admin-login__form" onSubmit={handleReset}>
            <p className="admin-login__intro">{t('resetIntro')}</p>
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
            <p className="admin-login__intro">{usesEmail ? t('intro') : t('introShared')}</p>
            {isNonProd && !usesEmail ? (
              <p className="admin-login__hint">
                {t.rich('devPasswordHint', {
                  password: DEV_ADMIN_PASSWORD,
                  envName: DEV_ADMIN_PASSWORD_ENV,
                  code: (chunks) => <code>{chunks}</code>,
                })}
              </p>
            ) : null}
            <form className="admin-login__form" onSubmit={handleLogin}>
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
              <Link href="/" className="admin-login__back">
                {t('backToSite')}
              </Link>
            </form>
          </>
        )}
      </Panel>
    </div>
  );
}
