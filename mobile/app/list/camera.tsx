import { router } from 'expo-router';

import { ListCamera } from '@/components/list/ListCamera';

/** Board 170 from board 177 "Yeni liste yükle": the photo is read at once (board 171). */
export default function ListCameraScreen() {
  const back = () => (router.canGoBack() ? router.back() : router.replace('/menu'));
  return <ListCamera onClose={back} onGallery={back} onKept={() => router.replace('/list/reading')} />;
}
