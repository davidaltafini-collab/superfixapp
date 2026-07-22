import React, { useMemo } from 'react';
import { Platform, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { tapLight } from '../utils/haptics';
import { ROMANIA_SVG_STRING } from '../data/romaniaSvg';

type CountyPath = { code: string; d: string };

// Parsăm o singură dată string-ul SVG în {code, d} pentru fiecare județ.
const COUNTY_PATHS: CountyPath[] = (() => {
    const out: CountyPath[] = [];
    const re = /<path\s+d="([^"]+)"[^>]*?data-county="([A-Z]+)"[^>]*>/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(ROMANIA_SVG_STRING)) !== null) {
        out.push({ d: m[1], code: m[2] });
    }
    return out;
})();

interface RomaniaMapProps {
    value: string[];
    onToggle?: (code: string) => void;
}

// Limbaj de culoare cerut de user: ALB = neselectat, ROȘU = selectat.
// Bordura gri-albăstruie desenează conturul județelor albe pe cardul alb.
const SELECTED_FILL = '#E03A4E'; // super-red
const DEFAULT_FILL = '#FFFFFF';
const STROKE = '#C2CBD9';

// memo: harta e relativ scumpă de randat (~42 path-uri SVG). Cu props stabile
// (value + onToggle din useCallback) nu se re-randează la fiecare tastă în search.
export const RomaniaMap = React.memo(function RomaniaMap({ value, onToggle }: RomaniaMapProps) {
    const selected = useMemo(() => new Set(value), [value]);
    const useAndroidTouch = Platform.OS === 'android';

    return (
        <View style={{ width: '100%', aspectRatio: 1000 / 704 }}>
            <Svg width="100%" height="100%" viewBox="0 0 1000 704">
                {COUNTY_PATHS.map((c) => {
                    const isSel = selected.has(c.code);
                    return (
                        <Path
                            key={c.code}
                            d={c.d}
                            fill={isSel ? SELECTED_FILL : DEFAULT_FILL}
                            stroke={isSel ? '#B82A3B' : STROKE}
                            strokeWidth={isSel ? 1.2 : 1}
                            pointerEvents="none"
                        />
                    );
                })}
                {onToggle
                    ? COUNTY_PATHS.map((c) => {
                          const handleToggle = () => {
                              tapLight(); // haptic mic la fiecare județ (cerut de user)
                              onToggle(c.code);
                          };
                          return (
                              <Path
                                  key={`${c.code}-touch`}
                                  d={c.d}
                                  fill="rgba(0,0,0,0.01)"
                                  stroke="rgba(0,0,0,0.01)"
                                  strokeWidth={14}
                                  onPress={useAndroidTouch ? undefined : handleToggle}
                                  onPressIn={useAndroidTouch ? handleToggle : undefined}
                              />
                          );
                      })
                    : null}
            </Svg>
        </View>
    );
});
