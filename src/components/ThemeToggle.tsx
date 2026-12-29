import { useEffect } from 'react';
import { Moon, Sun } from 'lucide-react';

const STORAGE_KEY = 'color-scheme';

function getMeta(): HTMLMetaElement | null {
  return document.querySelector('meta[name="color-scheme"]');
}

function getSystemScheme(): 'light' | 'dark' {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function getStoredScheme(): 'light' | 'dark' | null {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    return val === 'light' || val === 'dark' ? val : null;
  } catch {
    return null;
  }
}

function applyScheme(value: 'light' | 'dark' | null) {
  const meta = getMeta();
  if (meta) {
    meta.content = value ?? 'light dark';
  }
}

export function ThemeToggle() {
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) {
        applyScheme(getStoredScheme());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const handleToggle = () => {
    const stored = getStoredScheme();
    const system = getSystemScheme();
    const rendered = stored ?? system;
    const target: 'light' | 'dark' = rendered === 'dark' ? 'light' : 'dark';

    try {
      if (target === system) {
        localStorage.removeItem(STORAGE_KEY);
        applyScheme(null);
      } else {
        localStorage.setItem(STORAGE_KEY, target);
        applyScheme(target);
      }
    } catch {
      applyScheme(target === system ? null : target);
    }
  };

  return (
    <button
      type="button"
      className="btn btn--icon"
      onClick={handleToggle}
      title="Toggle light/dark theme"
    >
      <span className="theme-icon-to-dark">
        <Moon size={18} aria-hidden="true" />
        <span className="visually-hidden">Switch to dark theme</span>
      </span>
      <span className="theme-icon-to-light">
        <Sun size={18} aria-hidden="true" />
        <span className="visually-hidden">Switch to light theme</span>
      </span>
    </button>
  );
}
