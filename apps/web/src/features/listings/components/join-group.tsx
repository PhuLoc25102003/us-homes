'use client';

import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AppLink } from '@/components/common/app-link';
import { useAuthPrompt, type AuthMode } from '@/components/common/auth-prompt';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { joinNames } from '@/lib/utils';
import { useLocale } from '@/lib/use-locale';
import { useGroupOffer, useJoinGroup } from '../hooks';

/**
 * Mở từ link mời. Nói rõ ai mời và chia sẻ những gì, bấm đồng ý mới vào nhóm. Khách thì đăng nhập
 * bằng hộp ngay tại đây, vì hộp đó đưa về đúng địa chỉ có lời mời.
 */
export function JoinGroup({ token }: { token: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const router = useRouter();
  const toPath = useLocalePath();
  const { setPrompt } = useAuthPrompt();
  const offer = useGroupOffer(token);
  const join = useJoinGroup(token);

  if (offer.isPending) {
    return (
      <LoadingState label={t('join.loading')}>
        <Skeleton className="h-48" />
      </LoadingState>
    );
  }
  if (offer.needsLogin) {
    const ask = (mode: AuthMode) => () => setPrompt({ mode, reason: t('together.loginReason') });
    return (
      <EmptyState
        title={t('together.loginTitle')}
        description={t('together.loginHint')}
        action={
          <div className="flex flex-wrap gap-2">
            <Button onClick={ask('login')}>{t('together.login')}</Button>
            <Button variant="secondary" onClick={ask('signup')}>
              {t('together.signup')}
            </Button>
          </div>
        }
      />
    );
  }
  if (offer.errorKey === 'errors.hint') {
    return (
      <ErrorState
        title={t('errors.title')}
        description={t('errors.hint')}
        onRetry={() => void offer.refetch()}
      />
    );
  }
  if (offer.errorKey) {
    return (
      <EmptyState
        title={t('together.errorTitle')}
        description={t(offer.errorKey)}
        action={
          <Button asChild variant="secondary">
            <AppLink href={toPath(routes.searchTogether)}>{t('together.goToGroup')}</AppLink>
          </Button>
        }
      />
    );
  }
  return (
    <EmptyState
      title={t('together.joinTitle', { names: joinNames(offer.data ?? [], locale) })}
      description={t('together.joinHint')}
      action={
        <>
          <FieldError>{join.errorKey ? t(join.errorKey) : null}</FieldError>
          <Button
            loading={join.isPending || join.isSuccess}
            onClick={() =>
              join.mutate(undefined, {
                onSuccess: () => {
                  toast.success(t('together.joined'));
                  // Bỏ mã khỏi địa chỉ, để bấm Back không quay lại lời mời đã dùng.
                  router.replace(toPath(routes.searchTogether));
                },
              })
            }
          >
            {t('together.join')}
          </Button>
        </>
      }
    />
  );
}
