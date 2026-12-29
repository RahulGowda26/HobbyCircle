// HobbyCircle — Production Payment Provider Architecture
// Task 4B & Production Razorpay Payments:
// Server-side payment order generation, native Razorpay Checkout SDK,
// cryptographic HMAC-SHA256 signature verification, and atomic DB confirmation.

import RazorpayCheckout from 'react-native-razorpay';
import { supabase } from '../lib/supabase';

export interface PaymentOrderRequest {
  bookingReference: string;
  amount: number;
  currency: string;
  holdId?: string;
  benefitId?: string | null;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  metadata?: Record<string, any>;
}

export interface PaymentOrderResult {
  success: boolean;
  orderId: string;
  amount: number;
  currency: string;
  isSandbox: boolean;
  checkoutUrl?: string;
  keyId?: string;
  error?: string;
}

export interface PaymentVerificationRequest {
  orderId: string;
  paymentId?: string;
  signature?: string;
  holdId?: string;
  benefitId?: string | null;
  simulateFailure?: boolean;
}

export interface PaymentVerificationResult {
  success: boolean;
  paymentId: string;
  orderId: string;
  status: 'successful' | 'failed';
  provider: string;
  isSandbox: boolean;
  message: string;
  booking?: any;
  error?: string;
}

export interface PaymentRefundRequest {
  paymentId: string;
  amount: number;
  currency: string;
  reason?: string;
}

export interface PaymentRefundResult {
  success: boolean;
  refundId: string;
  amount: number;
  currency: string;
  status: 'refunded' | 'refund_pending';
  isSandbox: boolean;
  error?: string;
}

export interface IPaymentProvider {
  readonly providerName: string;
  readonly isSandbox: boolean;

  createOrder(request: PaymentOrderRequest): Promise<PaymentOrderResult>;
  openCheckout?(checkoutUrl: string): Promise<{
    success: boolean;
    paymentId?: string;
    orderId?: string;
    signature?: string;
    error?: string;
  }>;
  verifyPayment(request: PaymentVerificationRequest): Promise<PaymentVerificationResult>;
  refundPayment(request: PaymentRefundRequest): Promise<PaymentRefundResult>;
}

/**
 * RazorpayPaymentProvider
 * Production payment adapter for Indian turf bookings (UPI, Cards, Netbanking).
 * Connects directly to Supabase Edge Function 'razorpay-checkout' for
 * server-side order creation, in-app Razorpay checkout, and HMAC verification.
 */
export class RazorpayPaymentProvider implements IPaymentProvider {
  readonly providerName = 'razorpay';
  readonly isSandbox = false;

  private getMerchantKey(): string | undefined {
    return process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID;
  }

  async createOrder(request: PaymentOrderRequest): Promise<PaymentOrderResult> {
    try {
      if (request.holdId) {
        // Call Supabase Edge Function to create live Razorpay order
        const { data, error } = await supabase.functions.invoke('razorpay-checkout', {
          body: {
            action: 'create_order',
            holdId: request.holdId,
            benefitId: request.benefitId || null,
          },
        });

        if (error || !data || !data.success) {
          const errMsg = data?.error || error?.message || 'Failed to create Razorpay payment order';
          return {
            success: false,
            orderId: '',
            amount: request.amount,
            currency: request.currency || 'INR',
            isSandbox: false,
            error: errMsg,
          };
        }

        return {
          success: true,
          orderId: data.orderId,
          amount: data.amount,
          currency: data.currency,
          checkoutUrl: data.checkoutUrl,
          keyId: data.keyId,
          isSandbox: false,
        };
      }

      // Direct DB order creation fallback
      const { data: dbData, error: dbError } = await supabase.rpc('create_payment_order', {
        p_hold_id: request.holdId,
        p_benefit_id: request.benefitId || null,
      });

      if (dbError || !dbData) {
        return {
          success: false,
          orderId: '',
          amount: request.amount,
          currency: request.currency || 'INR',
          isSandbox: false,
          error: dbError?.message || 'Failed to initialize payment order with server.',
        };
      }

      return {
        success: true,
        orderId: dbData.order_id,
        amount: dbData.amount,
        currency: dbData.currency,
        isSandbox: false,
      };
    } catch (err: any) {
      return {
        success: false,
        orderId: '',
        amount: request.amount,
        currency: request.currency || 'INR',
        isSandbox: false,
        error: err?.message || 'Failed to initialize payment order with gateway.',
      };
    }
  }

