'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { MessageCircle, MessageCircleMore, MessagesSquare, Phone, X, type LucideIcon } from 'lucide-react';
import type { ContactChannel } from '@/lib/analytics';
import { formatIsoDayMonth } from '@/lib/format';
import {
  contactHref,
  isWithinReplyHours,
  replyHourNow,
  type QuickContactLink,
  type ResolvedQuickContact,
} from '@/lib/quick-contact';
import { useQuickContactTopic } from '@/lib/quick-contact-topic';
import { cx } from '@/lib/cx';
import { focusRingClass, surfaceClass } from './site-ui';

const PANEL_WIDTH = 'w-[min(20rem,calc(100vw-2.5rem))]';

/** Nút tròn: trên điện thoại chỉ có biểu tượng, chữ để cho trình đọc màn hình. */
const TRIGGER_CLASS = cx(
  'inline-flex min-h-13 cursor-pointer items-center justify-center gap-2 rounded-full bg-brand-800 font-semibold text-brand-50 shadow-lg transition-transform hover:-translate-y-px motion-reduce:transition-none max-sm:w-13 sm:pr-5 sm:pl-4 dark:bg-brand-300 dark:text-brand-950',
  focusRingClass,
);
const TRIGGER_LABEL_CLASS = 'max-sm:sr-only';

const LINK_CLASS = cx(
  'flex min-h-11 items-center gap-3 rounded-lg border border-base-200 px-3 py-2 text-base-900 transition-colors hover:border-brand-700 hover:bg-base-100 dark:border-base-700 dark:text-base-50 dark:hover:border-brand-300 dark:hover:bg-base-800 [&_svg]:shrink-0 [&_svg]:text-brand-800 dark:[&_svg]:text-brand-300',
  focusRingClass,
);

const CHANNEL_ICONS: Record<ContactChannel, LucideIcon> = {
  zalo: MessageCircle,
  phone: Phone,
  messenger: MessagesSquare,
  whatsapp: MessageCircleMore,
};

/**
 * Nút tròn ở góc dưới bên phải web công khai. Bấm mở bảng chọn kênh; chỉ có một kênh thì mở thẳng kênh đó.
 * Lượt bấm được AnalyticsBeacon đếm theo đường dẫn, ở đây không cần gửi gì thêm.
 */
