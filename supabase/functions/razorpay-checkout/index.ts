// Supabase Edge Function: razorpay-checkout
// Handles server-side Razorpay LIVE order creation, hosted checkout view,
// and HMAC-SHA256 signature verification.
// Secrets (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) remain strictly server-side.

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function timingSafeEqualStr(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const aBytes = enc.encode(a);
  const bBytes = enc.encode(b);
  if (aBytes.length !== bBytes.length) return false;
  let diff = 0;
  for (let i = 0; i < aBytes.length; i++) {
    diff |= aBytes[i] ^ bBytes[i];
  }
  return diff === 0;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function verifyHmacSha256(secret: string, message: string, signature: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signatureBytes = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  const hexHash = Array.from(new Uint8Array(signatureBytes))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  return timingSafeEqualStr(hexHash.toLowerCase(), signature.toLowerCase());
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const url = new URL(req.url);

  // ---------------------------------------------------------------------------
  // 1. GET: SERVE SECURE RAZORPAY HOSTED CHECKOUT PAGE (In-App Browser Flow)
  // ---------------------------------------------------------------------------
  if (req.method === 'GET') {
    const orderId = url.searchParams.get('order_id') || '';
    const rawAmount = Number(url.searchParams.get('amount') || '0');
    const currency = url.searchParams.get('currency') === 'INR' ? 'INR' : 'INR';
    const name = url.searchParams.get('name') || 'FORAY';
    const description = url.searchParams.get('description') || 'Turf Court Reservation';
    const keyId = Deno.env.get('RAZORPAY_KEY_ID') || '';

    if (
      !orderId ||
      !/^[a-zA-Z0-9_]{6,64}$/.test(orderId) ||
      !keyId ||
      !Number.isFinite(rawAmount) ||
      rawAmount <= 0
    ) {
      return new Response('Invalid or missing parameters for Razorpay checkout.', {
        status: 400,
        headers: { 'Content-Type': 'text/plain' },
      });
    }

    const safeDescHtml = escapeHtml(description.slice(0, 120));
    const checkoutConfigJson = JSON.stringify({
      key: keyId,
      amount: String(Math.round(rawAmount)),
      currency,
      name: name.slice(0, 80),
      description: description.slice(0, 120),
      order_id: orderId,
    });

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>HobbyCircle — Razorpay Secure Checkout</title>
  <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background-color: #0F172A;
      color: #F8FAFC;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      text-align: center;
      padding: 20px;
    }
    .card {
      background: #1E293B;
      border: 1px solid #334155;
      border-radius: 20px;
      padding: 36px 24px;
      max-width: 420px;
      width: 100%;
      box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5);
    }
    .badge {
      display: inline-block;
      background: #7C3AED;
      color: #FFFFFF;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 1px;
      padding: 4px 10px;
      border-radius: 12px;
      margin-bottom: 16px;
    }
    .logo {
      font-size: 24px;
      font-weight: 800;
      color: #FFFFFF;
      margin-bottom: 8px;
    }
    .desc {
      color: #94A3B8;
      font-size: 14px;
      margin-bottom: 24px;
    }
    .amount {
      font-size: 32px;
      font-weight: 800;
      color: #10B981;
      margin-bottom: 24px;
    }
    .btn {
      background: #7C3AED;
      color: white;
      border: none;
      padding: 15px 24px;
      font-size: 16px;
      font-weight: 700;
      border-radius: 12px;
      cursor: pointer;
      width: 100%;
      transition: background 0.2s;
    }
    .btn:hover { background: #6D28D9; }
    .cancel-link {
      display: block;
      margin-top: 18px;
      color: #64748B;
      font-size: 14px;
      text-decoration: none;
      cursor: pointer;
    }
    .spinner {
      border: 3px solid rgba(255, 255, 255, 0.1);
      width: 36px;
      height: 36px;
      border-radius: 50%;
      border-left-color: #7C3AED;
      animation: spin 1s linear infinite;
      margin: 20px auto;
    }
    @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">SECURE RAZORPAY CHECKOUT</div>
    <div class="logo">FORAY</div>
    <div class="desc">${safeDescHtml}</div>
    <div class="amount">₹${(Math.round(rawAmount) / 100).toFixed(0)}</div>
    <div class="spinner" id="spinner"></div>
    <button class="btn" id="payBtn" style="display:none;" onclick="openCheckout()">Pay Now with Razorpay</button>
    <a class="cancel-link" onclick="cancelPayment()">Cancel and return to app</a>
  </div>

  <script>
    var CHECKOUT_CONFIG = ${checkoutConfigJson};
    function cancelPayment() {
      window.location.href = "hobbicircle://payment-callback?status=cancelled&order_id=" + encodeURIComponent(CHECKOUT_CONFIG.order_id);
    }

    function openCheckout() {
      var options = {
        "key": CHECKOUT_CONFIG.key,
        "amount": CHECKOUT_CONFIG.amount,
        "currency": CHECKOUT_CONFIG.currency,
        "name": CHECKOUT_CONFIG.name,
        "description": CHECKOUT_CONFIG.description,
        "order_id": CHECKOUT_CONFIG.order_id,
        "handler": function (response) {
          document.getElementById('spinner').style.display = 'block';
          document.getElementById('payBtn').style.display = 'none';
          var redirectUrl = "hobbicircle://payment-callback?razorpay_payment_id=" + encodeURIComponent(response.razorpay_payment_id) +
            "&razorpay_order_id=" + encodeURIComponent(response.razorpay_order_id) +
            "&razorpay_signature=" + encodeURIComponent(response.razorpay_signature) +
            "&status=successful";
          window.location.href = redirectUrl;
        },
        "modal": {
          "ondismiss": function() {
            cancelPayment();
          }
        },
        "theme": {
          "color": "#7C3AED"
        }
      };

      try {
        var rzp = new Razorpay(options);
        rzp.on('payment.failed', function (response) {
          var failUrl = "hobbicircle://payment-callback?status=failed&error_code=" +
            encodeURIComponent(response.error ? response.error.code : 'UNKNOWN') +
            "&error_desc=" + encodeURIComponent(response.error ? response.error.description : 'Payment Failed');
          window.location.href = failUrl;
        });
        rzp.open();
      } catch (err) {
        document.getElementById('spinner').style.display = 'none';
        document.getElementById('payBtn').style.display = 'block';
        alert('Could not open Razorpay checkout: ' + err.message);
      }
    }

    window.addEventListener('load', function() {
      setTimeout(openCheckout, 300);
    });
  </script>
</body>
</html>`;

    return new Response(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
      },
    });
  }

  // ---------------------------------------------------------------------------
  // 2. POST API: CREATE ORDER & VERIFY PAYMENT
  // ---------------------------------------------------------------------------
  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const supabaseAdmin = serviceRoleKey
      ? createClient(supabaseUrl, serviceRoleKey)
      : supabase;

    // Verify user identity from JWT
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized: Invalid or expired authentication session' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const keyId = Deno.env.get('RAZORPAY_KEY_ID');
    const keySecret = Deno.env.get('RAZORPAY_KEY_SECRET');

    const body = await req.json();
    const { action } = body;
    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const RZP_ORDER_RE = /^order_[A-Za-z0-9]{8,40}$/;
    const RZP_PAY_RE = /^pay_[A-Za-z0-9]{8,40}$/;

    // -------------------------------------------------------------------------
    // 2A. ACTION: CREATE ORDER (LIVE RAZORPAY)
    // -------------------------------------------------------------------------
    if (action === 'create_order') {
      const { holdId, benefitId } = body;
      if (!holdId || !UUID_RE.test(String(holdId))) {
        return new Response(JSON.stringify({ error: 'Valid holdId is required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (benefitId && !UUID_RE.test(String(benefitId))) {
        return new Response(JSON.stringify({ error: 'Invalid benefitId format' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Calculate server-authoritative amount via PostgreSQL RPC (verifies v_hold.user_id = auth.uid() & active hold)
      const { data: orderData, error: orderError } = await supabase.rpc('create_payment_order', {
        p_hold_id: holdId,
        p_benefit_id: benefitId || null,
      });

      if (orderError || !orderData) {
        return new Response(JSON.stringify({ error: 'Failed to create server-authoritative payment order' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const amountInPaise = Math.round(Number(orderData.amount) * 100);
      if (!Number.isFinite(amountInPaise) || amountInPaise <= 0) {
        return new Response(JSON.stringify({ error: 'Invalid computed order amount' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // If Razorpay keys are configured, create order via Razorpay LIVE API
      if (keyId && keySecret) {
        const rzpResponse = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}`,
          },
          body: JSON.stringify({
            amount: amountInPaise,
            currency: orderData.currency || 'INR',
            receipt: orderData.order_id,
            notes: {
              hold_id: holdId,
              benefit_id: benefitId || '',
              user_id: user.id,
              server_order_id: orderData.order_id,
            },
          }),
        });

        if (!rzpResponse.ok) {
          return new Response(JSON.stringify({ error: 'Razorpay order creation failed' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        const rzpOrder = await rzpResponse.json();

        // Record authoritative order-to-hold-to-user binding in DB
        const { error: regErr } = await supabaseAdmin.rpc('register_turf_payment_order', {
          p_hold_id: holdId,
          p_provider_order_id: rzpOrder.id,
          p_server_order_ref: orderData.order_id,
          p_expected_amount: Number(orderData.amount),
          p_currency: orderData.currency || 'INR',
          p_benefit_id: benefitId || null,
          p_user_id: user.id,
        });
        if (
          regErr &&
          regErr.code !== 'PGRST202' &&
          regErr.code !== '42883' &&
          !regErr.message?.includes('does not exist')
        ) {
          return new Response(JSON.stringify({ error: 'Unable to bind payment order to hold' }), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        const checkoutUrl = `${supabaseUrl}/functions/v1/razorpay-checkout?order_id=${encodeURIComponent(rzpOrder.id)}&key_id=${encodeURIComponent(keyId)}&amount=${amountInPaise}&currency=${encodeURIComponent(orderData.currency || 'INR')}&name=${encodeURIComponent('FORAY')}&description=${encodeURIComponent('Turf Court Reservation')}`;

        return new Response(
          JSON.stringify({
            success: true,
            orderId: rzpOrder.id,
            serverOrderId: orderData.order_id,
            amount: orderData.amount,
            amountInPaise: amountInPaise,
            currency: orderData.currency,
            keyId: keyId,
            checkoutUrl: checkoutUrl,
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      } else {
        return new Response(
          JSON.stringify({
            success: false,
            error: 'Razorpay merchant credentials are not configured on server.',
          }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // -------------------------------------------------------------------------
    // 2B. ACTION: VERIFY PAYMENT (HMAC-SHA256 + RAZORPAY ORDER BINDING + DB GATE)
    // -------------------------------------------------------------------------
    if (action === 'verify_payment') {
      const { holdId, orderId, paymentId, signature, benefitId } = body;

      if (
        !holdId ||
        !UUID_RE.test(String(holdId)) ||
        !orderId ||
        !RZP_ORDER_RE.test(String(orderId)) ||
        !paymentId ||
        !RZP_PAY_RE.test(String(paymentId)) ||
        !signature ||
        typeof signature !== 'string'
      ) {
        return new Response(JSON.stringify({ error: 'Invalid or missing payment verification parameters' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      if (benefitId && !UUID_RE.test(String(benefitId))) {
        return new Response(JSON.stringify({ error: 'Invalid benefitId format' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      if (!keyId || !keySecret || !serviceRoleKey) {
        return new Response(JSON.stringify({ error: 'Payment verification prerequisites are not configured on server' }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // 1. Constant-time HMAC-SHA256 signature verification
      const payload = `${orderId}|${paymentId}`;
      const isValid = await verifyHmacSha256(keySecret, payload, signature);
      if (!isValid) {
        return new Response(JSON.stringify({ error: 'Invalid payment cryptographic signature' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // 2. Verify hold ownership & active status explicitly before confirmation
      const { data: holdRow, error: holdErr } = await supabaseAdmin
        .from('turf_holds')
        .select('id, user_id, status, expires_at')
        .eq('id', holdId)
        .maybeSingle();

      if (holdErr || !holdRow) {
        return new Response(JSON.stringify({ error: 'Hold record not found' }), {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (holdRow.user_id !== user.id) {
        return new Response(JSON.stringify({ error: 'Unauthorized hold confirmation attempt' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // 3. Server-side Razorpay Order & Payment binding verification (blocks order/hold swap attacks)
      const rzpAuthHeader = `Basic ${btoa(`${keyId}:${keySecret}`)}`;
      const [orderFetchRes, payFetchRes] = await Promise.all([
        fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}`, {
          headers: { Authorization: rzpAuthHeader },
        }),
        fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
          headers: { Authorization: rzpAuthHeader },
        }),
      ]);

      if (!orderFetchRes.ok || !payFetchRes.ok) {
        return new Response(JSON.stringify({ error: 'Unable to verify order and payment state with Razorpay' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const [rzpOrder, rzpPayment] = await Promise.all([
        orderFetchRes.json(),
        payFetchRes.json(),
      ]);

      if (
        rzpOrder?.notes?.hold_id !== holdId ||
        rzpOrder?.notes?.user_id !== user.id ||
        (rzpOrder?.notes?.benefit_id || '') !== (benefitId || '')
      ) {
        return new Response(JSON.stringify({ error: 'Order metadata does not match hold or authenticated user' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      if (
        rzpPayment?.order_id !== orderId ||
        (rzpPayment?.status !== 'captured' && rzpPayment?.status !== 'authorized') ||
        Number(rzpPayment?.amount) !== Number(rzpOrder?.amount) ||
        (rzpPayment?.currency || 'INR') !== 'INR'
      ) {
        return new Response(JSON.stringify({ error: 'Razorpay payment status or amount mismatch' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // 4. Cross-check expected server price (even if hold timed out while payment completed)
      if (holdRow.status === 'active' || holdRow.status === 'expired') {
        const { data: orderRecord } = await supabaseAdmin
          .from('turf_payment_orders')
          .select('amount, currency, hold_id, user_id, benefit_id')
          .eq('provider_order_id', orderId)
          .maybeSingle();

        if (orderRecord) {
          if (
            orderRecord.hold_id !== holdId ||
            orderRecord.user_id !== user.id ||
            (orderRecord.benefit_id || '') !== (benefitId || '')
          ) {
            return new Response(JSON.stringify({ error: 'Stored payment order binding mismatch' }), {
              status: 403,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });
          }
          const expectedPaise = Math.round(Number(orderRecord.amount) * 100);
          if (Number(rzpPayment.amount) !== expectedPaise || rzpPayment.currency !== orderRecord.currency) {
            return new Response(JSON.stringify({ error: 'Paid amount does not match recorded booking order' }), {
              status: 400,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });
          }
        } else if (holdRow.status === 'active') {
          const { data: expectedOrder, error: expectedErr } = await supabase.rpc('create_payment_order', {
            p_hold_id: holdId,
            p_benefit_id: benefitId || null,
          });
          if (expectedErr || !expectedOrder) {
            return new Response(JSON.stringify({ error: 'Unable to validate server booking price' }), {
              status: 400,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });
          }
          const expectedPaise = Math.round(Number(expectedOrder.amount) * 100);
          if (Number(rzpPayment.amount) !== expectedPaise || rzpPayment.currency !== expectedOrder.currency) {
            return new Response(JSON.stringify({ error: 'Paid amount does not match server booking price' }), {
              status: 400,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });
          }
        }
      }

      // 5. Invoke privileged DB confirmation RPC with explicit authenticated user identity
      const { data: confirmData, error: confirmError } = await supabaseAdmin.rpc('verify_and_confirm_booking', {
        p_hold_id: holdId,
        p_order_id: orderId,
        p_payment_id: paymentId,
        p_signature: signature,
        p_benefit_id: benefitId || null,
        p_payment_provider: 'razorpay',
        p_user_id: user.id,
      });

      if (confirmError) {
        return new Response(JSON.stringify({ error: 'Booking confirmation failed' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      return new Response(
        JSON.stringify({
          success: true,
          booking: confirmData,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({ error: 'Unknown action' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
