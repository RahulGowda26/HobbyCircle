// src/web/shims/razorpay.web.ts
// Web shim for react-native-razorpay so web builds bundle cleanly.

const RazorpayCheckoutWeb = {
  open: async (_options: Record<string, any>) => {
    throw new Error(
      'Native Razorpay checkout is available in the FORAY Android & iOS apps.'
    );
  },
  onExternalWalletSelection: (_cb: (data: any) => void) => {},
};

export default RazorpayCheckoutWeb;

