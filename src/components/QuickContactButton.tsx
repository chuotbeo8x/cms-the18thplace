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
    <div className="quick-contact" ref={rootRef}>
      {open && !single ? (
        <div id={panelId} className="quick-contact__panel" role="dialog" aria-label={heading}>
          <p className="quick-contact__heading">{heading}</p>
          {offHours ? (
            <p className="quick-contact__off-hours">
              {t('offHours', { from: `${contact.replyFrom}:00`, to: `${contact.replyTo}:00` })}
            </p>
          ) : null}
          <ul className="quick-contact__list">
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
          className="quick-contact__trigger"
          triggerLabel={t('open')}
        />
      ) : (
        <button
          ref={triggerRef}
          type="button"
          className="quick-contact__trigger"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          onClick={toggle}
        >
          {open ? <X size={22} aria-hidden="true" /> : <MessageCircle size={22} aria-hidden="true" />}
          <span className="quick-contact__trigger-label">{open ? t('close') : t('open')}</span>
        </button>
      )}

      <p className="quick-contact__status" role="status" aria-live="polite">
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
  className = 'quick-contact__link',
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
        <span className="quick-contact__trigger-label">{triggerLabel}</span>
      ) : (
        <span className="quick-contact__link-text">
          <span>{label}</span>
          {link.number ? <span className="quick-contact__link-number">{link.number}</span> : null}
        </span>
      )}
    </a>
  );
}
