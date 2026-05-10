import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as Linking from "expo-linking";
import { Stack, router, usePathname, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect, useRef } from "react";
import { Alert, Platform } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { RentalsProvider } from "@/context/RentalsContext";
import { useSaveNavigationPath, restoreSavedPath, savePendingRedirect, consumePendingRedirect } from "@/hooks/useNavigationPersistence";
import { supabase } from "@/lib/supabase";
import { setBaseUrl } from "@workspace/api-client-react";

const apiHost = process.env.EXPO_PUBLIC_API_URL;
if (apiHost) {
  setBaseUrl(apiHost.replace(/\/+$/, ""));
}

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

const AUTH_ROUTES = ["login", "signup", "forgot-password", "reset-password"];

function AuthGate({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth();
  const segments = useSegments();
  const hasRestored = useRef(false);
  const userId = session?.user?.id ?? null;
  const pathname = usePathname();

  useSaveNavigationPath(userId);

  useEffect(() => {
    if (loading) return;
    const onAuthScreen = segments[0] === "auth" && AUTH_ROUTES.includes(segments[1] as string);
    if (!session || !userId) {
      if (!onAuthScreen) {
        hasRestored.current = false;
        savePendingRedirect(pathname);
        router.replace("/auth/login");
      }
      return;
    }
    if (!hasRestored.current) {
      hasRestored.current = true;
      Promise.all([
        consumePendingRedirect(),
        restoreSavedPath(userId),
        Platform.OS === "web" ? Promise.resolve(null) : Linking.getInitialURL(),
      ]).then(([pendingPath, savedPath, initialUrl]) => {
        const hasDeepLink =
          !!initialUrl &&
          !initialUrl.includes("reset-password") &&
          !initialUrl.includes("type=recovery");
        if (hasDeepLink) return;
        const destination = pendingPath ?? savedPath ?? "/(tabs)";
        router.replace(destination as any);
      });
    }
  }, [session, userId, loading, segments, pathname]);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        router.replace("/auth/reset-password");
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const parseHashFragment = (url: string): Record<string, string> => {
      const hash = url.split("#")[1];
      if (!hash) return {};
      return Object.fromEntries(
        hash.split("&").map((pair) => {
          const [key, ...rest] = pair.split("=");
          return [decodeURIComponent(key), decodeURIComponent(rest.join("="))];
        })
      );
    };

    const handleUrl = async ({ url }: { url: string }) => {
      if (!url.includes("reset-password") && !url.includes("type=recovery")) return;
      try {
        const parsed = Linking.parse(url);
        const code = parsed.queryParams?.code as string | undefined;

        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
          router.replace("/auth/reset-password");
          return;
        }

        const hashParams = parseHashFragment(url);
        if (hashParams.access_token && hashParams.refresh_token) {
          const { error } = await supabase.auth.setSession({
            access_token: hashParams.access_token,
            refresh_token: hashParams.refresh_token,
          });
          if (error) throw error;
          router.replace("/auth/reset-password");
          return;
        }

        throw new Error("No credentials found in reset link.");
      } catch (err: any) {
        Alert.alert(
          "Link expired",
          "Your password reset link has expired or is invalid. Please request a new one.",
          [{ text: "OK", onPress: () => router.replace("/auth/forgot-password") }]
        );
      }
    };

    const sub = Linking.addEventListener("url", handleUrl);
    Linking.getInitialURL().then((url) => {
      if (url) handleUrl({ url });
    });
    return () => sub.remove();
  }, []);

  if (loading) return null;
  return <>{children}</>;
}

function RootLayoutNav() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* Auth screens — no guard */}
      <Stack.Screen name="auth/login" options={{ headerShown: false, animation: "fade" }} />
      <Stack.Screen name="auth/signup" options={{ headerShown: false, animation: "fade" }} />
      <Stack.Screen name="auth/forgot-password" options={{ headerShown: false }} />
      <Stack.Screen name="auth/reset-password" options={{ headerShown: false, gestureEnabled: false }} />

      {/* App screens — wrapped by AuthGate */}
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="listing/[id]"
        options={{
          headerShown: true,
          headerTransparent: true,
          headerTitle: "",
          headerBackTitle: "Back",
          headerTintColor: "#fff",
        }}
      />
      <Stack.Screen
        name="add-listing"
        options={{
          presentation: "modal",
          headerShown: true,
          headerTitle: "List an Item",
          headerTitleStyle: {
            fontFamily: "Inter_600SemiBold",
            fontSize: 17,
          },
          headerBackTitle: "Cancel",
        }}
      />
      <Stack.Screen
        name="chat/[id]"
        options={{
          headerShown: false,
          animation: "slide_from_right",
        }}
      />
      <Stack.Screen
        name="payment/checkout"
        options={{
          presentation: "fullScreenModal",
          headerShown: false,
          gestureEnabled: false,
          animation: "slide_from_bottom",
        }}
      />
      <Stack.Screen
        name="payment/result"
        options={{
          presentation: "fullScreenModal",
          headerShown: false,
          gestureEnabled: false,
        }}
      />
      <Stack.Screen
        name="review/[bookingId]"
        options={{
          presentation: "modal",
          headerShown: false,
          animation: "slide_from_bottom",
        }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <AuthGate>
              <RentalsProvider>
                <GestureHandlerRootView>
                  <KeyboardProvider>
                    <RootLayoutNav />
                  </KeyboardProvider>
                </GestureHandlerRootView>
              </RentalsProvider>
            </AuthGate>
          </AuthProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
