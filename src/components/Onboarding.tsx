import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { setOnboardingCompleted } from '../utils/extensionStorage';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CloseIcon,
  OnboardingIllustration,
} from './icons/DelayoIcons';

interface OnboardingProps {
  onComplete: () => void;
}

function Onboarding({ onComplete }: OnboardingProps): React.ReactElement {
  const { t } = useTranslation();
  const [currentStep, setCurrentStep] = useState(0);
  const totalSteps = 5;

  const nextStep = (): void => {
    if (currentStep < totalSteps - 1) {
      setCurrentStep(currentStep + 1);
      return;
    }

    void completeOnboarding();
  };

  const prevStep = (): void => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const completeOnboarding = async (): Promise<void> => {
    await setOnboardingCompleted(true);
    onComplete();
  };

  const renderStepBody = (): React.ReactElement | null => {
    switch (currentStep) {
      case 0:
        return (
          <>
            <h2 className='font-display text-xl font-bold tracking-tight text-[var(--dl-ink)]'>
              {t('onboarding.welcome.title')}
            </h2>
            <p className='mt-2 text-sm leading-relaxed text-[var(--dl-ink-secondary)]'>
              {t('onboarding.welcome.description')}
            </p>
          </>
        );
      case 1:
        return (
          <>
            <h2 className='font-display text-xl font-bold tracking-tight text-[var(--dl-ink)]'>
              {t('onboarding.delayOptions.title')}
            </h2>
            <p className='mt-2 text-sm leading-relaxed text-[var(--dl-ink-secondary)]'>
              {t('onboarding.delayOptions.description')}
            </p>
            <div className='mt-4 w-full rounded-xl border border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] p-3 text-left'>
              <ul className='space-y-1.5 text-[13px] font-medium text-[var(--dl-ink-secondary)]'>
                <li className='flex items-center justify-between'>
                  <span>{t('popup.delayOptions.laterToday', { hours: 3 })}</span>
                  <span className='dl-tabular-mono text-xs text-[var(--dl-ember-text)]'>
                    +3h
                  </span>
                </li>
                <li className='flex items-center justify-between'>
                  <span>{t('popup.delayOptions.tomorrow', { time: '09:00' })}</span>
                  <span className='dl-tabular-mono text-xs text-[var(--dl-ink-muted)]'>
                    09:00
                  </span>
                </li>
                <li className='flex items-center justify-between'>
                  <span>
                    {t('popup.delayOptions.weekend', {
                      day: t('popup.weekdays.saturday'),
                      time: '09:00',
                    })}
                  </span>
                </li>
              </ul>
            </div>
          </>
        );
      case 2:
        return (
          <>
            <h2 className='font-display text-xl font-bold tracking-tight text-[var(--dl-ink)]'>
              {t('onboarding.customDelay.title')}
            </h2>
            <p className='mt-2 text-sm leading-relaxed text-[var(--dl-ink-secondary)]'>
              {t('onboarding.customDelay.description')}
            </p>
            <div className='mt-4 inline-flex rounded-full border border-[var(--dl-ember)] bg-[var(--dl-ember-soft)] px-3.5 py-1 text-[13px] font-semibold text-[var(--dl-ember-text)]'>
              {t('popup.delayOptions.custom')}
            </div>
          </>
        );
      case 3:
        return (
          <>
            <h2 className='font-display text-xl font-bold tracking-tight text-[var(--dl-ink)]'>
              {t('onboarding.recurring.title')}
            </h2>
            <p className='mt-2 text-sm leading-relaxed text-[var(--dl-ink-secondary)]'>
              {t('onboarding.recurring.description')}
            </p>
            <div className='mt-4 inline-flex rounded-full border border-[var(--dl-ember)] bg-[var(--dl-ember-soft)] px-3.5 py-1 text-[13px] font-semibold text-[var(--dl-ember-text)]'>
              {t('popup.delayOptions.recurring')}
            </div>
          </>
        );
      case 4:
        return (
          <>
            <h2 className='font-display text-xl font-bold tracking-tight text-[var(--dl-ink)]'>
              {t('onboarding.settings.title')}
            </h2>
            <p className='mt-2 text-sm leading-relaxed text-[var(--dl-ink-secondary)]'>
              {t('onboarding.settings.description')}
            </p>
            <div className='mt-4 w-full rounded-xl border border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] p-3 text-[13px] leading-relaxed text-[var(--dl-ink-secondary)]'>
              <div>{t('onboarding.settings.gearClick').replace(/\s*⚙️/g, '')}</div>
              <div className='my-1 text-xs uppercase tracking-wider text-[var(--dl-ink-muted)]'>
                {t('onboarding.settings.or')}
              </div>
              <div>{t('onboarding.settings.rightClick')}</div>
            </div>
          </>
        );
      default:
        return null;
    }
  };

  return (
    <div
      className='fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]'
      role='dialog'
      aria-modal='true'
      aria-label={t('onboarding.welcome.title')}
    >
      <div
        style={{ boxShadow: 'var(--dl-shadow-popover)' }}
        className='dl-view-enter relative w-full max-w-[400px] rounded-2xl border border-[var(--dl-border-strong)] bg-[var(--dl-bg)] p-5'
      >
        <div className='flex items-center justify-between'>
          <span className='dl-tabular-mono rounded-full border border-[var(--dl-border)] bg-[var(--dl-surface)] px-2.5 py-0.5 text-xs font-medium text-[var(--dl-ink-muted)]'>
            {currentStep + 1} / {totalSteps}
          </span>
          <button
            type='button'
            onClick={() => {
              void completeOnboarding();
            }}
            className='dl-icon-btn dl-focus h-8 w-8'
            aria-label={t('onboarding.close')}
          >
            <CloseIcon size={14} />
          </button>
        </div>

        <div className='mt-4 flex min-h-[248px] flex-col items-center justify-center text-center'>
          <div className='mb-4'>
            <OnboardingIllustration step={currentStep} />
          </div>
          {renderStepBody()}
        </div>

        <div className='mt-5 flex items-center justify-between gap-2 border-t border-[var(--dl-border)] pt-4'>
          <div>
            {currentStep > 0 && (
              <button
                type='button'
                onClick={prevStep}
                className='dl-focus inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--dl-border-strong)] bg-[var(--dl-surface)] px-3.5 text-[13px] font-medium text-[var(--dl-ink)] transition-colors hover:bg-[var(--dl-well)]'
              >
                <ArrowLeftIcon size={14} />
                <span>{t('onboarding.back')}</span>
              </button>
            )}
          </div>

          <div className='flex items-center gap-1.5'>
            {Array.from({ length: totalSteps }).map((_, index) => (
              <span
                key={index}
                className={`h-1.5 rounded-full transition-all ${
                  currentStep === index
                    ? 'w-5 bg-[var(--dl-ember)]'
                    : 'w-1.5 bg-[var(--dl-border-strong)]'
                }`}
              />
            ))}
          </div>

          <button
            type='button'
            onClick={nextStep}
            className='dl-focus inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--dl-ember)] px-4 text-[13px] font-semibold text-[var(--dl-ember-ink)] transition-colors hover:bg-[var(--dl-ember-hover)]'
          >
            <span>
              {currentStep < totalSteps - 1
                ? t('onboarding.next')
                : t('onboarding.finish')}
            </span>
            {currentStep < totalSteps - 1 && <ArrowRightIcon size={14} />}
          </button>
        </div>
      </div>
    </div>
  );
}

export default Onboarding;
