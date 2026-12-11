import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Send,
  Star,
  MessageSquarePlus,
  CheckCircle2,
  Clock,
  Wrench,
  Reply
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';

const SUPPORT_USER_ID = '8d4b7f44-3737-410a-bda9-b8f69ae11aa8';
const SUPPORT_USER_EMAIL = 'suporte_dm@gmail.com';

type FeedbackCategory = 'SUGESTAO' | 'ERRO' | 'DUVIDA' | 'ELOGIO';
type FeedbackStatus = 'PENDENTE' | 'EM_ANALISE' | 'RESOLVIDO';

interface FeedbackItem {
  id: string;
  user_email: string;
  category: FeedbackCategory;
  rating: number | null;
  message: string;
  dev_reply: string | null;
  status: FeedbackStatus;
  created_at: string;
  replied_at: string | null;
}

const CATEGORY_LABELS: Record<FeedbackCategory, { label: string; style: string }> = {
  SUGESTAO: { label: 'Sugestão', style: 'bg-blue-50 text-blue-700 border-blue-200' },
  ERRO: { label: 'Relatar Erro', style: 'bg-red-50 text-red-700 border-red-200' },
  DUVIDA: { label: 'Dúvida', style: 'bg-amber-50 text-amber-700 border-amber-200' },
  ELOGIO: { label: 'Elogio', style: 'bg-green-50 text-green-700 border-green-200' },
};

const STATUS_BADGES: Record<FeedbackStatus, { label: string; color: string; icon: React.ReactNode }> = {
  PENDENTE: {
    label: 'Enviado',
    color: 'bg-gray-100 text-gray-700',
    icon: <Clock className="w-3 h-3" />,
  },
  EM_ANALISE: {
    label: 'Em análise',
    color: 'bg-amber-100 text-amber-800',
    icon: <Wrench className="w-3 h-3" />,
  },
  RESOLVIDO: {
    label: 'Respondido',
    color: 'bg-green-100 text-green-700',
    icon: <CheckCircle2 className="w-3 h-3" />,
  },
};

interface AiFeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: 'new' | 'history';
  onViewedHistory?: () => void;
}

