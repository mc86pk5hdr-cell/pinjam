import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack, router, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { RentalsProvider } from "@/context/RentalsContext";
import { setBaseUrl } from "@workspace/api-client-react";

const apiHost = process.env.EXPO_PUBLIC_API_URL;
if (apiHost) {
  setBaseUrl(apiHost.replace(/\/+$/, ""));
}

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

const AUTH_ROUTES = ["login", "signup", "forgot-password"];

function AuthGate({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth();
  const segments = useSegments();

  useEffect(() => {
    if (loading) return;
    const onAuthScreen = segments[0] === "auth" && AUTH_ROUTES.includes(segments[1] as string);
    if (!session && !onAuthScreen) {
      router.replace("/auth/login");
    }
  }, [session, loading, segments]);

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
