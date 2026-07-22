import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

// === TOKEN (securizat) ===
const TOKEN_KEY = 'superfix_token';
const ROLE_KEY = 'superfix_role';
const HERO_ID_KEY = 'superfix_hero_id';

export const setToken = async (token: string) => {
    try { await SecureStore.setItemAsync(TOKEN_KEY, token); } catch { /* noop */ }
};

export const getToken = async (): Promise<string | null> => {
    try { return await SecureStore.getItemAsync(TOKEN_KEY); } catch { return null; }
};

export const clearToken = async () => {
    try { await SecureStore.deleteItemAsync(TOKEN_KEY); } catch { /* noop */ }
};

export const setRole = async (role: string) => {
    try { await SecureStore.setItemAsync(ROLE_KEY, role); } catch { /* noop */ }
};

export const getRole = async (): Promise<string | null> => {
    try { return await SecureStore.getItemAsync(ROLE_KEY); } catch { return null; }
};

export const clearRole = async () => {
    try { await SecureStore.deleteItemAsync(ROLE_KEY); } catch { /* noop */ }
};

export const setHeroId = async (id: string) => {
    try { await SecureStore.setItemAsync(HERO_ID_KEY, id); } catch { /* noop */ }
};

export const getHeroId = async (): Promise<string | null> => {
    try { return await SecureStore.getItemAsync(HERO_ID_KEY); } catch { return null; }
};

export const clearHeroId = async () => {
    try { await SecureStore.deleteItemAsync(HERO_ID_KEY); } catch { /* noop */ }
};

// Date private mici (profil client/cache de identitate), protejate de Keychain/Keystore.
export const setSecureItem = async (key: string, value: string) => {
  try { await SecureStore.setItemAsync(key, value); } catch { /* noop */ }
};

export const getSecureItem = async (key: string): Promise<string | null> => {
  try { return await SecureStore.getItemAsync(key); } catch { return null; }
};

export const removeSecureItem = async (key: string) => {
  try { await SecureStore.deleteItemAsync(key); } catch { /* noop */ }
};

// === FLAGS GENERICE (AsyncStorage) ===
export const getItem = async (key: string): Promise<string | null> => {
    try { return await AsyncStorage.getItem(key); } catch { return null; }
};

export const setItem = async (key: string, value: string) => {
    try { await AsyncStorage.setItem(key, value); } catch { /* noop */ }
};

export const removeItem = async (key: string) => {
    try { await AsyncStorage.removeItem(key); } catch { /* noop */ }
};
