import { ActionSheetIOS, Alert, Platform } from 'react-native';

/**
 * Action sheet NATIV (Apple-style) pentru alegeri — glisează de jos, cu blur de sistem.
 * iOS: ActionSheetIOS (componenta de sistem, gratis — nu reconstruim ce face Apple perfect).
 * Android: Alert cu aceleași opțiuni (pattern-ul de sistem de acolo).
 *
 * Folosește-l pentru ALEGERI (sursă poză, opțiuni) și CONFIRMĂRI DISTRUCTIVE (șterge X) —
 * exact cazurile în care Apple folosește sheet, nu dialog.
 */

export interface SheetAction {
  label: string;
  onPress?: () => void;
  destructive?: boolean;
}

export function showActionSheet(opts: {
  title?: string;
  message?: string;
  actions: SheetAction[];
  cancelLabel?: string;
}): void {
  const cancelLabel = opts.cancelLabel ?? 'Anulează';

  if (Platform.OS === 'ios') {
    const labels = [...opts.actions.map((a) => a.label), cancelLabel];
    const destructiveIdx = opts.actions.findIndex((a) => a.destructive);
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: opts.title,
        message: opts.message,
        options: labels,
        cancelButtonIndex: labels.length - 1,
        destructiveButtonIndex: destructiveIdx >= 0 ? destructiveIdx : undefined,
        userInterfaceStyle: 'light', // app-ul e light-only (app.json userInterfaceStyle)
      },
      (index) => {
        if (index < opts.actions.length) opts.actions[index]?.onPress?.();
      }
    );
    return;
  }

  Alert.alert(opts.title ?? '', opts.message, [
    ...opts.actions.map((a) => ({
      text: a.label,
      style: a.destructive ? ('destructive' as const) : ('default' as const),
      onPress: a.onPress,
    })),
    { text: cancelLabel, style: 'cancel' as const },
  ]);
}
