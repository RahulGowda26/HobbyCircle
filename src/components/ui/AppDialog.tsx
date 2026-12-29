// HobbyCircle — Custom AppDialog & Notification System
// Replaces default native Alert.alert() with a premium, accessible dark-mode UI.
// Features:
// - Near-black #141618 surface with subtle #2C2F33 border and #090A0B backdrop
// - Type-specific badges: success (emerald), error (crimson), warning (amber), info/confirm (neutral)
// - One-button acknowledgements & two-button confirmations with destructive styling
// - Asynchronous loading states, keyboard/safe area support, and Android hardware back handling
// - Imperative API (AppDialog.show, AppDialog.confirm, AppAlert.alert) and React hook (useAppDialog)

import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
  createContext,
  useContext,
  type ReactNode,
} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TouchableWithoutFeedback,
  Animated,
  ActivityIndicator,
  BackHandler,
  Dimensions,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily, FontSize, Radii, Spacing } from '../../theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export type AppDialogType = 'success' | 'error' | 'warning' | 'info' | 'confirm';

export interface AppDialogButton {
  text: string;
  onPress?: () => void | Promise<any>;
  style?: 'default' | 'cancel' | 'destructive';
}

export interface AppDialogConfig {
  id?: string;
  type?: AppDialogType;
  title: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  isDestructive?: boolean;
  onConfirm?: () => void | Promise<any>;
  onCancel?: () => void;
  buttons?: AppDialogButton[];
  dismissable?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
}

export interface AppConfirmOptions {
  title: string;
  message?: string;
  confirmText?: string;
  confirmLabel?: string;
  cancelText?: string;
  cancelLabel?: string;
  isDestructive?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  onConfirm?: () => void | Promise<any>;
  onCancel?: () => void;
}

export interface AppDialogSimpleOptions {
  title: string;
  message?: string;
  onOk?: () => void;
  buttonText?: string;
  confirmText?: string;
  confirmLabel?: string;
  onConfirm?: () => void;
}

// ---------------------------------------------------------------------------
// Singleton Listener for Imperative Dispatch
// ---------------------------------------------------------------------------
type DialogListener = (config: AppDialogConfig | null) => void;
let globalDialogListener: DialogListener | null = null;

export class AppDialog {
  /**
   * Display a custom dialog with full configuration.
   */
  static show(config: AppDialogConfig): void {
    if (globalDialogListener) {
      globalDialogListener(config);
    } else {
      console.warn('[AppDialog] Provider not mounted. Dialog will not display:', config.title);
    }
  }

  /**
   * Show a success dialog with a single acknowledgement button.
   */
  static success(
    titleOrOptions: string | AppDialogSimpleOptions,
    message?: string,
    onOk?: () => void,
    buttonText: string = 'Got it'
  ): void {
    if (typeof titleOrOptions === 'object') {
      this.show({
        type: 'success',
        title: titleOrOptions.title,
        message: titleOrOptions.message,
        confirmText: titleOrOptions.confirmText || titleOrOptions.confirmLabel || titleOrOptions.buttonText || 'Got it',
        onConfirm: titleOrOptions.onConfirm || titleOrOptions.onOk,
      });
      return;
    }
    this.show({
      type: 'success',
      title: titleOrOptions,
      message,
      confirmText: buttonText,
      onConfirm: onOk,
    });
  }

  /**
   * Show an error dialog with a single acknowledgement button.
   */
  static error(
    titleOrOptions: string | AppDialogSimpleOptions,
    message?: string,
    onOk?: () => void,
    buttonText: string = 'Got it'
  ): void {
    if (typeof titleOrOptions === 'object') {
      this.show({
        type: 'error',
        title: titleOrOptions.title,
        message: titleOrOptions.message,
        confirmText: titleOrOptions.confirmText || titleOrOptions.confirmLabel || titleOrOptions.buttonText || 'Got it',
        onConfirm: titleOrOptions.onConfirm || titleOrOptions.onOk,
      });
      return;
    }
    this.show({
      type: 'error',
      title: titleOrOptions,
      message,
      confirmText: buttonText,
      onConfirm: onOk,
    });
  }