  async openCheckout(checkoutUrl: string): Promise<{
    success: boolean;
    paymentId?: string;
    orderId?: string;
    signature?: string;
    error?: string;
  }> {
    try {
      // Parse payment params from the checkout URL that was returned by the edge function.
      // Format: .../razorpay-checkout?order_id=order_XXX&key_id=rzp_X_XXX&amount=90000&currency=INR&...
      const url = new URL(checkoutUrl);
      const orderId = url.searchParams.get('order_id') || '';
      const keyId = url.searchParams.get('key_id') || this.getMerchantKey() || '';
      const amount = url.searchParams.get('amount') || '0';
      const currency = url.searchParams.get('currency') || 'INR';
      const name = url.searchParams.get('name') || 'FORAY';
      const description = url.searchParams.get('description') || 'Turf Court Reservation';

      if (!orderId || !keyId) {
        return { success: false, error: 'Missing Razorpay order ID or merchant key. Please try again.' };
      }

      // Open native Razorpay checkout sheet with external wallet safety listener
      const checkoutPromise = RazorpayCheckout.open({
        description,
        currency,
        key: keyId,
        amount: parseInt(amount, 10),
        order_id: orderId,
        name,
        theme: { color: '#252A33' },
      });

      // Guard against external wallet redirects (Paytm/Mobikwik) hanging or failing without callback
      const externalWalletPromise = new Promise<never>((_, reject) => {
        if (typeof RazorpayCheckout.onExternalWalletSelection === 'function') {
          RazorpayCheckout.onExternalWalletSelection((walletData: any) => {
            const walletName = walletData?.name || 'External wallet';
            reject({
              code: 'external_wallet_selected',
              description: `${walletName} was selected. Third-party wallet app redirection is not supported in sandbox mode. Please use UPI QR, Card, or Netbanking.`,
            });
          });
        }
      });

      const data = await Promise.race([checkoutPromise, externalWalletPromise]);

      if (!data?.razorpay_payment_id || !data?.razorpay_signature) {
        return { success: false, error: 'Incomplete payment credentials returned from Razorpay.' };
      }

      return {
        success: true,
        paymentId: data.razorpay_payment_id,
        orderId: data.razorpay_order_id || orderId,
        signature: data.razorpay_signature,
      };
    } catch (err: any) {
      // Standardize cancellation / dismissal errors across platforms
      if (
        err?.code === 'payment_cancelled' ||
        err?.code === 0 ||
        err?.code === 2 ||
        err?.description?.toLowerCase().includes('cancel') ||
        err?.message?.toLowerCase().includes('cancel')
      ) {
        return { success: false, error: 'Payment was cancelled.' };
      }
      return { success: false, error: err?.description || err?.message || 'Payment could not be completed.' };
    }
  }

  async verifyPayment(request: PaymentVerificationRequest): Promise<PaymentVerificationResult> {
    if (!request.paymentId || !request.signature) {
      return {
        success: false,
        paymentId: request.paymentId || '',
        orderId: request.orderId,
        status: 'failed',
        provider: this.providerName,
        isSandbox: false,
        message: 'Missing gateway payment credentials or cryptographic signature.',
        error: 'Cryptographic payment verification failed.',
      };
    }

    try {
      // 1. Invoke Edge function for server-side HMAC signature verification and atomic database confirmation
      const { data, error } = await supabase.functions.invoke('razorpay-checkout', {
        body: {
          action: 'verify_payment',
          holdId: request.holdId,
          orderId: request.orderId,
          paymentId: request.paymentId,
          signature: request.signature,
          benefitId: request.benefitId || null,
        },
      });

      // Strict server-side verification: NEVER fall back to client RPC confirmation!
      // If server verification fails, the payment must be marked failed and hold released.
      if (error || !data || !data.success) {
        const failureMessage = data?.error || error?.message || 'Server-side cryptographic payment verification failed.';
        return {
          success: false,
          paymentId: request.paymentId,
          orderId: request.orderId,
          status: 'failed',
          provider: this.providerName,
          isSandbox: false,
          message: failureMessage,
          error: failureMessage,
        };
      }

      return {
        success: true,
        paymentId: request.paymentId,
        orderId: request.orderId,
        status: 'successful',
        provider: this.providerName,
        isSandbox: false,
        booking: data.booking,
        message: 'Payment verified and booking confirmed by server.',
      };
    } catch (err: any) {
      return {
        success: false,
        paymentId: request.paymentId || '',
        orderId: request.orderId,
        status: 'failed',
        provider: this.providerName,
        isSandbox: false,
        message: err?.message || 'Server verification failed',
        error: err?.message || 'Server verification failed',
      };
    }
  }

