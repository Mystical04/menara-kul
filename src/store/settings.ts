import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { DEFAULT_SETTINGS, SAVE_VERSION, type Settings, readSettings } from '@/sim/save';

import { saveStorage } from './storage';

/** The key the settings are saved under on the phone. */
export const SETTINGS_SAVE = 'menara-kul.settings';

type SettingsStore = Settings & {
  setRadioVoice: (on: boolean) => void;
};

/** Player settings, saved on the phone like the career. */
export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      setRadioVoice: (radioVoice) => set({ radioVoice }),
    }),
    {
      name: SETTINGS_SAVE,
      version: SAVE_VERSION,
      storage: saveStorage,
      partialize: ({ radioVoice }): Settings => ({ radioVoice }),
      migrate: (saved) => saved as Settings,
      merge: (saved, current) => ({ ...current, ...readSettings(saved) }),
    },
  ),
);