  /**
   * Show a warning dialog with a single acknowledgement button.
   */
  static warning(
    titleOrOptions: string | AppDialogSimpleOptions,
    message?: string,
    onOk?: () => void,
    buttonText: string = 'Got it'
  ): void {
    if (typeof titleOrOptions === 'object') {
      this.show({
        type: 'warning',
        title: titleOrOptions.title,
        message: titleOrOptions.message,
        confirmText: titleOrOptions.confirmText || titleOrOptions.confirmLabel || titleOrOptions.buttonText || 'Got it',
        onConfirm: titleOrOptions.onConfirm || titleOrOptions.onOk,
      });
      return;
    }
    this.show({
      type: 'warning',
      title: titleOrOptions,
      message,
      confirmText: buttonText,
      onConfirm: onOk,
    });
  }

  /**
   * Show an informational dialog with a single acknowledgement button.
   */
  static info(
    titleOrOptions: string | AppDialogSimpleOptions,
    message?: string,
    onOk?: () => void,
    buttonText: string = 'Got it'
  ): void {
    if (typeof titleOrOptions === 'object') {
      this.show({
        type: 'info',
        title: titleOrOptions.title,
        message: titleOrOptions.message,
        confirmText: titleOrOptions.confirmText || titleOrOptions.confirmLabel || titleOrOptions.buttonText || 'Got it',
        onConfirm: titleOrOptions.onConfirm || titleOrOptions.onOk,
      });
      return;
    }
    this.show({
      type: 'info',
      title: titleOrOptions,
      message,
      confirmText: buttonText,
      onConfirm: onOk,
    });
  }

  /**
   * Prompt the user for confirmation. Returns a Promise<boolean>.
   */
  static confirm(options: AppConfirmOptions): Promise<boolean> {
    return new Promise((resolve) => {
      this.show({
        type: 'confirm',
        title: options.title,
        message: options.message,
        confirmText: options.confirmText || options.confirmLabel || 'Confirm',
        cancelText: options.cancelText || options.cancelLabel || 'Cancel',
        isDestructive: options.isDestructive,
        icon: options.icon,
        onConfirm: async () => {
          if (options.onConfirm) {
            await options.onConfirm();
          }
          resolve(true);
        },
        onCancel: () => {
          options.onCancel?.();
          resolve(false);
        },
      });
    });
  }

  /**
   * Drop-in replacement for React Native's native Alert.alert().
   */
  static alert(
    title: string,
    message?: string,
    buttons?: AppDialogButton[],
    options?: { cancelable?: boolean; onDismiss?: () => void }
  ): void {
    // If no buttons, default to a single acknowledgement
    if (!buttons || buttons.length === 0) {
      let inferredType: AppDialogType = 'info';
      const lower = (title + ' ' + (message || '')).toLowerCase();
      if (lower.includes('success') || lower.includes('joined') || lower.includes('sent')) {
        inferredType = 'success';
      } else if (lower.includes('error') || lower.includes('failed') || lower.includes('unable')) {
        inferredType = 'error';
      } else if (lower.includes('warning') || lower.includes('notice') || lower.includes('limit')) {
        inferredType = 'warning';
      }

      this.show({
        type: inferredType,
        title,
        message,
        confirmText: 'Got it',
        dismissable: options?.cancelable ?? true,
        onCancel: options?.onDismiss,
      });
      return;
    }

    // Single button
    if (buttons.length === 1) {
      const btn = buttons[0];
      let inferredType: AppDialogType = 'info';
      const lower = (title + ' ' + (message || '')).toLowerCase();
      if (lower.includes('success') || lower.includes('joined') || lower.includes('sent')) {
        inferredType = 'success';
      } else if (lower.includes('error') || lower.includes('failed') || lower.includes('unable')) {
        inferredType = 'error';
      } else if (lower.includes('warning') || lower.includes('notice') || lower.includes('limit')) {
        inferredType = 'warning';
      }

      this.show({
        type: inferredType,
        title,
        message,
        confirmText: btn.text || 'Got it',
        onConfirm: btn.onPress,
        dismissable: options?.cancelable ?? true,
        onCancel: options?.onDismiss,
      });
      return;
    }

    // Two buttons: confirmation flow
    if (buttons.length === 2) {
      const cancelBtn = buttons.find((b) => b.style === 'cancel') || buttons[0];
      const actionBtn = buttons.find((b) => b !== cancelBtn) || buttons[1];

      const isDestructive =
        actionBtn.style === 'destructive' ||
        /delete|remove|leave|withdraw|block|report|cancel/i.test(actionBtn.text || '');

      this.show({
        type: 'confirm',
        title,
        message,
        cancelText: cancelBtn.text || 'Cancel',
        confirmText: actionBtn.text || 'Confirm',
        isDestructive,
        onCancel: cancelBtn.onPress || options?.onDismiss,
        onConfirm: actionBtn.onPress,
        dismissable: options?.cancelable ?? true,
      });
      return;
    }

    // 3 or more buttons: pass raw buttons array
    this.show({
      type: 'confirm',
      title,
      message,
      buttons,
      dismissable: options?.cancelable ?? true,
      onCancel: options?.onDismiss,
    });
  }

