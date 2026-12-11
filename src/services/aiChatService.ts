import { supabase } from '../lib/supabase';

/**
 * Serviço de comunicação com a Joaninha IA via Supabase Edge Function
 */

export interface ChatMessage {
  id?: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  created_at?: string;
  tools_used?: string[];
}

const EDGE_FUNCTION_NAME = 'joaninha-ai';

export async function checkAiServerHealth(): Promise<{
  online: boolean;
  error?: string;
}> {
  try {
    const { data, error } = await supabase.functions.invoke(EDGE_FUNCTION_NAME, {
      body: { action: 'health' },
    });

    if (error) {
      return { online: false, error: error.message || 'Assistente indisponível' };
    }

    return { online: data?.status === 'online' };
  } catch (err: any) {
    return { online: false, error: err?.message || 'Assistente indisponível' };
  }
}

export async function sendChatMessage(
  messages: { role: string; content: string }[]
): Promise<{ reply: string; tools_used: string[] }> {
  const { data, error } = await supabase.functions.invoke(EDGE_FUNCTION_NAME, {
    body: { messages },
  });

  if (error) {
    throw new Error(error.message || 'Erro ao consultar a assistente.');
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  return {
    reply: data?.reply || 'Não consegui gerar uma resposta no momento.',
    tools_used: Array.isArray(data?.tools_used) ? data.tools_used : [],
  };
}
