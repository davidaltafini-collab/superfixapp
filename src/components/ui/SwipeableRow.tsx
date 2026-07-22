import React, { ReactNode, useRef } from 'react';
import { Text, View, StyleProp, ViewStyle } from 'react-native';
import ReanimatedSwipeable, { SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import Reanimated, { SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { RectButton } from 'react-native-gesture-handler';
import { Icon, IconName } from './Icon';
import { tapLight } from '../../utils/haptics';
import { colors, radius } from '../../theme/tokens';

/**
 * SwipeableRow — glisare nativă pe rând (stil Mail/Messages): tragi spre stânga → apare
 * acțiunea „Șterge" (roșie), care urmărește degetul. Reutilizabil pe orice listă.
 * Gesture Handler + Reanimated (ambele deja în app; GestureHandlerRootView e la rădăcină).
 */

const ACTION_WIDTH = 88;

function RightAction({
  progress,
  translation,
  methods,
  label,
  icon,
  onPress,
}: {
  progress: SharedValue<number>;
  translation: SharedValue<number>;
  methods: SwipeableMethods;
  label: string;
  icon: IconName;
  onPress: () => void;
}) {
  void progress;
  // Acțiunea „iese" de sub rând urmărind degetul (translate compensat cu lățimea acțiunii).
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: translation.value + ACTION_WIDTH }],
  }));
  return (
    <Reanimated.View style={[{ width: ACTION_WIDTH }, style]}>
      <RectButton
        style={{
          flex: 1,
          backgroundColor: colors.red,
          alignItems: 'center',
          justifyContent: 'center',
          borderTopRightRadius: radius.lg,
          borderBottomRightRadius: radius.lg,
          gap: 4,
        }}
        onPress={() => {
          tapLight();
          methods.close();
          onPress();
        }}
      >
        <Icon name={icon} size={20} color="#fff" />
        <Text className="font-sans-bold" style={{ fontSize: 12, color: '#fff' }}>{label}</Text>
      </RectButton>
    </Reanimated.View>
  );
}

export function SwipeableRow({
  children,
  onDelete,
  deleteLabel = 'Șterge',
  deleteIcon = 'trash',
  containerStyle,
}: {
  children: ReactNode;
  onDelete: () => void;
  deleteLabel?: string;
  deleteIcon?: IconName;
  containerStyle?: StyleProp<ViewStyle>;
}) {
  const ref = useRef<SwipeableMethods | null>(null);
  return (
    <ReanimatedSwipeable
      ref={ref}
      friction={2}
      rightThreshold={40}
      overshootRight={false}
      containerStyle={containerStyle}
      renderRightActions={(progress, translation, methods) => (
        <RightAction
          progress={progress}
          translation={translation}
          methods={methods}
          label={deleteLabel}
          icon={deleteIcon}
          onPress={onDelete}
        />
      )}
    >
      <View>{children}</View>
    </ReanimatedSwipeable>
  );
}
