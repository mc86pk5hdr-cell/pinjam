import AsyncStorage from "@react-native-async-storage/async-storage";
import { Href, useNavigationContainerRef, usePathname } from "expo-router";
import { useEffect } from "react";

const STORAGE_KEY_PREFIX = "nav_path_";

const EXCLUDED_PATH_PREFIXES = ["/auth/", "/payment/", "/review/"];

const VALID_PATH_PATTERNS = [
  /^\/$/,
  /^\/saved$/,
  /^\/rentals$/,
  /^\/messages$/,
  /^\/profile$/,
  /^\/listing\/[^/]+$/,
  /^\/chat\/[^/]+$/,
  /^\/add-listing$/,
];

function getStorageKey(userId: string): string {
  return `${STORAGE_KEY_PREFIX}${userId}`;
}

function shouldPersistPath(path: string): boolean {
  return !EXCLUDED_PATH_PREFIXES.some((prefix) => path.startsWith(prefix));
}

function isValidAppPath(path: string): boolean {
  return VALID_PATH_PATTERNS.some((pattern) => pattern.test(path));
}

export function useSaveNavigationPath(userId: string | null) {
  const pathname = usePathname();
  const navRef = useNavigationContainerRef();

  useEffect(() => {
    if (!userId) return;
    if (!navRef.isReady()) return;
    if (!shouldPersistPath(pathname)) return;
    AsyncStorage.setItem(getStorageKey(userId), pathname).catch(() => {});
  }, [pathname, userId, navRef]);
}

export async function restoreSavedPath(userId: string): Promise<Href | null> {
  try {
    const stored = await AsyncStorage.getItem(getStorageKey(userId));
    if (!stored) return null;
    if (!isValidAppPath(stored)) return null;
    return stored as Href;
  } catch {
    return null;
  }
}
