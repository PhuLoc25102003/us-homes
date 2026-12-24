import { Phone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatUsPhone } from '@/lib/utils';

export function CallButton({ phone }: { phone: string }) {
  return (
    <Button asChild variant="secondary">
      <a href={`tel:${phone}`}>
        <Phone aria-hidden className="size-5" />
        <span dir="ltr">{formatUsPhone(phone)}</span>
      </a>
    </Button>
  );
}
