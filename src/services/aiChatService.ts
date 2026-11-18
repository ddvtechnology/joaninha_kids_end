/**
 * Serviço de comunicação com o Gateway de IA (NVIDIA NIM / Termux)
 */

export interface ChatMessage {
  id?: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  created_at?: string;
  tools_used?: string[];
}

const STORAGE_KEY_SERVER_URL = 'joaninha_ai_server_url';
export const DEFAULT_AI_SERVER_URL = 'http://localhost:3001';

export function getAiServerUrl(): string {
  if (typeof window === 'undefined') return DEFAULT_AI_SERVER_URL;
  return (
    localStorage.getItem(STORAGE_KEY_SERVER_URL) ||
    import.meta.env.VITE_AI_SERVER_URL ||
    DEFAULT_AI_SERVER_URL
  );
}

export function setAiServerUrl(url: string): void {
  const clean = url.trim().replace(/\/+$/, '');
  localStorage.setItem(STORAGE_KEY_SERVER_URL, clean);
}

export async function checkAiServerHealth(serverUrl?: string): Promise<{
  online: boolean;
  model?: string;
  error?: string;
}> {
  const base = serverUrl || getAiServerUrl();
  try {
    const res = await fetch(`${base}/health`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(4000)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return { online: true, model: data.model };
  } catch (err: any) {
    return { online: false, error: err.message || 'Servidor inacessível' };
  }
}

export async function sendChatMessage(
  messages: { role: string; content: string }[],
  accessToken?: string
): Promise<{ reply: string; tools_used: string[]; model: string }> {
  const base = getAiServerUrl();
  const res = await fetch(`${base}/api/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: JSON.stringify({
      messages,
      access_token: accessToken || null
    })
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `Erro HTTP ${res.status} ao contatar servidor de IA`);
  }

  return res.json();
}

