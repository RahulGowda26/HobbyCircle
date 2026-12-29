// KeyboardAwareContainer — Global reusable keyboard-aware scroll container
// Automatically adjusts scroll offset and bottom padding on Android & iOS
// so focused text inputs (display name, username, bio, comments) remain fully visible above the keyboard.

import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
  createContext,
  useContext,
} from 'react';
import {
  ScrollView,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  View,
  Dimensions,
  TextInput,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

interface KeyboardAwareContextType {
  registerInputFocus: (nodeOrOffset: number, additionalMargin?: number) => void;
  scrollViewRef: React.RefObject<ScrollView | null>;
}

const KeyboardAwareContext = createContext<KeyboardAwareContextType>({
  registerInputFocus: () => { },
  scrollViewRef: { current: null },
});

export const useKeyboardAware = () => useContext(KeyboardAwareContext);

interface KeyboardAwareContainerProps extends ScrollViewProps {
  children: React.ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  extraBottomPadding?: number;
  extraScrollHeight?: number;
  footer?: React.ReactNode;
  dismissKeyboardOnTap?: boolean;
}

export function KeyboardAwareContainer({
  children,
  contentContainerStyle,
  extraBottomPadding = 24,
  extraScrollHeight = 120,
  footer,
  dismissKeyboardOnTap = true,
  ...restProps
}: KeyboardAwareContainerProps) {
  const scrollViewRef = useRef<ScrollView | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const currentScrollY = useRef(0);
  const lastFocusRef = useRef<{ offset: number; margin: number } | null>(null);

  const scrollToInput = useCallback((inputYOffset: number, additionalMargin: number) => {
    if (!scrollViewRef.current) return;
    scrollViewRef.current.scrollTo({
      y: Math.max(0, inputYOffset - additionalMargin),
      animated: true,
    });
  }, []);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const onShow = (event: any) => {
      const height = event?.endCoordinates?.height || 260;
      setKeyboardHeight(height);

      const scrollFocusedIntoView = () => {
        const focusedInput = (TextInput as any).State?.currentlyFocusedInput?.();
        if (focusedInput && typeof focusedInput.measureInWindow === 'function' && scrollViewRef.current) {
          focusedInput.measureInWindow((_x: number, y: number, _w: number, h: number) => {
            const windowHeight = Dimensions.get('window').height;
            const keyboardTop = windowHeight - height;
            const inputBottom = y + h;
            const overlap = inputBottom - keyboardTop;
            if (overlap > -24) {
              const targetY = Math.max(0, currentScrollY.current + overlap + 28);
              scrollViewRef.current?.scrollTo({ y: targetY, animated: true });
            }
          });
          return;
        }
        if (lastFocusRef.current) {
          const { offset, margin } = lastFocusRef.current;
          scrollToInput(offset, margin);
        }
      };

      setTimeout(scrollFocusedIntoView, 100);
      setTimeout(scrollFocusedIntoView, 320);
    };

    const onHide = () => {
      setKeyboardHeight(0);
      lastFocusRef.current = null;
    };

    const showSub = Keyboard.addListener(showEvent, onShow);
    const hideSub = Keyboard.addListener(hideEvent, onHide);

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [scrollToInput]);

  const handleScroll = (event: any) => {
    currentScrollY.current = event.nativeEvent.contentOffset.y;
    restProps.onScroll?.(event);
  };

  /**
   * Scroll smoothly so the focused input is brought into comfortable view
   * above the keyboard with a configurable safety margin.
   */
  const registerInputFocus = useCallback(
    (inputYOffset: number, additionalMargin: number = extraScrollHeight) => {
      if (!scrollViewRef.current) return;
      lastFocusRef.current = { offset: inputYOffset, margin: additionalMargin };

      // Small delay on Android to let keyboard animation begin; keyboardDidShow
      // also re-scrolls once the final keyboard height is applied.
      setTimeout(
        () => {
          scrollToInput(inputYOffset, additionalMargin);
        },
        Platform.OS === 'android' ? 140 : 60
      );
    },
    [extraScrollHeight, scrollToInput]
  );

  const contextValue = useMemo(
    () => ({
      registerInputFocus,
      scrollViewRef,
    }),
    [registerInputFocus]
  );

  const baseBottomPadding = Math.max(
    extraBottomPadding,
    Number((contentContainerStyle as any)?.paddingBottom) || 0
  );
  const dynamicBottomInset =
    Platform.OS === 'android' && keyboardHeight > 0
      ? keyboardHeight + extraBottomPadding
      : baseBottomPadding;

  return (
    <KeyboardAwareContext.Provider value={contextValue}>
      <KeyboardAvoidingView
        style={[styles.outerContainer, { backgroundColor: '#000000' }]}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.flexOne}>
          <ScrollView
            ref={scrollViewRef}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            showsVerticalScrollIndicator={false}
            onScroll={handleScroll}
            onLayout={() => {
              if (keyboardHeight > 0 && lastFocusRef.current) {
                const { offset, margin } = lastFocusRef.current;
                scrollToInput(offset, margin);
              }
            }}
            onContentSizeChange={() => {
              if (keyboardHeight > 0 && lastFocusRef.current) {
                const { offset, margin } = lastFocusRef.current;
                scrollToInput(offset, margin);
              }
            }}
            scrollEventThrottle={16}
            {...restProps}
            contentContainerStyle={[
              styles.defaultContent,
              contentContainerStyle,
              { paddingBottom: dynamicBottomInset },
            ]}
          >
            {children}
            {Platform.OS === 'android' && keyboardHeight > 0 ? (
              <View style={{ height: 40 }} />
            ) : null}
          </ScrollView>
        </View>

        {footer && keyboardHeight === 0 ? (
          <View style={styles.footerContainer}>{footer}</View>
        ) : null}
      </KeyboardAvoidingView>
    </KeyboardAwareContext.Provider>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    flex: 1,
    backgroundColor: '#08090C',
  },
  flexOne: {
    flex: 1,
  },
  defaultContent: {
    flexGrow: 1,
  },
  footerContainer: {
    backgroundColor: '#08090C',
  },
});

