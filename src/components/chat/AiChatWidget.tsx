import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Send,
  Sparkles,
  Trash2,
  CheckCircle2,
  Copy,
  Check,
  HelpCircle,
  MessageSquarePlus
} from 'lucide-react';
import {
  ChatMessage,
  sendChatMessage,
  checkAiServerHealth
} from '../../services/aiChatService';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { AiBetaNoticeModal } from './AiBetaNoticeModal';
import { AiFeedbackModal } from './AiFeedbackModal';

const SUPPORT_USER_ID = '8d4b7f44-3737-410a-bda9-b8f69ae11aa8';
const SUPPORT_USER_EMAIL = 'suporte_dm@gmail.com';

export const AiChatWidget: React.FC = () => {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [showBetaNotice, setShowBetaNotice] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [unreadFeedbackCount, setUnreadFeedbackCount] = useState(0);

  const [isOnline, setIsOnline] = useState<boolean | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const saved = localStorage.getItem('joaninha_ai_chat_history');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        // ignora
      }
    }
    return [
      {
        role: 'assistant',
        content:
          'Olá! Sou o **Agente de IA da Joaninha Baby Kids**.\n\nPosso ajudar com consultas de estoque, vendas, financeiro e estratégias de gestão para a loja.',
        created_at: new Date().toISOString()
      }
    ];
  });

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = (instant = false) => {
    if (instant && messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
      return;
    }
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Salva histórico de mensagens e rola para a última mensagem
  useEffect(() => {
    localStorage.setItem('joaninha_ai_chat_history', JSON.stringify(messages.slice(-30)));
    if (isOpen) {
      scrollToBottom(false);
    }
  }, [messages]);

  // Checa disponibilidade da assistente uma única vez ao montar
  const checkStatus = async () => {
    const res = await checkAiServerHealth();
    setIsOnline(res.online);
  };

  useEffect(() => {
    checkStatus();
  }, []);

  // Exibe o aviso de apresentação da fase de testes (30 dias) no primeiro acesso após o login
  useEffect(() => {
    if (!user?.id) return;
    const noticeKey = `joaninha_ai_beta_notice_v1_${user.id}`;
    if (!localStorage.getItem(noticeKey)) {
      setShowBetaNotice(true);
    }
  }, [user?.id]);

  const handleCloseBetaNotice = () => {
    if (user?.id) {
      localStorage.setItem(`joaninha_ai_beta_notice_v1_${user.id}`, 'seen');
    }
    setShowBetaNotice(false);
  };

  // Verifica se há respostas não lidas do desenvolvedor (ou feedbacks pendentes para o suporte)
  const checkUnreadFeedback = async () => {
    if (!user?.id) return;
    const isSupport =
      user.id === SUPPORT_USER_ID ||
      user.email?.toLowerCase() === SUPPORT_USER_EMAIL;

    try {
      if (isSupport) {
        const { count } = await (supabase as any)
          .from('ai_feedback')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'PENDENTE');
        setUnreadFeedbackCount(count || 0);
      } else {
        const seenKey = `joaninha_ai_feedback_seen_at_${user.id}`;
        const lastSeen = localStorage.getItem(seenKey);
        const { data } = await (supabase as any)
          .from('ai_feedback')
          .select('id, replied_at, created_at')
          .not('dev_reply', 'is', null);

        if (!data || data.length === 0) {
          setUnreadFeedbackCount(0);
          return;
        }
        const unread = data.filter((item: any) => {
          const ts = item.replied_at || item.created_at;
          if (!lastSeen) return true;
          return new Date(ts).getTime() > new Date(lastSeen).getTime();
        });
        setUnreadFeedbackCount(unread.length);
      }
    } catch {
      // Silencioso caso a tabela ainda não exista
    }
  };

  useEffect(() => {
    checkUnreadFeedback();
  }, [user?.id]);

  const handleFeedbackHistoryViewed = () => {
    if (!user?.id) return;
    const isSupport =
      user.id === SUPPORT_USER_ID ||
      user.email?.toLowerCase() === SUPPORT_USER_EMAIL;
    if (isSupport) {
      checkUnreadFeedback();
    } else {
      localStorage.setItem(`joaninha_ai_feedback_seen_at_${user.id}`, new Date().toISOString());
      setUnreadFeedbackCount(0);
    }
  };

  // Ao abrir o chat, inicia imediatamente nas últimas conversas
  useEffect(() => {
    if (isOpen) {
      if (isOnline === false) {
        checkStatus();
      }
      requestAnimationFrame(() => {
        scrollToBottom(true);
      });
      setTimeout(() => {
        scrollToBottom(true);
        inputRef.current?.focus();
      }, 60);
    }
  }, [isOpen]);

  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend || inputMessage).trim();
    if (!query || isLoading) return;

    const userMsg: ChatMessage = {
      role: 'user',
      content: query,
      created_at: new Date().toISOString()
    };

    const newHistory = [...messages, userMsg];
    setMessages(newHistory);
    setInputMessage('');
    setIsLoading(true);

    try {
      const response = await sendChatMessage(
        newHistory.map((m) => ({ role: m.role, content: m.content }))
      );

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: response.reply,
          tools_used: response.tools_used,
          created_at: new Date().toISOString()
        }
      ]);
      setIsOnline(true);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: '⚠️ **Não foi possível consultar as informações no momento.**\n\nPor favor, tente novamente em instantes.',
          created_at: new Date().toISOString()
        }
      ]);
      setIsOnline(false);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyMessage = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const handleClearChat = () => {
    if (window.confirm('Deseja limpar o histórico da conversa?')) {
      setMessages([
        {
          role: 'assistant',
          content: 'Histórico limpo. Como posso ajudar agora?',
          created_at: new Date().toISOString()
        }
      ]);
    }
  };

  const QUICK_PROMPTS = [
    { label: '📊 Faturamento', text: 'Qual o faturamento e lucro deste ano?' },
    { label: '📦 Estoque', text: 'Quantas peças físicas temos no estoque agora?' },
    { label: '⚠️ Contas a Vencer', text: 'Quais contas temos para pagar nos próximos 15 dias?' },
    { label: '👗 Reposição', text: 'Quais itens mais vendidos precisam de reposição urgente?' }
  ];

  // Renderizador tipográfico moderno alinhado com o design system do app
  const renderFormattedContent = (content: string) => {
    const lines = content.split('\n');
    const elements: React.ReactNode[] = [];
    let inTable = false;
    let tableRows: string[][] = [];

    const flushTable = (key: number) => {
      if (tableRows.length === 0) return null;
      const headers = tableRows[0];
      const rows = tableRows.slice(1).filter((r) => !r.every((c) => c.match(/^[-:\s]+$/)));

      const el = (
        <div
          key={`table-${key}`}
          className="my-2.5 overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-xs"
        >
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-gray-50/90 text-gray-600 text-[11px] font-semibold uppercase tracking-wider border-b border-gray-200">
              <tr>
                {headers.map((h, i) => {
                  const headerText = h.trim();
                  const isRight =
                    headerText.toLowerCase().includes('preço') ||
                    headerText.toLowerCase().includes('valor') ||
                    headerText.toLowerCase().includes('total');
                  const isCenter =
                    headerText.toLowerCase().includes('qtd') ||
                    headerText.toLowerCase().includes('tam') ||
                    headerText.toLowerCase().includes('estoque');
                  return (
                    <th
                      key={i}
                      className={`py-2 px-2.5 font-semibold ${
                        isRight ? 'text-right' : isCenter ? 'text-center' : 'text-left'
                      }`}
                    >
                      {headerText}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((row, ri) => (
                <tr key={ri} className="hover:bg-pink-50/30 transition-colors">
                  {row.map((cell, ci) => {
                    const text = cell.trim();
                    const isCurrency = text.includes('R$');
                    const isNumeric = /^[0-9]+$/.test(text);
                    return (
                      <td
                        key={ci}
                        className={`py-2 px-2.5 text-xs text-gray-800 ${
                          isCurrency
                            ? 'text-right font-medium whitespace-nowrap'
                            : isNumeric
                            ? 'text-center font-medium whitespace-nowrap'
                            : 'text-left'
                        }`}
                      >
                        {parseInlineFormatting(text)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      tableRows = [];
      inTable = false;
      return el;
    };

    const parseInlineFormatting = (text: string): React.ReactNode => {
      const parts = text.split(/(\*\*.*?\*\*)/g);
      return parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <strong key={i} className="font-semibold text-gray-900">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.startsWith('*') && part.endsWith('*')) {
          return (
            <em key={i} className="italic text-gray-600">
              {part.slice(1, -1)}
            </em>
          );
        }
        return part;
      });
    };

    lines.forEach((line, idx) => {
      const trimmed = line.trim();

      // Tabela markdown
      if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
        inTable = true;
        const cols = trimmed.slice(1, -1).split('|');
        tableRows.push(cols);
        return;
      } else if (inTable) {
        elements.push(flushTable(idx));
      }

      // Título H3 / H4
      if (trimmed.startsWith('### ')) {
        elements.push(
          <h4 key={idx} className="font-bold text-gray-900 text-xs mt-2.5 mb-1 tracking-tight">
            {parseInlineFormatting(trimmed.slice(4))}
          </h4>
        );
        return;
      }
      if (trimmed.startsWith('## ')) {
        elements.push(
          <h3
            key={idx}
            className="font-bold text-pink-700 text-sm mt-3 mb-1.5 border-b border-pink-100 pb-1"
          >
            {parseInlineFormatting(trimmed.slice(3))}
          </h3>
        );
        return;
      }

      // Linha divisória
      if (trimmed === '---') {
        elements.push(<hr key={idx} className="my-2 border-gray-200" />);
        return;
      }

      // Lista com marcadores
      if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
        elements.push(
          <li key={idx} className="ml-3.5 list-disc text-xs text-gray-700 leading-relaxed my-0.5">
            {parseInlineFormatting(trimmed.slice(2))}
          </li>
        );
        return;
      }

      // Linha em branco
      if (!trimmed) {
        elements.push(<div key={idx} className="h-1.5" />);
        return;
      }

      // Parágrafo padrão
      elements.push(
        <p key={idx} className="text-xs text-gray-800 leading-relaxed">
          {parseInlineFormatting(trimmed)}
        </p>
      );
    });

    if (inTable) {
      elements.push(flushTable(lines.length));
    }

    return elements;
  };

  return (
    <>
      {/* Botão Flutuante (Launcher com a Logo da Loja) */}
      {!isOpen && (
        <button
          onClick={() => {
            setIsOpen(true);
          }}
          className="fixed bottom-6 right-6 z-50 flex items-center gap-3 px-3.5 py-2.5 bg-white text-gray-800 rounded-full shadow-lg border border-pink-200 hover:shadow-xl hover:scale-105 active:scale-95 transition-all duration-200 group"
          title="Abrir Joaninha IA"
        >
          <div className="relative">
            <img
              src="/logo.jpeg"
              alt="Logo Joaninha"
              className="w-8 h-8 rounded-full object-cover border border-pink-200 shadow-xs group-hover:rotate-6 transition-transform"
            />
            <span
              className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white ${
                isOnline === true ? 'bg-green-500' : isOnline === false ? 'bg-red-500' : 'bg-yellow-500'
              }`}
            />
          </div>
          <div className="text-left pr-1">
            <span className="font-semibold text-xs text-gray-900 block leading-tight">
              Joaninha IA
            </span>
            <span className="text-[10px] text-pink-600 block leading-tight">
              {unreadFeedbackCount > 0
                ? `${unreadFeedbackCount} ${unreadFeedbackCount === 1 ? 'nova mensagem' : 'novas mensagens'}`
                : isOnline
                ? 'Online'
                : 'Conectar'}
            </span>
          </div>
          {unreadFeedbackCount > 0 ? (
            <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-pink-600 text-white text-[10px] font-bold flex items-center justify-center animate-pulse">
              {unreadFeedbackCount}
            </span>
          ) : (
            <Sparkles className="w-3.5 h-3.5 text-pink-500 group-hover:rotate-12 transition-transform ml-0.5" />
          )}
        </button>
      )}

      {/* Janela de Chat */}
      {isOpen && (
        <div
          className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 w-[calc(100vw-2rem)] sm:w-[510px] max-w-[94vw] h-[560px] max-h-[82vh] bg-white rounded-2xl shadow-2xl border border-gray-200 flex flex-col transition-all duration-200 overflow-hidden"
        >
          {/* Header do Chat */}
          <div className="px-4 py-3 bg-white border-b border-gray-200 flex items-center justify-between shadow-xs shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative shrink-0">
                <img
                  src="/logo.jpeg"
                  alt="Logo Joaninha Baby Kids"
                  className="w-8 h-8 rounded-full object-cover border border-pink-200 shadow-xs"
                />
                <span
                  className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white ${
                    isOnline ? 'bg-green-500' : 'bg-red-500'
                  }`}
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="font-bold text-xs text-gray-900 tracking-tight truncate">
                    Agente de IA • Joaninha Baby Kids
                  </h3>
                </div>
                <p className="text-[11px] text-gray-500 leading-tight truncate">
                  {isOnline ? 'Online • Dados e gestão da loja' : 'Indisponível no momento'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-0.5 text-gray-500">
              <button
                onClick={() => setShowFeedbackModal(true)}
                className="relative p-1.5 rounded-lg hover:bg-pink-50 hover:text-pink-600 transition-colors"
                title={
                  unreadFeedbackCount > 0
                    ? `${unreadFeedbackCount} mensagem(ns) não lida(s)`
                    : 'Enviar feedback ao desenvolvedor'
                }
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                {unreadFeedbackCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-pink-600 text-white text-[9px] font-bold flex items-center justify-center">
                    {unreadFeedbackCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => setShowBetaNotice(true)}
                className="p-1.5 rounded-lg hover:bg-gray-100 hover:text-gray-900 transition-colors"
                title="Como funciona e aviso de testes (30 dias)"
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleClearChat}
                className="p-1.5 rounded-lg hover:bg-gray-100 hover:text-gray-900 transition-colors"
                title="Limpar Conversa"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg hover:bg-gray-100 hover:text-gray-900 transition-colors"
                title="Fechar"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Lista de Mensagens */}
              <div
                ref={messagesContainerRef}
                className="flex-1 p-3.5 overflow-y-auto space-y-3 bg-[#fafafa]"
              >
                {messages.map((msg, index) => {
                  const isUser = msg.role === 'user';
                  return (
                    <div
                      key={index}
                      className={`flex gap-2 ${isUser ? 'justify-end' : 'justify-start'}`}
                    >
                      {!isUser && (
                        <img
                          src="/logo.jpeg"
                          alt="Joaninha IA"
                          className="w-6 h-6 rounded-full object-cover border border-pink-200 shadow-xs shrink-0 mt-0.5"
                        />
                      )}
                      <div
                        className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs shadow-xs relative group ${
                          isUser
                            ? 'bg-pink-600 text-white rounded-tr-xs'
                            : 'bg-white text-gray-800 border border-gray-200 rounded-tl-xs'
                        }`}
                      >
                        {isUser ? (
                          <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                        ) : (
                          <div>
                            {renderFormattedContent(msg.content)}

                            {/* Rodapé da mensagem com status e botão de cópia */}
                            <div className="mt-2 pt-1.5 border-t border-gray-100 flex items-center justify-between text-[10px] text-gray-400">
                              <div className="flex items-center gap-1">
                                {msg.tools_used && msg.tools_used.length > 0 ? (
                                  <>
                                    <CheckCircle2 className="w-3 h-3 text-green-500" />
                                    <span>Dados verificados</span>
                                  </>
                                ) : (
                                  <span>Resposta gerada</span>
                                )}
                              </div>
                              <button
                                onClick={() => handleCopyMessage(msg.content, index)}
                                className="opacity-0 group-hover:opacity-100 hover:text-gray-700 transition-opacity p-0.5 rounded"
                                title="Copiar resposta"
                              >
                                {copiedIndex === index ? (
                                  <Check className="w-3 h-3 text-green-600" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Indicador de Carregamento Limpo */}
                {isLoading && (
                  <div className="flex gap-2 items-center text-xs text-gray-600 bg-white px-3 py-2 rounded-xl border border-gray-200 max-w-[80%] shadow-xs">
                    <img
                      src="/logo.jpeg"
                      alt="Carregando"
                      className="w-5 h-5 rounded-full object-cover border border-pink-200 animate-pulse"
                    />
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium text-gray-700 text-xs">Consultando sistema...</span>
                      <span className="flex gap-0.5">
                        <span className="w-1 h-1 rounded-full bg-pink-500 animate-bounce" />
                        <span className="w-1 h-1 rounded-full bg-pink-500 animate-bounce [animation-delay:0.15s]" />
                        <span className="w-1 h-1 rounded-full bg-pink-500 animate-bounce [animation-delay:0.3s]" />
                      </span>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Pílulas de Atalho Rápido (sem scroll horizontal) */}
              <div className="px-3 py-2 bg-white border-t border-gray-100 flex flex-wrap gap-1.5 shrink-0">
                {QUICK_PROMPTS.map((p, i) => (
                  <button
                    key={i}
                    onClick={() => handleSendMessage(p.text)}
                    disabled={isLoading}
                    className="px-2.5 py-1 rounded-lg bg-gray-50 hover:bg-pink-50 text-gray-700 hover:text-pink-700 text-[11px] font-medium border border-gray-200 hover:border-pink-200 transition-all disabled:opacity-50 whitespace-nowrap"
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {/* Barra de Digitação */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendMessage();
                }}
                className="p-2.5 bg-white border-t border-gray-200 flex items-center gap-2"
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  placeholder="Pergunte sobre estoque, vendas ou contas..."
                  disabled={isLoading}
                  className="flex-1 px-3 py-2 rounded-xl border border-gray-300 text-xs focus:outline-none focus:border-pink-500 focus:ring-1 focus:ring-pink-500 disabled:bg-gray-50"
                />
                <button
                  type="submit"
                  disabled={!inputMessage.trim() || isLoading}
                  className="p-2 bg-pink-600 text-white rounded-xl hover:bg-pink-700 active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                  title="Enviar mensagem"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
        </div>
      )}

      {/* Aviso de Apresentação (primeiro acesso pós-login — teste 30 dias) */}
      <AiBetaNoticeModal
        isOpen={showBetaNotice}
        onClose={handleCloseBetaNotice}
        onTryNow={() => setIsOpen(true)}
        onOpenFeedback={() => setShowFeedbackModal(true)}
      />

      {/* Canal de Feedback (Operador <-> Desenvolvedor) */}
      <AiFeedbackModal
        isOpen={showFeedbackModal}
        onClose={() => setShowFeedbackModal(false)}
        defaultTab={unreadFeedbackCount > 0 ? 'history' : undefined}
        onViewedHistory={handleFeedbackHistoryViewed}
      />
    </>
  );
};
