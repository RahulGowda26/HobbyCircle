let nativeClipboard: any = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  nativeClipboard = require('expo-clipboard');
} catch {
  // Native module ExpoClipboard is not linked in this binary build
}

export const safeSetClipboardString = async (text: string): Promise<boolean> => {
  try {
    if (nativeClipboard && typeof nativeClipboard.setStringAsync === 'function') {
      await nativeClipboard.setStringAsync(text);
      return true;
    }
  } catch (e) {
    console.warn('[SafeClipboard] Could not copy text:', e);
  }
  return false;
};
