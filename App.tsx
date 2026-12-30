import React, { useEffect, useState } from 'react';
import { View, StyleSheet, LogBox, NativeModules, StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from './src/theme';
import { AuthProvider } from './src/features/auth/AuthContext';
import { RootNavigator } from './src/navigation/RootNavigator';
import { AppDialogProvider } from './src/components/ui/AppDialog';
import { StartupService, type StartupResult } from './src/services/startup.service';
import { injectWebStyles } from './src/web/injectWebStyles';

injectWebStyles();

LogBox.ignoreLogs([
  'Internal React error: Expected static flag was missing',
]);

export default function App() {
  const [startupResult, setStartupResult] = useState<StartupResult | null>(null);
  const [destinationReady, setDestinationReady] = useState(false);

  useEffect(() => {
    let isMounted = true;

    // Failsafe timer (9s — strictly greater than StartupService 3.5s + 4.5s timeout budget)
    const failsafeTimer = setTimeout(() => {
      if (isMounted) {
        setStartupResult((current) => {
          if (!current) {
            if (__DEV__) {
              console.warn('[App] Startup failsafe triggered after 9s timeout; providing fallback destination');
            }
            return {
              session: null,
              user: null,
              isOnboarded: false,
              initialDestination: 'Login',
              profileFetchFailed: true,
            };
          }
          return current;
        });
      }
    }, 9000);

    StartupService.initialize()
      .then((result) => {
        if (isMounted) {
          clearTimeout(failsafeTimer);
          setStartupResult(result);
        }
      })
      .catch((err) => {
        if (__DEV__) {
          console.warn('[App] Startup initialization failed:', err?.message || err);
        }
        NativeModules.HobbyCircleLaunchOverlay?.hideLaunchIcon?.();
        if (isMounted) {
          clearTimeout(failsafeTimer);
          setStartupResult({
            session: null,
            user: null,
            isOnboarded: false,
            initialDestination: 'Login',
            profileFetchFailed: true,
          });
        }
      });

    return () => {
      isMounted = false;
      clearTimeout(failsafeTimer);
    };
  }, []);

  useEffect(() => {
    // Safety guard: ensure the native launch overlay is dismissed even if
    // an unexpected error or async hang occurs during initial layout.
    const failsafe = setTimeout(() => {
      NativeModules.HobbyCircleLaunchOverlay?.hideLaunchIcon?.();
    }, 2500);

    return () => clearTimeout(failsafe);
  }, []);

  useEffect(() => {
    if (destinationReady) {
      NativeModules.HobbyCircleLaunchOverlay?.hideLaunchIcon?.();
    }
  }, [destinationReady]);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      <SafeAreaProvider style={styles.root}>
        <AppDialogProvider>
          {startupResult ? (
            <AuthProvider
              initialSession={startupResult.session}
              initialUser={startupResult.user}
              initialIsOnboarded={startupResult.isOnboarded}
            >
              <ThemeProvider>
                <RootNavigator
                  onDestinationReady={() => {
                    // Home owns the final handoff: its skeleton (or cached Home
                    // content) hides the overlay after it has actually laid out.
                    // Auth and onboarding routes keep the existing nav-ready path.
                    if (startupResult.initialDestination !== 'Home') {
                      setDestinationReady(true);
                    }
                  }}
                />
              </ThemeProvider>
            </AuthProvider>
          ) : null}
        </AppDialogProvider>
      </SafeAreaProvider>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000000',
  },
});