  async refundPayment(_request: PaymentRefundRequest): Promise<PaymentRefundResult> {
    throw new Error('Refunds must be initiated and verified server-side.');
  }
}

/**
 * SandboxPaymentProvider
 * Kept strictly for isolated test suites and development fixtures.
 */
export class SandboxPaymentProvider implements IPaymentProvider {
  readonly providerName = 'sandbox';
  readonly isSandbox = true;

  async createOrder(request: PaymentOrderRequest): Promise<PaymentOrderResult> {
    await new Promise((resolve) => setTimeout(resolve, 250));

    const randomSuffix = Math.random().toString(36).substring(2, 8).toUpperCase();
    const orderId = `order_sbx_${Date.now()}_${randomSuffix}`;

    return {
      success: true,
      orderId,
      amount: request.amount,
      currency: request.currency || 'INR',
      isSandbox: true,
    };
  }

  async verifyPayment(request: PaymentVerificationRequest): Promise<PaymentVerificationResult> {
    await new Promise((resolve) => setTimeout(resolve, 300));

    if (request.simulateFailure) {
      return {
        success: false,
        paymentId: `pay_sbx_failed_${Date.now()}`,
        orderId: request.orderId,
        status: 'failed',
        provider: this.providerName,
        isSandbox: true,
        message: 'Sandbox payment simulation declined as requested for testing.',
        error: 'Payment declined by test simulator',
      };
    }

    const randomSuffix = Math.random().toString(36).substring(2, 10).toLowerCase();
    const paymentId = request.paymentId || `pay_sbx_${Date.now()}_${randomSuffix}`;

    return {
      success: true,
      paymentId,
      orderId: request.orderId,
      status: 'successful',
      provider: this.providerName,
      isSandbox: true,
      message: 'Sandbox test payment successful. (Test simulation)',
    };
  }

  async refundPayment(request: PaymentRefundRequest): Promise<PaymentRefundResult> {
    await new Promise((resolve) => setTimeout(resolve, 200));

    const refundId = `ref_sbx_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    return {
      success: true,
      refundId,
      amount: request.amount,
      currency: request.currency,
      status: 'refunded',
      isSandbox: true,
    };
  }
}

/**
 * Active Payment Provider Factory
 * In production builds, defaults strictly to RazorpayPaymentProvider.
 */
export function getPaymentProvider(forceSandbox?: boolean): IPaymentProvider {
  if (forceSandbox && __DEV__) {
    return new SandboxPaymentProvider();
  }
  // Default strictly to production Razorpay provider in release builds
  return new RazorpayPaymentProvider();
}

export const activePaymentProvider: IPaymentProvider = {
  get providerName() {
    return getPaymentProvider().providerName;
  },
  get isSandbox() {
    return getPaymentProvider().isSandbox;
  },
  createOrder(request: PaymentOrderRequest) {
    return getPaymentProvider().createOrder(request);
  },
  openCheckout(checkoutUrl: string) {
    return getPaymentProvider().openCheckout?.(checkoutUrl) || Promise.resolve({ success: false, error: 'Checkout not supported' });
  },
  verifyPayment(request: PaymentVerificationRequest) {
    return getPaymentProvider().verifyPayment(request);
  },
  refundPayment(request: PaymentRefundRequest) {
    return getPaymentProvider().refundPayment(request);
  },
};
