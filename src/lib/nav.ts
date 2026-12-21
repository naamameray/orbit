import { router } from 'expo-router';

/** Back to the previous screen, or home when the page was opened directly. */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
