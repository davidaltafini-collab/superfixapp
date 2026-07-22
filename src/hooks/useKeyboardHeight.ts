import { useEffect, useState } from 'react';
import { Keyboard, LayoutAnimation, Platform, Dimensions, KeyboardEvent } from 'react-native';

/**
 * Înălțimea VIZIBILĂ a tastaturii, din evenimentele native (`keyboardWillChangeFrame`).
 *
 * De ce nu KeyboardAvoidingView: pe iOS 26 (+ RN 0.81) KAV măsoară greșit rama tastaturii
 * în anumite tranziții → „gol alb" între compozitor și tastatură (bug raportat de user cu
 * screenshot). Calculăm noi: `fereastră − screenY` = exact cât acoperă tastatura, mereu.
 *
 * Animația: LayoutAnimation cu durata din event → compozitorul urcă lin, lipit de tastatură,
 * ca în aplicațiile Apple.
 *
 * Android: `windowSoftInputMode=resize` redimensionează fereastra nativ → întoarcem 0
 * (nu e nevoie de padding suplimentar).
 */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;

    const onFrame = (e: KeyboardEvent) => {
      if (e.duration) {
        LayoutAnimation.configureNext({
          duration: Math.max(e.duration, 10),
          update: { type: LayoutAnimation.Types.keyboard },
        });
      }
      const windowH = Dimensions.get('window').height;
      const visible = Math.max(0, windowH - e.endCoordinates.screenY);
      setHeight(visible);
    };

    const change = Keyboard.addListener('keyboardWillChangeFrame', onFrame);
    const hide = Keyboard.addListener('keyboardWillHide', onFrame);
    return () => {
      change.remove();
      hide.remove();
    };
  }, []);

  return height;
}
