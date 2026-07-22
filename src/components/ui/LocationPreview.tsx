import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { PressableScale } from './Press';
import { openMaps } from '../../utils/navApps';
import { colors, radius } from '../../theme/tokens';

/**
 * LocationPreview — mini-hartă NATIVĂ (feedback user: tile-urile OSM arătau „din 1500").
 * iOS = Apple Maps (MapKit, fără cheie API) · Android = harta de sistem (Google).
 * Statică (fără gesturi — tap-ul deschide harta nativă cu navigație), pin roșu de brand.
 * Același API ca înainte → toate hărțile din app (card misiune, traseu, cerere) se schimbă odată.
 */

/** Convertește „zoom"-ul vechi (stil tile, ~15) în delta de regiune MapKit. */
const zoomToDelta = (zoom: number) => 360 / Math.pow(2, zoom);

export function LocationPreview({
  lat,
  lng,
  height = 150,
  zoom = 15,
  rounded = radius.md,
  label,
  onPress,
  style,
}: {
  lat: number;
  lng: number;
  height?: number;
  zoom?: number;
  rounded?: number;
  label?: string;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const open = onPress ?? (() => openMaps(lat, lng, label));
  const delta = zoomToDelta(zoom);

  return (
    <PressableScale onPress={open} scaleTo={0.99} haptic={false} accessibilityLabel="Vezi locația pe hartă" containerStyle={style}>
      <View style={{ height, borderRadius: rounded, overflow: 'hidden', backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.line }}>
        <MapView
          style={StyleSheet.absoluteFill}
          initialRegion={{ latitude: lat, longitude: lng, latitudeDelta: delta, longitudeDelta: delta }}
          // Statică: previzualizare, nu explorare — interacțiunea reală e în Maps/Waze.
          pointerEvents="none"
          scrollEnabled={false}
          zoomEnabled={false}
          rotateEnabled={false}
          pitchEnabled={false}
          toolbarEnabled={false}
          showsCompass={false}
          showsPointsOfInterest={false}
          liteMode
        >
          <Marker coordinate={{ latitude: lat, longitude: lng }} pinColor={colors.red} title={label} />
        </MapView>
      </View>
    </PressableScale>
  );
}
