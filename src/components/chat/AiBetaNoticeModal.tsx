import React, { useState } from 'react';
import {
  X,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  MessageSquarePlus,
  ArrowRight,
  ArrowLeft,
  CalendarClock,
  Lightbulb
} from 'lucide-react';

interface AiBetaNoticeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTryNow: () => void;
  onOpenFeedback: () => void;
}

export const AiBetaNoticeModal: React.FC<AiBetaNoticeModalProps> = ({
  isOpen,
  onClose,
  onTryNow,
  onOpenFeedback,
}) => {
  const [step, setStep] = useState(0);

  if (!isOpen) return null;

  const totalSteps = 3;

  const handleClose = () => {
    setStep(0);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-pink-100 w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
        {/* Cabeçalho */}
        <div className="px-6 py-4 bg-gradient-to-r from-pink-50 to-purple-50 border-b border-pink-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/logo.jpeg"
              alt="Joaninha Baby Kids"
              className="w-10 h-10 rounded-full object-cover border-2 border-pink-200 shadow-xs"
            />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-gray-900">
                  Agente de IA • Joaninha Baby Kids
                </h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-pink-100 text-pink-700">
                  <CalendarClock className="w-3 h-3" />
                  Teste 30 dias
                </span>
              </div>
              <p className="text-xs text-gray-500">Nova funcionalidade em fase de avaliação</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-white/70 transition-colors"
            title="Fechar aviso"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Conteúdo dos passos */}
        <div className="p-6 overflow-y-auto space-y-4 text-sm text-gray-700">
          {step === 0 && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 p-3.5 rounded-xl bg-pink-50/70 border border-pink-100">
                <Sparkles className="w-5 h-5 text-pink-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-semibold text-gray-900 text-sm mb-1">
                    Período de Testes (30 dias)
                  </h3>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    Liberamos o <strong>Agente de IA da Joaninha Baby Kids</strong> no canto inferior direito da tela. Ele ficará em fase de avaliação durante os próximos <strong>30 dias</strong> para ajudar na agilidade do balcão e na gestão da loja.
                  </p>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2.5">
                  Como funciona na prática
                </h4>
                <ul className="space-y-2 text-xs text-gray-700">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0 mt-0.5" />
                    <span>
                      <strong>Consulta em tempo real:</strong> busca estoque, preços, tamanhos, faturamento, despesas, contas a pagar e marcas direto do sistema atualizado.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0 mt-0.5" />
                    <span>
                      <strong>Apoio à gestão:</strong> ajuda com alertas de boletos vencendo, produtos que mais vendem e sugestões de reposição ou promoção.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0 mt-0.5" />
                    <span>
                      <strong>Foco exclusivo na loja:</strong> responde somente sobre dados e estratégias da Joaninha Baby Kids (não responde assuntos paralelos).
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2.5 flex items-center gap-1.5">
                  <Lightbulb className="w-3.5 h-3.5 text-pink-600" />
                  Como utilizar da melhor forma
                </h4>
                <div className="space-y-2 text-xs">
                  <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-200">
                    <p className="font-semibold text-gray-900 mb-1">Exemplos de perguntas:</p>
                    <ul className="space-y-1 text-gray-600 list-disc ml-4">
                      <li>&ldquo;Temos vestido tamanho 4 em estoque?&rdquo;</li>
                      <li>&ldquo;Quanto faturamos este mês no PIX?&rdquo;</li>
                      <li>&ldquo;Quais contas vencem nos próximos 15 dias?&rdquo;</li>
                      <li>&ldquo;Quais itens mais vendidos precisam de reposição?&rdquo;</li>
                    </ul>
                  </div>
                  <p className="text-gray-600 leading-relaxed">
                    Use também os <strong>botões de atalho rápido</strong> na parte inferior do chat para consultas comuns em 1 clique, e informe datas claras (ex.: &ldquo;este mês&rdquo;, &ldquo;hoje&rdquo;) para respostas mais precisas.
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-semibold text-amber-900 text-xs mb-1">
                    Atenção: riscos e cuidados na fase de testes
                  </h4>
                  <ul className="space-y-1 text-[11px] text-amber-800 list-disc ml-4 leading-relaxed">
                    <li>
                      Embora os cálculos venham do sistema, a IA pode interpretar de forma imprecisa perguntas muito vagas ou fora dos relatórios padrão.
                    </li>
                    <li>
                      <strong>Sempre confira fechamentos oficiais</strong> de caixa, lucros e boletos nas telas de <em>Dashboard</em>, <em>Despesas</em> e <em>Relatórios</em>.
                    </li>
                    <li>
                      O Agente apenas <strong>consulta</strong> dados: ele nunca altera estoque, vendas ou valores no sistema.
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-purple-50/70 border border-purple-100 flex items-start gap-3">
                <MessageSquarePlus className="w-5 h-5 text-purple-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-semibold text-gray-900 text-sm mb-1">
                    Seu feedback decide o futuro da ferramenta!
                  </h3>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    Durante esses <strong>30 dias de teste</strong>, criamos um canal direto de comunicação entre você e o desenvolvedor dentro do próprio chat.
                  </p>
                </div>
              </div>

              <div className="space-y-2 text-xs text-gray-600">
                <p>
                  Clique no ícone de <strong>Feedback</strong> no topo da janela do chat sempre que quiser:
                </p>
                <ul className="space-y-1.5 list-disc ml-4">
                  <li>Relatar qualquer resposta estranha ou valor divergente;</li>
                  <li>Sugerir novas perguntas ou relatórios que ajudariam na rotina;</li>
                  <li>Acompanhar as respostas do desenvolvedor diretamente pelo sistema.</li>
                </ul>
              </div>

              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onOpenFeedback();
                }}
                className="w-full py-2 px-3 rounded-xl border border-pink-200 bg-pink-50 hover:bg-pink-100 text-pink-700 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <MessageSquarePlus className="w-4 h-4" />
                Conhecer o canal de Feedback agora
              </button>
            </div>
          )}
        </div>

        {/* Rodapé com navegação */}
        <div className="px-6 py-3.5 bg-gray-50 border-t border-gray-200 flex items-center justify-between">
          {/* Dots indicadores */}
          <div className="flex items-center gap-1.5">
            {Array.from({ length: totalSteps }).map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setStep(i)}
                className={`h-2 rounded-full transition-all ${
                  step === i ? 'w-5 bg-pink-600' : 'w-2 bg-gray-300 hover:bg-gray-400'
                }`}
                aria-label={`Passo ${i + 1}`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {step > 0 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-gray-600 hover:bg-gray-200 flex items-center gap-1 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Voltar
              </button>
            ) : (
              <button
                type="button"
                onClick={handleClose}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-gray-500 hover:bg-gray-200 transition-colors"
              >
                Pular
              </button>
            )}

            {step < totalSteps - 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="px-4 py-1.5 rounded-lg bg-pink-600 hover:bg-pink-700 text-white text-xs font-semibold flex items-center gap-1 transition-colors"
              >
                Próximo
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onTryNow();
                }}
                className="px-4 py-1.5 rounded-lg bg-pink-600 hover:bg-pink-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Entendi, abrir IA
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