  /**
   * Immediately hide the current active dialog.
   */
  static hide(): void {
    if (globalDialogListener) {
      globalDialogListener(null);
    }
  }
}

/**
 * Drop-in alert object conforming to Alert.alert() call signature.
 */
export const AppAlert = {
  alert: AppDialog.alert.bind(AppDialog),
};

// ---------------------------------------------------------------------------
// React Context
// ---------------------------------------------------------------------------
interface AppDialogContextValue {
  showDialog: (config: AppDialogConfig) => void;
  confirm: (options: AppConfirmOptions) => Promise<boolean>;
  hideDialog: () => void;
}

const AppDialogContext = createContext<AppDialogContextValue>({
  showDialog: () => {},
  confirm: async () => false,
  hideDialog: () => {},
});

export function useAppDialog(): AppDialogContextValue {
  return useContext(AppDialogContext);
}

// ---------------------------------------------------------------------------
// Provider & Dialog View Implementation
// ---------------------------------------------------------------------------
export function AppDialogProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<AppDialogConfig | null>(null);
  const [isActionLoading, setIsActionLoading] = useState(false);

  // Animated values for smooth scale and opacity entrance/exit
  const animValue = useRef(new Animated.Value(0)).current;

  // Mount singleton bridge
  useEffect(() => {
    globalDialogListener = (nextConfig) => {
      if (nextConfig) {
        setIsActionLoading(false);
        setConfig(nextConfig);
      } else {
        closeWithAnimation();
      }
    };

    return () => {
      globalDialogListener = null;
    };
  }, []);

  const openAnimation = useCallback(() => {
    animValue.setValue(0);
    Animated.spring(animValue, {
      toValue: 1,
      tension: 70,
      friction: 9,
      useNativeDriver: true,
    }).start();
  }, [animValue]);

  const closeWithAnimation = useCallback(
    (onComplete?: () => void) => {
      Animated.timing(animValue, {
        toValue: 0,
        duration: 130,
        useNativeDriver: true,
      }).start(() => {
        setConfig(null);
        setIsActionLoading(false);
        if (onComplete) onComplete();
      });
    },
    [animValue]
  );

  useEffect(() => {
    if (config) {
      openAnimation();
    }
  }, [config, openAnimation]);

  // Android hardware back button handler
  useEffect(() => {
    if (!config) return;

    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (isActionLoading) return true; // block back press while async operation runs
      if (config.dismissable !== false) {
        handleCancel();
        return true;
      }
      return true;
    });

    return () => backHandler.remove();
  }, [config, isActionLoading]);

  const handleCancel = () => {
    if (isActionLoading) return;
    const onCancelCb = config?.onCancel;
    closeWithAnimation(() => {
      if (onCancelCb) onCancelCb();
    });
  };

  const handleConfirm = async () => {
    if (isActionLoading || !config) return;
    if (config.onConfirm) {
      try {
        const result = config.onConfirm();
        if (result instanceof Promise) {
          setIsActionLoading(true);
          await result;
        }
        closeWithAnimation();
      } catch (err) {
        setIsActionLoading(false);
        console.warn('[AppDialog] Error in onConfirm handler:', err);
      }
    } else {
      closeWithAnimation();
    }
  };

  const handleCustomButtonPress = async (btn: AppDialogButton) => {
    if (isActionLoading) return;
    if (btn.onPress) {
      try {
        const result = btn.onPress();
        if (result instanceof Promise) {
          setIsActionLoading(true);
          await result;
        }
        closeWithAnimation();
      } catch (err) {
        setIsActionLoading(false);
        console.warn('[AppDialog] Error in button handler:', err);
      }
    } else {
      closeWithAnimation();
    }
  };

  const backdropOpacity = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  const cardScale = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0.92, 1],
  });

  const cardOpacity = animValue.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, 0.8, 1],
  });

  // Determine badge styling and icon based on dialog type
  const dialogType: AppDialogType = config?.type || 'info';
  const isDestructive = config?.isDestructive ?? false;

  const renderBadge = () => {
    if (config?.icon) {
      return (
        <View style={[styles.iconCircle, styles.infoBadgeCircle]}>
          <Ionicons name={config.icon} size={24} color="#FFFFFF" />
        </View>
      );
    }

    switch (dialogType) {
      case 'success':
        return (
          <View style={[styles.iconCircle, styles.successBadgeCircle]}>
            <Ionicons name="checkmark-sharp" size={24} color="#22C55E" />
          </View>
        );
      case 'error':
        return (
          <View style={[styles.iconCircle, styles.errorBadgeCircle]}>
            <Ionicons name="alert-circle" size={26} color="#EF4444" />
          </View>
        );
      case 'warning':
        return (
          <View style={[styles.iconCircle, styles.warningBadgeCircle]}>
            <Ionicons name="warning" size={24} color="#F59E0B" />
          </View>
        );
      case 'confirm':
        if (isDestructive) {
          return (
            <View style={[styles.iconCircle, styles.errorBadgeCircle]}>
              <Ionicons name="trash-outline" size={22} color="#EF4444" />
            </View>
          );
        }
        return (
          <View style={[styles.iconCircle, styles.confirmBadgeCircle]}>
            <Ionicons name="help-circle-outline" size={26} color="#F5F5F5" />
          </View>
        );
      case 'info':
      default:
        return (
          <View style={[styles.iconCircle, styles.infoBadgeCircle]}>
            <Ionicons name="information-circle-outline" size={26} color="#A5A9AF" />
          </View>
        );
    }
  };

  const showTwoButtons = dialogType === 'confirm' || (config?.cancelText && config?.confirmText);

  return (
    <AppDialogContext.Provider
      value={{
        showDialog: AppDialog.show.bind(AppDialog),
        confirm: AppDialog.confirm.bind(AppDialog),
        hideDialog: AppDialog.hide.bind(AppDialog),
      }}
    >
      {children}

      <Modal
        visible={config !== null}
        transparent
        statusBarTranslucent
        animationType="none"
        onRequestClose={handleCancel}
      >
        <SafeAreaView style={styles.modalBackdropContainer}>
          {/* Dimmed backdrop */}
          <TouchableWithoutFeedback
            onPress={() => {
              if (config?.dismissable !== false) {
                handleCancel();
              }
            }}
          >
            <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]} />
          </TouchableWithoutFeedback>

          {/* Centered Dialog Card */}
          <Animated.View
            style={[
              styles.dialogCard,
              {
                opacity: cardOpacity,
                transform: [{ scale: cardScale }],
              },
            ]}
            accessibilityRole="alert"
          >
            {renderBadge()}

            <Text style={styles.dialogTitle}>{config?.title}</Text>

            {config?.message ? (
              <Text style={styles.dialogMessage}>{config.message}</Text>
            ) : null}

            {/* Custom Buttons Array (3+ buttons) */}
            {config?.buttons && config.buttons.length > 2 ? (
              <View style={styles.multiButtonsCol}>
                {config.buttons.map((btn, index) => {
                  const isCancel = btn.style === 'cancel';
                  const isBtnDestructive = btn.style === 'destructive';
                  return (
                    <TouchableOpacity
                      key={index}
                      style={[
                        styles.multiBtn,
                        isCancel && styles.cancelBtn,
                        isBtnDestructive && styles.destructiveBtn,
                        !isCancel && !isBtnDestructive && styles.primaryBtn,
                      ]}
                      activeOpacity={0.88}
                      onPress={() => handleCustomButtonPress(btn)}
                      disabled={isActionLoading}
                    >
                      <Text
                        style={[
                          styles.buttonText,
                          isCancel && styles.cancelBtnText,
                          isBtnDestructive && styles.destructiveBtnText,
                          !isCancel && !isBtnDestructive && styles.primaryBtnText,
                        ]}
                      >
                        {btn.text}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : showTwoButtons ? (
              /* Two-button confirmation layout */
              <View style={styles.twoButtonsRow}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  activeOpacity={0.85}
                  onPress={handleCancel}
                  disabled={isActionLoading}
                  accessibilityRole="button"
                  accessibilityLabel={config?.cancelText || 'Cancel'}
                >
                  <Text style={styles.cancelBtnText}>{config?.cancelText || 'Cancel'}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.primaryBtn,
                    isDestructive ? styles.destructiveBtn : styles.confirmPrimaryBtn,
                  ]}
                  activeOpacity={0.88}
                  onPress={handleConfirm}
                  disabled={isActionLoading}
                  accessibilityRole="button"
                  accessibilityLabel={config?.confirmText || 'Confirm'}
                >
                  {isActionLoading ? (
                    <ActivityIndicator
                      size="small"
                      color={isDestructive ? '#FFFFFF' : '#0B0C0E'}
                    />
                  ) : (
                    <Text
                      style={[
                        styles.buttonText,
                        isDestructive ? styles.destructiveBtnText : styles.primaryBtnText,
                      ]}
                    >
                      {config?.confirmText || 'Confirm'}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            ) : (
              /* Single acknowledgement button layout */
              <View style={styles.singleButtonContainer}>
                <TouchableOpacity
                  style={styles.singlePrimaryBtn}
                  activeOpacity={0.88}
                  onPress={handleConfirm}
                  disabled={isActionLoading}
                  accessibilityRole="button"
                  accessibilityLabel={config?.confirmText || 'Got it'}
                >
                  {isActionLoading ? (
                    <ActivityIndicator size="small" color="#0B0C0E" />
                  ) : (
                    <Text style={styles.primaryBtnText}>{config?.confirmText || 'Got it'}</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </Animated.View>
        </SafeAreaView>
      </Modal>
    </AppDialogContext.Provider>
  );
}

// ---------------------------------------------------------------------------
// Styles matching HobbyCircle Premium Dark Aesthetic
// ---------------------------------------------------------------------------
const styles = StyleSheet.create({
  modalBackdropContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.78)',
  },
  dialogCard: {
    width: Math.min(SCREEN_WIDTH - 48, 360),
    backgroundColor: '#101722', // Modal surface
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(180, 205, 235, 0.14)', // Silver-blue edge reflection
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 20,
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.6,
    shadowRadius: 20,
    elevation: 24,
    zIndex: 9999,
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  successBadgeCircle: {
    backgroundColor: '#10241A',
    borderWidth: 1,
    borderColor: '#1D4430',
  },
  errorBadgeCircle: {
    backgroundColor: '#291414',
    borderWidth: 1,
    borderColor: '#4A2020',
  },
  warningBadgeCircle: {
    backgroundColor: '#2A1E0E',
    borderWidth: 1,
    borderColor: '#4E3615',
  },
  infoBadgeCircle: {
    backgroundColor: '#1B1E22',
    borderWidth: 1,
    borderColor: '#2C3138',
  },
  confirmBadgeCircle: {
    backgroundColor: '#1B1E22',
    borderWidth: 1,
    borderColor: '#2C3138',
  },
  dialogTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  dialogMessage: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: '#C0C5CC', // Secondary text
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 8,
  },
  singleButtonContainer: {
    width: '100%',
    marginTop: 22,
  },
  singlePrimaryBtn: {
    width: '100%',
    height: 46,
    borderRadius: 12,
    backgroundColor: '#FFFFFF', // Neutral high-contrast white
    alignItems: 'center',
    justifyContent: 'center',
  },
  twoButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    marginTop: 22,
  },
  cancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#141C28', // Elevated glass card
    borderWidth: 1,
    borderColor: 'rgba(180, 205, 235, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: '#FFFFFF',
  },
  primaryBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmPrimaryBtn: {
    backgroundColor: '#FFFFFF', // Neutral high-contrast white
  },
  destructiveBtn: {
    backgroundColor: '#EF4444', // Controlled red
  },
  buttonText: {
    fontSize: 14,
    fontFamily: FontFamily.semiBold,
  },
  primaryBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: '#050505', // High contrast dark text on bright olive
  },
  destructiveBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  multiButtonsCol: {
    width: '100%',
    marginTop: 18,
    gap: 8,
  },
  multiBtn: {
    width: '100%',
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
