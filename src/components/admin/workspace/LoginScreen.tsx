'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Lock } from 'lucide-react';
import { Button, Field, Panel, TextInput, useAdminErrorMessage } from '@/components/admin/ui';
import { adminSend } from '@/lib/admin-api';
import { DEV_ADMIN_PASSWORD, DEV_ADMIN_PASSWORD_ENV } from '@/lib/admin-dev-defaults';

interface LoginScreenProps {
  isNonProd: boolean;
  firebaseAuthEnabled: boolean;
}

export function LoginScreen({ isNonProd, firebaseAuthEnabled }: LoginScreenProps) {
  const t = useTranslations('admin.login');
  const router = useRouter();
  const errorMessage = useAdminErrorMessage();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await adminSend('/api/admin/login', 'POST', {
        email: firebaseAuthEnabled ? email : undefined,
        password,
      });
      setPassword('');
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setSubmitting(false);
    }
  }

  return (
    <div className="aui-root admin-login">
      <Panel className="admin-login__panel">
        <h1 className="admin-login__title">
          <Lock size={20} aria-hidden="true" />
          {t('title')}
        </h1>
        <p className="admin-login__intro">{t('intro')}</p>
        {isNonProd && !firebaseAuthEnabled ? (
          <p className="admin-login__hint">
            {t.rich('devPasswordHint', {
              password: DEV_ADMIN_PASSWORD,
              envName: DEV_ADMIN_PASSWORD_ENV,
              code: (chunks) => <code>{chunks}</code>,
            })}
          </p>
        ) : null}
        <form className="admin-login__form" onSubmit={handleSubmit} noValidate={false}>
          {firebaseAuthEnabled ? (
            <Field label={t('emailLabel')}>
              {(ids) => (
                <TextInput
                  id={ids.id}
                  describedBy={ids.describedBy}
                  type="email"
                  autoComplete="username"
                  placeholder={t('emailPlaceholder')}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              )}
            </Field>
          ) : null}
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
          <Link href="/" className="admin-login__back">
            {t('backToSite')}
          </Link>
        </form>
      </Panel>
    </div>
  );
}
