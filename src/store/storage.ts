import AsyncStorage from '@react-native-async-storage/async-storage';
import { type StateStorage, createJSONStorage } from 'zustand/middleware';

/**
 * Where saves live: AsyncStorage on the phone (localStorage on the web).
 * A save that can't be read must never stop the game from starting, so every failure here
 * ends in "no save" (a new career) instead of an error. A damaged save is kept under
 * "<name>.damaged" so it isn't lost, then the game starts fresh.
 */
const safeStorage: StateStorage = {
  getItem: async (name) => {
    let text: string | null = null;
    try {
      text = await AsyncStorage.getItem(name);
      if (text !== null) JSON.parse(text); // throws if the save is damaged
      return text;
    } catch (error) {
      console.warn(`Save "${name}" could not be read; starting fresh.`, error);
      if (text !== null) await AsyncStorage.setItem(`${name}.damaged`, text).catch(() => {});
      return null;
    }
  },
  setItem: async (name, value) => {
    try {
      await AsyncStorage.setItem(name, value);
    } catch (error) {
      console.warn(`Save "${name}" could not be written.`, error);
    }
  },
  removeItem: async (name) => {
    try {
      await AsyncStorage.removeItem(name);
    } catch (error) {
      console.warn(`Save "${name}" could not be removed.`, error);
    }
  },
};

/** For zustand's `persist`: stores { state, version } as JSON. */
export const saveStorage = createJSONStorage(() => safeStorage);
