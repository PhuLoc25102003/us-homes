'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AccountError } from '@/components/common/account-error';
import { SettingsSection } from '@/components/common/settings-section';
import { LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useDisableMfa, useMfa, useRenewBackupCodes, useSetUpMfa } from '../hooks';
import { BackupCodes } from './backup-codes';
import { MfaPasswordForm } from './mfa-password-form';
import { MfaSetup } from './mfa-setup';

type Step = 'idle' | 'enable' | 'scan' | 'disable' | 'renew' | 'codes';

/** Bật, tắt xác thực hai lớp và đổi mã dự phòng. */
export function MfaSection() {
  const { t } = useTranslation();
  const mfa = useMfa();
  const setUp = useSetUpMfa();
  const disable = useDisableMfa();
  const renew = useRenewBackupCodes();
  const [step, setStep] = useState<Step>('idle');
  const [codes, setCodes] = useState<string[]>([]);

  const close = () => {
    setStep('idle');
    setCodes([]);
    setUp.reset();
    disable.reset();
    renew.reset();
  };
  const errorOf = (action: { isError: boolean; isPasswordWrong: boolean; isLoginOld: boolean }) => {
    if (action.isPasswordWrong) return t('mfa.passwordWrong');
    if (action.isLoginOld) return t('mfa.loginAgain');
    return action.isError ? t('mfa.failed') : null;
  };

  const content = () => {
    if (mfa.isPending) {
      return (
        <LoadingState label={t('states.loading')}>
          <Skeleton className="h-11 w-48" />
        </LoadingState>
      );
    }
    if (!mfa.data) return <AccountError error={mfa.error} onRetry={() => void mfa.refetch()} />;
    const { isEnabled, isRequired, hasPassword } = mfa.data;

    if (step === 'codes') return <BackupCodes codes={codes} onDone={close} />;
    if (step === 'scan' && setUp.data) {
      return <MfaSetup setup={setUp.data} onConfirmed={() => setStep('codes')} onCancel={close} />;
    }
    if (step === 'enable') {
      return (
        <MfaPasswordForm
          hasPassword={hasPassword}
          submitLabel={t('mfa.continue')}
          isPending={setUp.isPending}
          error={errorOf(setUp)}
          onCancel={close}
          onSubmit={(input) =>
            setUp.mutate(input, {
              onSuccess: ({ backupCodes }) => {
                setCodes(backupCodes);
                setStep('scan');
              },
            })
          }
        />
      );
    }
    if (step === 'renew') {
      return (
        <MfaPasswordForm
          hasPassword={hasPassword}
          submitLabel={t('mfa.renew')}
          isPending={renew.isPending}
          error={errorOf(renew)}
          onCancel={close}
          onSubmit={(input) =>
            renew.mutate(input, {
              onSuccess: (backupCodes) => {
                setCodes(backupCodes);
                setStep('codes');
              },
            })
          }
        />
      );
    }
    if (step === 'disable') {
      return (
        <>
          {isRequired ? <p>{t('mfa.disableStaff')}</p> : null}
          <MfaPasswordForm
            hasPassword={hasPassword}
            submitLabel={t('mfa.turnOff')}
            isPending={disable.isPending}
            error={errorOf(disable)}
            onCancel={close}
            onSubmit={(input) =>
              disable.mutate(input, {
                onSuccess: () => {
                  close();
                  toast.success(t('mfa.turnedOff'));
                },
              })
            }
          />
        </>
      );
    }
    if (isEnabled) return <p className="font-medium">{t('mfa.on')}</p>;
    return isRequired ? <p className="font-medium">{t('mfa.required')}</p> : null;
  };
  const action = () => {
    if (!mfa.data || step !== 'idle') return null;
    return mfa.data.isEnabled ? (
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => setStep('renew')}>
          {t('mfa.renew')}
        </Button>
        <Button variant="secondary" onClick={() => setStep('disable')}>
          {t('mfa.turnOff')}
        </Button>
      </div>
    ) : (
      <Button
        variant={mfa.data.isRequired ? 'primary' : 'secondary'}
        onClick={() => setStep('enable')}
      >
        {t('mfa.turnOn')}
      </Button>
    );
  };

  return (
    <SettingsSection
      id="two-step-login"
      title={t('mfa.title')}
      hint={t('mfa.intro')}
      action={action()}
    >
      {content()}
    </SettingsSection>
  );
}
