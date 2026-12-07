import { useEffect, useState } from 'react';
import { readTheme, saveTheme, applyTheme, onThemeChange } from './theme.js';
import { SunIcon, MoonIcon, MonitorIcon } from './icons.jsx';

const OPTIONS = [
  { value: 'light', label: 'Light', Icon: SunIcon },
  { value: 'dark', label: 'Dark', Icon: MoonIcon },
  { value: 'system', label: 'Match system', Icon: MonitorIcon },
];

// Three-way switch in the header: light, dark, or follow the system setting.
export default function ThemeSwitch() {
  const [theme, setTheme] = useState(readTheme);

  // Keep in step when the theme is changed in another window's panel.
  useEffect(
    () =>
      onThemeChange((next) => {
        setTheme(next);
        applyTheme(next);
      }),
    [],
  );

  const choose = (value) => {
    setTheme(value);
    saveTheme(value);
  };

  return (
    <div className="theme-switch" role="group" aria-label="Theme">
      {OPTIONS.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          className="theme-option"
          aria-pressed={theme === value}
          aria-label={label}
          title={label}
          onClick={() => choose(value)}
        >
          <Icon size={15} />
        </button>
      ))}
    </div>
  );
}
