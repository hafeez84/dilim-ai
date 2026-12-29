import { router } from 'expo-router';

import { ListCamera } from '@/components/list/ListCamera';
import { nextStep, today } from '@/lib/onboardingFlow';
import { hrefOf, useOnboarding } from '@/lib/onboardingStore';

/** Board 170 from board 169: the photo is kept on the phone and the questions go on (D154 (2)). */
export default function OnboardingListCamera() {
  const { answers } = useOnboarding();
  const back = () => (router.canGoBack() ? router.back() : router.replace(hrefOf('list-photo')));
  return <ListCamera onClose={back} onGallery={back} onKept={() => router.replace(hrefOf(nextStep('list-photo', answers, today())))} />;
}
