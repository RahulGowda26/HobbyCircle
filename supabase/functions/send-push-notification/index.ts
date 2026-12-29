// Supabase Edge Function: send-push-notification
// Dispatches remote push notifications via Expo Push Service
// Triggered by trusted server events (database webhooks) or authenticated service calls.

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0';

interface PushPayload {
  to: string;
  sound: 'default';
  title: string;
  body: string;
  data?: Record<string, any>;
  badge?: number;
}

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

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

serve(async (req: Request) => {
  // 1. Only allow POST
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    // 2. Authenticate the caller
    // Must be invoked with service-role key or verified webhook secret to prevent untrusted clients from forging pushes
    const authHeader = req.headers.get('Authorization');
    const webhookSecret = req.headers.get('x-webhook-secret');
    const expectedSecret = Deno.env.get('WEBHOOK_SECRET');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    const isAuthorized =
      Boolean(serviceRoleKey && authHeader && timingSafeEqualStr(authHeader, `Bearer ${serviceRoleKey}`)) ||
      Boolean(expectedSecret && webhookSecret && timingSafeEqualStr(webhookSecret, expectedSecret));

    if (!isAuthorized) {
      return new Response(JSON.stringify({ error: 'Unauthorized push invocation' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();

    // 3. Resolve event type and extract recipient and content
    // Supports:
    // A) Database webhook from public.messages (chat messages)
    // B) Database webhook from public.notifications (social notifications)
    // C) Direct server dispatch event
    let recipientId: string | null = null;
    let pushTitle = 'HobbyCircle';
    let pushBody = 'You have a new update';
    let pushData: Record<string, any> = {};

    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const supabase = createClient(supabaseUrl, serviceRoleKey || '');

    if (body.table === 'messages' && body.record) {
      // Chat message event from database webhook
      const msg = body.record;
      recipientId = msg.receiver_id;

      // Resolve sender name securely
      let senderName = 'New message';
      if (msg.sender_id) {
        const { data: senderProfile } = await supabase
          .from('profiles')
          .select('first_name')
          .eq('id', msg.sender_id)
          .maybeSingle();
        if (senderProfile?.first_name) {
          senderName = senderProfile.first_name;
        }
      }

      pushTitle = senderName;
      pushBody =
        msg.content && msg.content.length > 80
          ? msg.content.substring(0, 77) + '...'
          : msg.content || 'Sent you a message';

      pushData = {
        type: 'chat_message',
        connectionId: msg.connection_id,
        conversationId: msg.connection_id,
        senderId: msg.sender_id,
      };
    } else if (body.table === 'notifications' && body.record) {
      // Social/activity notification event from database webhook
      const notif = body.record;
      recipientId = notif.user_id;
      pushTitle = notif.title || 'HobbyCircle';
      pushBody = notif.body || 'New notification';
      pushData = {
        type: notif.type || 'notification',
        notificationId: notif.id,
        activityId: notif.activity_id || undefined,
        actorId: notif.actor_id || undefined,
      };
    } else if (body.recipient_id && body.title && body.body) {
      // Direct server event
      recipientId = body.recipient_id;
      pushTitle = body.title;
      pushBody = body.body;
      pushData = body.data || {};
    } else {
      return new Response(JSON.stringify({ error: 'Invalid notification event format' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (!recipientId) {
      return new Response(JSON.stringify({ error: 'Recipient ID could not be resolved' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 4. Retrieve push tokens for recipient using service role
    const { data: tokens, error: tokensError } = await supabase
      .from('user_push_tokens')
      .select('id, push_token, platform')
      .eq('user_id', recipientId);

    if (tokensError || !tokens || tokens.length === 0) {
      return new Response(
        JSON.stringify({ message: 'No registered push tokens for recipient', sent: 0 }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }

    // 5. Construct Expo push messages
    const pushMessages: PushPayload[] = [];
    const tokenToIdMap = new Map<string, string>();

    for (const t of tokens) {
      if (t.push_token) {
        pushMessages.push({
          to: t.push_token,
          sound: 'default',
          title: pushTitle,
          body: pushBody,
          data: pushData,
        });
        tokenToIdMap.set(t.push_token, t.id);
      }
    }

    if (pushMessages.length === 0) {
      return new Response(JSON.stringify({ message: 'No valid tokens to send', sent: 0 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 6. Send to Expo Push API
    const expoAccessToken = Deno.env.get('EXPO_ACCESS_TOKEN');
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'Accept-Encoding': 'gzip, deflate',
    };
    if (expoAccessToken) {
      headers['Authorization'] = `Bearer ${expoAccessToken}`;
    }

    const expoRes = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify(pushMessages),
    });

    const expoResult = await expoRes.json();

    // 7. Cleanup invalid/unregistered device tokens
    const staleTokenIds: string[] = [];
    if (expoResult.data && Array.isArray(expoResult.data)) {
      expoResult.data.forEach((ticket: any, index: number) => {
        if (ticket.status === 'error') {
          const errorCode = ticket.details?.error;
          if (errorCode === 'DeviceNotRegistered') {
            const failedToken = pushMessages[index]?.to;
            const tokenId = failedToken ? tokenToIdMap.get(failedToken) : null;
            if (tokenId) {
              staleTokenIds.push(tokenId);
            }
          }
        }
      });
    }

    if (staleTokenIds.length > 0) {
      await supabase.from('user_push_tokens').delete().in('id', staleTokenIds);
    }

    return new Response(
      JSON.stringify({
        success: true,
        sent: pushMessages.length,
        stale_tokens_removed: staleTokenIds.length,
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message || 'Push dispatch failed' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});