export function QuickContactButton({
  contact,
  brandName,
}: {
  contact: ResolvedQuickContact;
  brandName: string;
}) {
  const t = useTranslations('storefront.quickContact');
  const pathname = usePathname() ?? '/';
  const searchParams = useSearchParams();
  const topic = useQuickContactTopic();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const [offHours, setOffHours] = useState(false);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const open = openPath === pathname;
  const copied = copiedPath === pathname;
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpenPath(null);
        triggerRef.current?.focus();
      }
    }
    function handlePointer(event: PointerEvent) {
      if (rootRef.current && event.target instanceof Node && !rootRef.current.contains(event.target)) {
        setOpenPath(null);
      }
    }
    document.addEventListener('keydown', handleKey);
    document.addEventListener('pointerdown', handlePointer);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('pointerdown', handlePointer);
    };
  }, [open]);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopiedPath(null), 4000);
    return () => clearTimeout(timer);
  }, [copied]);

  // Trang quản trị và chế độ xem trước không hiện nút nhắn nhanh.
  if (pathname.startsWith('/admin') || searchParams?.has('preview')) return null;

  const message = topic
    ? topic.checkIn && topic.checkOut
      ? t('message.roomDates', {
          room: topic.room,
          checkIn: formatIsoDayMonth(topic.checkIn),
          checkOut: formatIsoDayMonth(topic.checkOut),
        })
      : t('message.room', { room: topic.room })
    : t('message.general', { brand: brandName });

  function handleLinkClick(link: QuickContactLink) {
    // Zalo không nhận câu hỏi qua đường dẫn: chép sẵn để khách dán vào.
    if (link.channel !== 'zalo' || !navigator.clipboard) return;
    navigator.clipboard.writeText(message).then(
      () => setCopiedPath(pathname),
      () => setCopiedPath(null),
    );
  }

  function toggle() {
    if (!open) {
      setOffHours(!isWithinReplyHours(contact.replyFrom, contact.replyTo, replyHourNow()));
      setCopiedPath(null);
      setOpenPath(pathname);
    } else {
      setOpenPath(null);
    }
  }

  const single = contact.links.length === 1 ? contact.links[0] : null;
  const heading = contact.greeting || t('heading');

  return (
    <div
      className="fixed right-[calc(1rem+env(safe-area-inset-right))] bottom-[calc(5rem+env(safe-area-inset-bottom))] z-[90] flex flex-col items-end gap-3 sm:right-[calc(1.25rem+env(safe-area-inset-right))] sm:bottom-[calc(1.25rem+env(safe-area-inset-bottom))]"
      ref={rootRef}
    >
      {open && !single ? (
        <div id={panelId} className={cx(surfaceClass, PANEL_WIDTH, 'rounded-2xl p-4 shadow-lg')} role="dialog" aria-label={heading}>
          <p className="mb-3 font-semibold">{heading}</p>
          {offHours ? (
            <p className="mb-3 rounded-lg bg-base-100 px-3 py-2.5 text-sm leading-snug text-base-600 dark:bg-base-800 dark:text-base-400">
              {t('offHours', { from: `${contact.replyFrom}:00`, to: `${contact.replyTo}:00` })}
            </p>
          ) : null}
          <ul className="flex flex-col gap-2">
            {contact.links.map((link) => (
              <li key={link.channel}>
                <ChannelLink link={link} message={message} label={t(`channels.${link.channel}`)} onClick={handleLinkClick} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {single ? (
        <ChannelLink
          link={single}
          message={message}
          label={t(`channels.${single.channel}`)}
          onClick={handleLinkClick}
          className={TRIGGER_CLASS}
          triggerLabel={t('open')}
        />
      ) : (
        <button
          ref={triggerRef}
          type="button"
          className={TRIGGER_CLASS}
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          onClick={toggle}
        >
          {open ? <X size={22} aria-hidden="true" /> : <MessageCircle size={22} aria-hidden="true" />}
          <span className={TRIGGER_LABEL_CLASS}>{open ? t('close') : t('open')}</span>
        </button>
      )}

      <p
        className={cx(PANEL_WIDTH, 'text-sm empty:hidden', 'rounded-lg bg-base-900 px-3 py-2 text-base-50 dark:bg-base-50 dark:text-base-950')}
        role="status"
        aria-live="polite"
      >
        {copied ? t('copied') : ''}
      </p>
    </div>
  );
}

function ChannelLink({
  link,
  message,
  label,
  onClick,
  className = LINK_CLASS,
  triggerLabel,
}: {
  link: QuickContactLink;
  message: string;
  label: string;
  onClick: (link: QuickContactLink) => void;
  className?: string;
  /** Khi chính nút tròn là đường dẫn (chỉ có một kênh). */
  triggerLabel?: string;
}) {
  const Icon = CHANNEL_ICONS[link.channel];
  const external = !link.href.startsWith('tel:');
  return (
    <a
      className={className}
      data-channel={link.channel}
      href={contactHref(link, message)}
      target={external ? '_blank' : undefined}
      rel={external ? 'noopener noreferrer' : undefined}
      aria-label={triggerLabel ? label : undefined}
      onClick={() => onClick(link)}
    >
      <Icon size={triggerLabel ? 22 : 20} aria-hidden="true" />
      {triggerLabel ? (
        <span className={TRIGGER_LABEL_CLASS}>{triggerLabel}</span>
      ) : (
        <span className="flex flex-col font-medium">
          <span>{label}</span>
          {link.number ? <span className="text-sm font-normal text-base-600 dark:text-base-400">{link.number}</span> : null}
        </span>
      )}
    </a>
  );
}
