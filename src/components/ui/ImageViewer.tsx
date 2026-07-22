import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, Modal, FlatList, useWindowDimensions, StatusBar } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableScale } from './Press';
import { Icon } from './Icon';
import { colors, radius } from '../../theme/tokens';

/**
 * ImageViewer — vizualizator full-screen, swipe orizontal între poze (stil galerie WhatsApp).
 * Header: contor („2 / 5") + închide; opțional buton de ștergere pentru poza curentă.
 * Keyless, doar componente RN — fără librării grele de zoom (suficient pentru dosar).
 */
export function ImageViewer({
  visible,
  uris,
  index = 0,
  onClose,
  onDelete,
}: {
  visible: boolean;
  uris: string[];
  index?: number;
  onClose: () => void;
  onDelete?: (index: number) => void;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<string>>(null);
  const [current, setCurrent] = useState(index);

  useEffect(() => {
    if (visible) setCurrent(index);
  }, [visible, index]);

  const onScroll = useCallback(
    (e: { nativeEvent: { contentOffset: { x: number } } }) => {
      const i = Math.round(e.nativeEvent.contentOffset.x / width);
      if (i !== current) setCurrent(i);
    },
    [width, current]
  );

  const total = uris.length;
  const safeCurrent = Math.min(current, Math.max(0, total - 1));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <StatusBar barStyle="light-content" />
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <FlatList
          ref={listRef}
          data={uris}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={Math.min(index, Math.max(0, total - 1))}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          onMomentumScrollEnd={onScroll}
          keyExtractor={(u, i) => `${i}_${u}`}
          renderItem={({ item }) => (
            <View style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
              <Image source={{ uri: item }} style={{ width, height: height * 0.82 }} contentFit="contain" transition={120} />
            </View>
          )}
        />

        {/* Header: contor + închide */}
        <View
          className="flex-row items-center justify-between"
          style={{ position: 'absolute', top: 0, left: 0, right: 0, paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 10 }}
        >
          <View style={{ backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 }}>
            <Text className="font-sans-bold" style={{ color: '#fff', fontSize: 13 }}>
              {total > 0 ? `${safeCurrent + 1} / ${total}` : ''}
            </Text>
          </View>
          <PressableScale onPress={onClose} accessibilityLabel="Închide" haptic={false}>
            <View style={{ width: 40, height: 40, borderRadius: radius.pill, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="close" size={22} color="#fff" />
            </View>
          </PressableScale>
        </View>

        {/* Ștergere poza curentă */}
        {onDelete && total > 0 ? (
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 20, alignItems: 'center' }}>
            <PressableScale onPress={() => onDelete(safeCurrent)} accessibilityLabel="Șterge poza" haptic={false}>
              <View className="flex-row items-center" style={{ gap: 8, backgroundColor: 'rgba(224,57,76,0.92)', borderRadius: radius.pill, paddingHorizontal: 18, paddingVertical: 11 }}>
                <Icon name="trash" size={18} color="#fff" />
                <Text className="font-sans-bold" style={{ color: '#fff', fontSize: 14 }}>Șterge poza</Text>
              </View>
            </PressableScale>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}
