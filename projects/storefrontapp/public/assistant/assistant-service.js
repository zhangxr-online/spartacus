/**
 * assistant-service.js
 *
 * Standalone Kyma A2A agent client for the assistant iframe.
 * Mirrors AgentService (agent.service.ts) in vanilla JS.
 *
 * Non-sensitive config (apiUrl, authUrl, skill) is read from URL params.
 * Credentials (clientId, clientSecret) are delivered via postMessage
 * 'assistant-config' from the parent widget — never exposed in the URL.
 *
 * Lifecycle:
 *   1. Script loads → reads URL params, sets up AssistantService with call/init/isReady
 *   2. Parent posts { type: 'assistant-config', clientId, clientSecret }
 *   3. assistant-frame.html calls AssistantService.init(cfg)
 *   4. AssistantService.isReady() returns true → sendStreaming() uses it directly
 *
 * Falls back to Angular postMessage delegation when apiUrl/authUrl are absent
 * or credentials have not yet been received (AssistantService is null or not ready).
 */
(() => {
  const params    = new URLSearchParams(location.search);
  const rawApiUrl = params.get('apiUrl') || '';
  const apiUrl    = rawApiUrl.endsWith('/') ? rawApiUrl.slice(0, -1) : rawApiUrl;
  const authUrl   = params.get('authUrl') || '';
  const skill     = params.get('skill')   || 'promotion-assistant';

  if (!apiUrl || !authUrl || /^https?:\/\/localhost/i.test(apiUrl)) {
    globalThis.AssistantService = null;
    return;
  }

  // ── Credentials (set via init(), not URL params) ────────────────────────────
  let clientId     = '';
  let clientSecret = '';

  function init(cfg) {
    clientId     = cfg.clientId     || '';
    clientSecret = cfg.clientSecret || '';
  }

  function isReady() {
    return !!(clientId && clientSecret);
  }

  // ── OAuth2 token cache ──────────────────────────────────────────────────────
  let cachedToken = null;
  const TOKEN_EXPIRY_BUFFER_MS = 60_000;

  async function getToken() {
    const now = Date.now();
    if (cachedToken && now < cachedToken.expiresAt - TOKEN_EXPIRY_BUFFER_MS) {
      return cachedToken.accessToken;
    }

    const res = await fetch(authUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({
        grant_type:    'client_credentials',
        token_format:  'bearer',
        client_id:     clientId,
        client_secret: clientSecret,
      }),
    });

    if (!res.ok) throw new Error(`Agent token fetch failed: ${res.status}`);

    const data = await res.json();
    cachedToken = {
      accessToken: data.access_token,
      expiresAt:   now + (data.expires_in ?? 3600) * 1000,
    };
    return cachedToken.accessToken;
  }

  // ── Agent call ──────────────────────────────────────────────────────────────

  /**
   * Send a message to the Kyma A2A agent.
   * @param {string} message
   * @param {string|null} contextId
   * @returns {Promise<{ reply: string, contextId: string }>}
   */
  async function call(message, contextId) {
    const token = await getToken();
    console.log('send request to agent:' + apiUrl)
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        method:  'message/send',
        id:      crypto.randomUUID(),
        params: {
          message: {
            messageId: crypto.randomUUID(),
            role:      'user',
            parts:     [{ kind: 'text', text: message }],
            metadata:  { skill },
            ...(contextId ? { contextId } : {}),
          },
        },
      }),
    });

    if (!res.ok) throw new Error(`Agent request failed: ${res.status}`);

    const data = await res.json();
    return {
      reply:     data.result?.artifacts?.[0]?.parts?.[0]?.text ?? '',
      contextId: data.result?.contextId ?? null,
    };
  }

  globalThis.AssistantService = { init, isReady, call };
})();
