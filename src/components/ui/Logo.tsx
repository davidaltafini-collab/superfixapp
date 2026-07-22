import React from 'react';
import { Image } from 'expo-image';

const LOGO = require('../../../assets/images/logo.png');

/** Emblema Superfix (mascota cu bannerul roșu comic). Pătrată, fundal transparent. */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <Image
      source={LOGO}
      style={{ width: size, height: size }}
      contentFit="contain"
      accessibilityLabel="Superfix"
    />
  );
}
