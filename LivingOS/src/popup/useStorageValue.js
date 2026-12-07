import { useEffect, useState } from 'react';

// Reads one key from chrome.storage.local and keeps it up to date:
// when the background script writes a new value, this re-renders with it.
//
// `fallback` must be a stable value (a constant defined outside the component),
// otherwise the effect below would re-run on every render.
export function useStorageValue(key, fallback) {
  const [value, setValue] = useState(fallback);

  useEffect(() => {
    let cancelled = false;

    chrome.storage.local.get({ [key]: fallback }).then((result) => {
      if (!cancelled) setValue(result[key]);
    });

    const onChanged = (changes, area) => {
      if (area === 'local' && key in changes) {
        setValue(changes[key].newValue ?? fallback);
      }
    };
    chrome.storage.onChanged.addListener(onChanged);

    // Cleanup: stop listening when the component unmounts.
    return () => {
      cancelled = true;
      chrome.storage.onChanged.removeListener(onChanged);
    };
  }, [key, fallback]);

  return value;
}