export const AiFeedbackModal: React.FC<AiFeedbackModalProps> = ({
  isOpen,
  onClose,
  defaultTab,
  onViewedHistory,
}) => {
  const { user } = useAuth();
  const isSupportUser =
    user?.id === SUPPORT_USER_ID ||
    user?.email?.toLowerCase() === SUPPORT_USER_EMAIL;

  const [activeTab, setActiveTab] = useState<'new' | 'history'>(isSupportUser ? 'history' : 'new');
  const [category, setCategory] = useState<FeedbackCategory>('SUGESTAO');
  const [rating, setRating] = useState<number>(5);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [history, setHistory] = useState<FeedbackItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Estados de resposta do suporte/desenvolvedor
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyStatus, setReplyStatus] = useState<FeedbackStatus>('RESOLVIDO');
  const [savingReply, setSavingReply] = useState(false);

  const fetchFeedbacks = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const { data, error } = await (supabase as any)
        .from('ai_feedback')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(30);

      if (error) {
        console.error('Erro ao carregar feedbacks:', error);
        return;
      }
      setHistory((data || []) as FeedbackItem[]);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      const targetTab = defaultTab || (isSupportUser ? 'history' : 'new');
      setActiveTab(targetTab);
      setReplyingId(null);
      fetchFeedbacks();
      if (targetTab === 'history' && onViewedHistory) {
        onViewedHistory();
      }
    }
  }, [isOpen, isSupportUser, defaultTab, fetchFeedbacks]);

  useEffect(() => {
    if (isOpen && activeTab === 'history' && onViewedHistory) {
      onViewedHistory();
    }
  }, [isOpen, activeTab]);

  const handleOpenReply = (item: FeedbackItem) => {
    setReplyingId(item.id);
    setReplyText(item.dev_reply || '');
    setReplyStatus(item.status === 'PENDENTE' ? 'RESOLVIDO' : item.status);
  };

  const handleSaveReply = async (feedbackId: string) => {
    const trimmed = replyText.trim();
    if (!trimmed) {
      toast.error('Escreva a resposta antes de salvar.');
      return;
    }

    setSavingReply(true);
    try {
      const { error } = await (supabase as any)
        .from('ai_feedback')
        .update({
          dev_reply: trimmed,
          status: replyStatus,
          replied_at: new Date().toISOString(),
        })
        .eq('id', feedbackId);

      if (error) throw error;

      toast.success('Resposta salva com sucesso!');
      setReplyingId(null);
      setReplyText('');
      await fetchFeedbacks();
      if (onViewedHistory) onViewedHistory();
    } catch (err: any) {
      console.error('Erro ao salvar resposta:', err);
      toast.error('Não foi possível salvar a resposta. Verifique a permissão no banco.');
    } finally {
      setSavingReply(false);
    }
  };

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = message.trim();
    if (!trimmed) {
      toast.error('Escreva sua mensagem antes de enviar.');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await (supabase as any).from('ai_feedback').insert([
        {
          user_id: user?.id ?? null,
          user_email: user?.email ?? 'operador',
          category,
          rating,
          message: trimmed,
          status: 'PENDENTE',
        },
      ]);

      if (error) throw error;

      toast.success('Feedback enviado para o desenvolvedor! Obrigado.');
      setMessage('');
      setRating(5);
      setCategory('SUGESTAO');
      await fetchFeedbacks();
      setActiveTab('history');
    } catch (err: any) {
      console.error('Erro ao enviar feedback:', err);
      toast.error('Não foi possível enviar o feedback agora.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-lg max-h-[88vh] flex flex-col overflow-hidden">
        {/* Cabeçalho */}
        <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between bg-gradient-to-r from-pink-50 to-purple-50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-pink-600 text-white flex items-center justify-center">
              <MessageSquarePlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-gray-900">Feedback da Joaninha IA</h3>
              <p className="text-[11px] text-gray-500">
                Canal direto entre operador e desenvolvedor (teste 30 dias)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-white/80 transition-colors"
            title="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Abas */}
        <div className="px-5 pt-3 border-b border-gray-100 flex gap-2 bg-white">
          <button
            type="button"
            onClick={() => setActiveTab('new')}
            className={`pb-2.5 px-2 text-xs font-semibold border-b-2 transition-colors ${
              activeTab === 'new'
                ? 'border-pink-600 text-pink-600'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            Enviar Feedback
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`pb-2.5 px-2 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'history'
                ? 'border-pink-600 text-pink-600'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            Mensagens e Respostas
            {history.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-pink-100 text-pink-700 text-[10px]">
                {history.length}
              </span>
            )}
          </button>
        </div>

        {/* Conteúdo */}
        <div className="p-5 overflow-y-auto flex-1">
          {activeTab === 'new' ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Tipo */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Tipo de mensagem
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {(Object.keys(CATEGORY_LABELS) as FeedbackCategory[]).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`py-1.5 px-2 rounded-lg text-xs font-medium border transition-all ${
                        category === cat
                          ? `${CATEGORY_LABELS[cat].style} ring-1 ring-pink-300`
                          : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      {CATEGORY_LABELS[cat].label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Avaliação */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Como está sendo sua experiência com a IA?
                </label>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className="p-1 hover:scale-110 transition-transform"
                      title={`${star} estrela(s)`}
                    >
                      <Star
                        className={`w-5 h-5 ${
                          star <= rating
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-gray-300'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="text-xs text-gray-500 ml-2">{rating}/5</span>
                </div>
              </div>

              {/* Mensagem */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Sua mensagem para o desenvolvedor
                </label>
                <textarea
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Conte o que achou, se alguma resposta veio errada ou qual consulta gostaria de adicionar..."
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:outline-none focus:border-pink-500 focus:ring-1 focus:ring-pink-500 resize-none"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-xl border border-gray-200 text-xs font-medium text-gray-600 hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting || !message.trim()}
                  className="px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  {submitting ? 'Enviando...' : 'Enviar Feedback'}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-3">
              {loadingHistory ? (
                <p className="text-center text-xs text-gray-500 py-8">Carregando mensagens...</p>
              ) : history.length === 0 ? (
                <div className="text-center py-8 space-y-2">
                  <p className="text-xs text-gray-500">Nenhum feedback enviado ainda.</p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('new')}
                    className="text-xs font-semibold text-pink-600 hover:underline"
                  >
                    Enviar o primeiro feedback
                  </button>
                </div>
              ) : (
                history.map((item) => {
                  const catInfo = CATEGORY_LABELS[item.category] || CATEGORY_LABELS.SUGESTAO;
                  const statusInfo = STATUS_BADGES[item.status] || STATUS_BADGES.PENDENTE;
                  return (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-xl border border-gray-200 bg-gray-50/60 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${catInfo.style}`}
                          >
                            {catInfo.label}
                          </span>
                          {item.rating && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] text-amber-600 font-medium">
                              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                              {item.rating}/5
                            </span>
                          )}
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${statusInfo.color}`}
                        >
                          {statusInfo.icon}
                          {statusInfo.label}
                        </span>
                      </div>

                      <p className="text-xs text-gray-800 whitespace-pre-wrap leading-relaxed">
                        {item.message}
                      </p>

                      <p className="text-[10px] text-gray-400">
                        {item.user_email} •{' '}
                        {new Date(item.created_at).toLocaleString('pt-BR', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>

                      {item.dev_reply && replyingId !== item.id && (
                        <div className="mt-2 p-2.5 rounded-lg bg-white border border-pink-200">
                          <p className="text-[10px] font-bold text-pink-700 mb-1">
                            Resposta do Desenvolvedor:
                          </p>
                          <p className="text-xs text-gray-700 whitespace-pre-wrap leading-relaxed">
                            {item.dev_reply}
                          </p>
                        </div>
                      )}

                      {isSupportUser && replyingId !== item.id && (
                        <div className="pt-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() => handleOpenReply(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-pink-50 hover:bg-pink-100 text-pink-700 text-[11px] font-semibold border border-pink-200 transition-colors"
                          >
                            <Reply className="w-3 h-3" />
                            {item.dev_reply ? 'Editar resposta' : 'Responder'}
                          </button>
                        </div>
                      )}

                      {isSupportUser && replyingId === item.id && (
                        <div className="mt-2 p-3 rounded-xl bg-white border border-pink-200 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-pink-700">
                              Responder ao operador
                            </span>
                            <select
                              value={replyStatus}
                              onChange={(e) => setReplyStatus(e.target.value as FeedbackStatus)}
                              className="px-2 py-1 rounded-lg border border-gray-300 text-[11px] focus:outline-none focus:border-pink-500"
                            >
                              <option value="EM_ANALISE">Em análise</option>
                              <option value="RESOLVIDO">Respondido</option>
                              <option value="PENDENTE">Enviado</option>
                            </select>
                          </div>
                          <textarea
                            rows={3}
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            placeholder="Digite a resposta ou atualização para o operador..."
                            className="w-full px-2.5 py-2 rounded-lg border border-gray-300 text-xs focus:outline-none focus:border-pink-500 resize-none"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setReplyingId(null)}
                              className="px-2.5 py-1 rounded-lg border border-gray-200 text-[11px] text-gray-600 hover:bg-gray-50"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              disabled={savingReply || !replyText.trim()}
                              onClick={() => handleSaveReply(item.id)}
                              className="px-3 py-1 rounded-lg bg-pink-600 hover:bg-pink-700 text-white text-[11px] font-semibold disabled:opacity-50"
                            >
                              {savingReply ? 'Salvando...' : 'Salvar resposta'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
