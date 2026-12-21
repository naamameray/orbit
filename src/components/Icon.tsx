import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IconName =
  | 'today' | 'tasks' | 'study' | 'money' | 'settings' | 'plus' | 'check' | 'flame' | 'back'
  | 'trash' | 'clock' | 'star' | 'cloud' | 'cloudOff' | 'lock' | 'chevronLeft' | 'chevronRight' | 'close' | 'calendar' | 'repeat' | 'flag' | 'target';

export function Icon({ name, size = 22, color, strokeWidth = 2 }: { name: IconName; size?: number; color: string; strokeWidth?: number }) {
  const p = { stroke: color, strokeWidth, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const body = (() => {
    switch (name) {
      case 'today':
        return <><Circle cx={12} cy={12} r={4} {...p} /><Circle cx={12} cy={12} r={9} {...p} /></>;
      case 'tasks':
        return <><Path d="M9 6h11M9 12h11M9 18h11" {...p} /><Path d="M3.5 6l1.2 1.2L7 5M3.5 12l1.2 1.2L7 11M3.5 18l1.2 1.2L7 17" {...p} /></>;
      case 'study':
        return <><Path d="M3 8l9-4 9 4-9 4z" {...p} /><Path d="M7 10v5c3 2 7 2 10 0v-5" {...p} /></>;
      case 'money':
        return <><Rect x={3} y={6} width={18} height={13} rx={3} {...p} /><Path d="M16 12.5h2" {...p} /></>;
      case 'settings':
        return <><Circle cx={12} cy={12} r={3} {...p} /><Path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" {...p} /></>;
      case 'plus':
        return <Path d="M12 5v14M5 12h14" {...p} />;
      case 'check':
        return <Path d="M5 12.5l4.5 4.5L19 7" {...p} />;
      case 'flame':
        return <Path d="M12 2c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-7 1 1 2 2 3 2 0-2 0-3 0-5z" {...p} />;
      case 'back':
      case 'chevronRight':
        return <Path d="M9 6l6 6-6 6" {...p} />;
      case 'chevronLeft':
        return <Path d="M15 6l-6 6 6 6" {...p} />;
      case 'trash':
        return <><Path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" {...p} /></>;
      case 'clock':
        return <><Circle cx={12} cy={12} r={9} {...p} /><Path d="M12 7v5l3 2" {...p} /></>;
      case 'star':
        return <Path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" {...p} />;
      case 'cloud':
        return <Path d="M7 18a5 5 0 0 1-.5-9.97A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z" {...p} />;
      case 'cloudOff':
        return <><Path d="M7 18a5 5 0 0 1-.5-9.97A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z" {...p} /><Path d="M4 4l16 16" {...p} /></>;
      case 'lock':
        return <><Rect x={5} y={11} width={14} height={10} rx={2} {...p} /><Path d="M8 11V7a4 4 0 0 1 8 0v4" {...p} /></>;
      case 'close':
        return <Path d="M6 6l12 12M18 6L6 18" {...p} />;
      case 'repeat':
        return <><Path d="M17 2l3 3-3 3" {...p} /><Path d="M4 11V9a4 4 0 0 1 4-4h12" {...p} /><Path d="M7 22l-3-3 3-3" {...p} /><Path d="M20 13v2a4 4 0 0 1-4 4H4" {...p} /></>;
      case 'flag':
        return <><Path d="M5 21V4" {...p} /><Path d="M5 4h11l-2 4 2 4H5" {...p} /></>;
      case 'target':
        return <><Circle cx={12} cy={12} r={9} {...p} /><Circle cx={12} cy={12} r={5} {...p} /><Circle cx={12} cy={12} r={1.5} {...p} /></>;
      case 'calendar':
        return <><Rect x={3} y={5} width={18} height={16} rx={3} {...p} /><Path d="M3 10h18M8 3v4M16 3v4" {...p} /></>;
    }
  })();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no">
      {body}
    </Svg>
  );
}
