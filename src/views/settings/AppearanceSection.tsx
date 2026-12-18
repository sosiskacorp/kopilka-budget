import React from 'react';
import { SegmentedControl } from '../../components/ui';
import type { PlatformChoice, ThemeChoice, UiPreferences } from '../../core/types';

interface AppearanceSectionProps {
  prefs: UiPreferences;
  onChangePrefs: (patch: Partial<UiPreferences>) => void;
}

export const AppearanceSection: React.FC<AppearanceSectionProps> = ({ prefs, onChangePrefs }) => (
  <div className="card stack-sm" style={{ gap: 12 }}>
    <div style={{ fontWeight: 700, fontSize: 15 }}>Интерфейс платформы</div>
    <div className="muted">
      Авто-режим включает <strong>Apple HIG</strong> на iPhone/iPad и{' '}
      <strong>Microsoft Fluent 2</strong> на Windows ПК. Можно переключить вручную:
    </div>
    <SegmentedControl<PlatformChoice>
      value={prefs.platform}
      onChange={(platform) => onChangePrefs({ platform })}
      fullWidth
      options={[
        { value: 'auto', label: 'Авто' },
        { value: 'ios', label: 'Apple HIG' },
        { value: 'windows', label: 'Fluent 2' },
      ]}
    />

    <div style={{ fontWeight: 600, fontSize: 13, marginTop: 4 }}>Тема оформления</div>
    <SegmentedControl<ThemeChoice>
      value={prefs.theme}
      onChange={(theme) => onChangePrefs({ theme })}
      fullWidth
      options={[
        { value: 'system', label: 'Системная' },
        { value: 'light', label: 'Светлая' },
        { value: 'dark', label: 'Тёмная' },
      ]}
    />
  </div>
);
