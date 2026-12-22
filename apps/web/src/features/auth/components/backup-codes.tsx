'use client';

import { Copy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';

/** Chỉ hiện một lần. Người dùng xác nhận đã cất rồi mới đóng. */
export function BackupCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const { t } = useTranslation();
  const onCopy = () =>
    navigator.clipboard.writeText(codes.join('\n')).then(
      () => toast.success(t('mfa.copied')),
      () => toast.error(t('mfa.copyFailed')),
    );
  return (
    <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-6">
      <h3 className="font-semibold">{t('mfa.backupTitle')}</h3>
      <p>{t('mfa.backupHint')}</p>
      <ul className="grid grid-cols-2 gap-2 font-mono">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-3">
        <Button onClick={onDone}>{t('mfa.backupDone')}</Button>
        <Button variant="secondary" onClick={() => void onCopy()}>
          <Copy aria-hidden className="size-5" />
          {t('mfa.copy')}
        </Button>
      </div>
    </div>
  );
}
