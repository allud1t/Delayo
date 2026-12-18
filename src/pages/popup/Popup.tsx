import React, { useEffect, useState } from 'react';
import '../../i18n';

import Onboarding from '../../components/Onboarding';
import { getOnboardingCompleted } from '../../utils/extensionStorage';
import useTheme from '../../utils/useTheme';
import Router from './router';

function Popup(): React.ReactElement {
  useTheme();
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    const loadOnboardingState = async (): Promise<void> => {
      const onboardingCompleted = await getOnboardingCompleted();
      setShowOnboarding(!onboardingCompleted);
    };

    void loadOnboardingState();
  }, []);

  const handleOnboardingComplete = (): void => {
    setShowOnboarding(false);
  };

  return (
    <div className='relative min-w-[320px] max-w-[600px] bg-[var(--dl-bg)] text-[var(--dl-ink)]'>
      {showOnboarding && <Onboarding onComplete={handleOnboardingComplete} />}
      <Router />
      <div
        aria-hidden='true'
        className='pointer-events-none fixed inset-0 z-40 border border-[var(--dl-popup-frame)]'
      />
    </div>
  );
}

export default Popup;
