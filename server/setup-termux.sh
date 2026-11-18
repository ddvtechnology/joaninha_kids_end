#!/data/data/com.termux/files/usr/bin/bash
# ==============================================================================
# 🐞 JOANINHA KIDS - INSTALADOR AUTOMÁTICO PARA TERMUX (REDMI NOTE 12)
# ==============================================================================

set -e

echo "========================================================"
echo "🐞 Iniciando configuração do Servidor IA no Termux..."
echo "========================================================"

# 1. Atualiza pacotes e instala Node.js LTS + ferramentas essenciais
echo "📦 [1/4] Instalando Node.js LTS e dependências no Termux..."
pkg update -y && pkg upgrade -y
pkg install -y nodejs-lts git termux-api cloudflared

# 2. Ativa wake-lock para o Android não encerrar o servidor com a tela apagada
echo "🔋 [2/4] Ativando Wake-Lock no Android..."
termux-wake-lock || true

# 3. Instala dependências do servidor e gerenciador PM2
echo "⚙️ [3/4] Instalando pacote Supabase e gerenciador PM2..."
npm install
npm install -g pm2

# 4. Verifica arquivo .env
if [ ! -f ".env" ] && [ ! -f "../.env" ]; then
  echo "📝 Criando arquivo .env..."
  cat <<EOF > .env
AI_SERVER_PORT=3001
NVIDIA_API_KEY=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
NVIDIA_MODEL=mistralai/mistral-large-4-1t-a52b
VITE_PUBLIC_SUPABASE_URL=https://xasxlhqsbybufgcwfygn.supabase.co
VITE_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inhhc3hsaHFzYnlidWZnY3dmeWduIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDQ1NTM0ODMsImV4cCI6MjA2MDEyOTQ4M30.uLD6Y70knTzAqZnjBLd2ZBR8Pt5wZ_c7bUGDbWZ_UU0
EOF
fi

# 5. Inicia o servidor com PM2
echo "🚀 [4/4] Iniciando servidor Joaninha IA em segundo plano..."
pm2 delete joaninha-ai 2>/dev/null || true
pm2 start index.js --name "joaninha-ai"
pm2 save

LOCAL_IP=$(ifconfig 2>/dev/null | grep -Eo 'inet (addr:)?([0-9]*\.){3}[0-9]*' | grep -Eo '([0-9]*\.){3}[0-9]*' | grep -v '127.0.0.1' | head -n 1)

echo ""
echo "========================================================"
echo "✅ SERVIDOR JOANINHA IA RODANDO COM SUCESSO!"
echo "📱 Na rede Wi-Fi local, use no sistema:"
echo "   http://${LOCAL_IP:-SEU-IP-DO-WIFI}:3001"
echo ""
echo "🌍 Para gerar um link HTTPS para acessar de qualquer lugar:"
echo "   cloudflared tunnel --url http://localhost:3001"
echo "========================================================"

