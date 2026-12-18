import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import pixQrCode from '../assets/img/pix_qr_code.svg';
import { trackPixCopied, trackSupportOpened } from '../services/analytics';
import {
  ArrowUpRightIcon,
  CheckIcon,
  CloseIcon,
  CoffeeHeartIcon,
} from './icons/DelayoIcons';

interface DonationButtonProps {
  isCompact?: boolean;
}

function DonationButton({
  isCompact = false,
}: DonationButtonProps): React.ReactElement {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);

  const toggleDonationOptions = () => {
    const nextState = !isOpen;
    setIsOpen(nextState);
    if (nextState) {
      void trackSupportOpened();
    }
  };

  const paypalLink =
    'https://www.paypal.com/donate/?business=5PYUYZJLASX66&no_recurring=0&item_name=Sua+doa%C3%A7%C3%A3o+ajuda+a+manter+meu+caf%C3%A9+quente+e+este+projeto+vivo.&currency_code=BRL';
  const kofiLink = 'https://ko-fi.com/allud1t';
  const pixKey =
    '00020101021126360014br.gov.bcb.pix0114492686650001705204000053039865802BR5917DEVNTECH S T LTDA6010COSMOPOLIS62070503***63049C5A';

  const [showCopyNotification, setShowCopyNotification] = useState(false);
  const [showQRCode, setShowQRCode] = useState(false);

  const copyPixKey = () => {
    void navigator.clipboard.writeText(pixKey);
    void trackPixCopied();
    setShowCopyNotification(true);
    window.setTimeout(() => {
      setShowCopyNotification(false);
    }, 3500);
    setShowQRCode(true);
  };

  const toggleQRCode = () => {
    setShowQRCode((prev) => !prev);
  };

  const modalRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    const handleClickOutside = (event: MouseEvent) => {
      if (
        modalRef.current &&
        !modalRef.current.contains(event.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div className='relative inline-flex'>
      <button
        ref={buttonRef}
        type='button'
        onClick={toggleDonationOptions}
        className={`dl-focus inline-flex items-center gap-1.5 rounded-full border border-[var(--dl-border)] bg-[var(--dl-surface)] font-medium text-[var(--dl-ink-secondary)] transition-colors hover:border-[var(--dl-ember)] hover:text-[var(--dl-ember-text)] ${
          isCompact ? 'h-9 px-3.5 text-[13px]' : 'h-10 px-4 text-sm'
        }`}
        title={t('donation.supportProject')}
      >
        <CoffeeHeartIcon size={isCompact ? 14 : 15} className='text-[var(--dl-ember-text)]' />
        <span>
          {isCompact ? t('donation.support') : t('donation.supportProject')}
        </span>
      </button>

      {showCopyNotification && (
        <div className='pointer-events-none fixed left-0 right-0 top-4 z-[60] flex justify-center px-4'>
          <div
            role='status'
            aria-live='polite'
            className='dl-toast-drop pointer-events-auto inline-flex items-center gap-2 rounded-full border border-[var(--dl-border-strong)] bg-[var(--dl-ink)] px-3.5 py-1.5 text-[13px] font-medium text-[var(--dl-bg)] shadow-lg'
          >
            <CheckIcon size={13} className='text-[var(--dl-ember)]' />
            <span>{t('donation.copiedSuccess')}</span>
          </div>
        </div>
      )}

      {isOpen && (
        <div
          className='fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]'
          role='dialog'
          aria-modal='true'
          aria-label={t('donation.title')}
        >
          <div
            ref={modalRef}
            style={{ boxShadow: 'var(--dl-shadow-popover)' }}
            className='dl-view-enter w-full max-w-[320px] rounded-2xl border border-[var(--dl-border-strong)] bg-[var(--dl-surface)] p-5'
          >
            <div className='flex items-start justify-between gap-3'>
              <h2 className='font-display text-base font-bold text-[var(--dl-ink)]'>
                {t('donation.title')}
              </h2>
              <button
                type='button'
                onClick={toggleDonationOptions}
                className='dl-icon-btn dl-focus h-7 w-7 shrink-0'
                aria-label={t('common.close')}
              >
                <CloseIcon size={13} />
              </button>
            </div>

            <p className='mt-1.5 text-[13px] leading-relaxed text-[var(--dl-ink-secondary)]'>
              {t('donation.description')}
            </p>

            <div className='mt-4 flex flex-col gap-2'>
              <a
                href={paypalLink}
                target='_blank'
                rel='noopener noreferrer'
                className='dl-focus group flex h-10 items-center justify-between rounded-xl border border-[var(--dl-border-strong)] bg-[#0070ba] px-3.5 text-[13px] font-semibold text-white transition-opacity hover:opacity-95'
              >
                <span>PayPal</span>
                <ArrowUpRightIcon size={13} />
              </a>

              <a
                href={kofiLink}
                target='_blank'
                rel='noopener noreferrer'
                className='dl-focus group flex h-10 items-center justify-between rounded-xl border border-[var(--dl-border-strong)] bg-[#13C3FF] px-3.5 text-[13px] font-semibold text-[#0B1620] transition-opacity hover:opacity-95'
              >
                <span>Ko-fi</span>
                <ArrowUpRightIcon size={13} />
              </a>

              <div className='rounded-xl border border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] p-2'>
                <button
                  type='button'
                  onClick={copyPixKey}
                  className='dl-focus flex h-8 w-full items-center justify-between rounded-lg px-2 text-[13px] font-semibold text-[var(--dl-ink)] transition-colors hover:bg-[var(--dl-well)]'
                >
                  <span>PIX</span>
                  <span className='rounded-md bg-[var(--dl-ember-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--dl-ember-text)]'>
                    {t('donation.copyKey')}
                  </span>
                </button>

                {showQRCode && (
                  <div className='mt-2 flex flex-col items-center rounded-lg border border-[var(--dl-border)] bg-white p-3'>
                    <img
                      src={pixQrCode}
                      alt='QR Code PIX'
                      className='h-auto w-full max-w-[144px]'
                    />
                    <button
                      type='button'
                      onClick={toggleQRCode}
                      className='dl-focus mt-2 rounded-full border border-neutral-200 px-3 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-100'
                    >
                      {t('donation.hideQRCode')}
                    </button>
                  </div>
                )}
              </div>
            </div>

            <button
              type='button'
              onClick={toggleDonationOptions}
              className='dl-focus mt-3 h-10 w-full rounded-xl border border-[var(--dl-border)] bg-transparent text-[13px] font-medium text-[var(--dl-ink-secondary)] transition-colors hover:bg-[var(--dl-well)] hover:text-[var(--dl-ink)]'
            >
              {t('common.close')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default DonationButton;
