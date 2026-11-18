# 🐞 Joaninha IA - Servidor Gateway para Termux (Redmi Note 12)

Este diretório contém o servidor leve de Inteligência Artificial da **Joaninha Baby Kids**, projetado para rodar 24/7 no **Redmi Note 12** via **Termux** (consumindo apenas ~45 MB de RAM) ou diretamente no computador.

---

## 📱 Como rodar no Redmi Note 12 (Termux)

### 1. Instalar o Termux
Baixe e instale o **Termux** pelo **F-Droid** (a versão da Google Play Store é antiga).

### 2. Rodar os comandos no Termux
Abra o Termux no celular e cole os comandos abaixo:

```bash
pkg update -y && pkg install -y git nodejs-lts
git clone https://github.com/SEU-USUARIO/joaninha_kids_end.git
cd joaninha_kids_end/server
bash setup-termux.sh
```

> **Dica:** Para evitar que a MIUI/HyperOS da Xiaomi feche o Termux em segundo plano:
> 1. Vá em **Configurações do Android > Apps > Gerenciar Apps > Termux**.
> 2. Em **Economia de bateria**, selecione **"Nenhuma restrição"**.
> 3. Ative a opção **"Início automático"** (Autostart).

---

## 🌐 Como conectar o Sistema ao Celular

### Opção A: Mesmo Wi-Fi da Loja (Mais rápido, latência zero)
1. Ao finalizar o `setup-termux.sh`, ele mostrará o IP local do seu Redmi Note 12 (ex: `http://192.168.1.15:3001`).
2. No sistema **Joaninha Kids**, clique no ícone de engrenagem ⚙️ dentro do Chat da IA e cole esse endereço.

### Opção B: Acesso de Qualquer Lugar (Cloudflare Tunnel Gratuito)
Se quiser usar o sistema fora da loja ou em conexões diferentes, rode no Termux:

```bash
cloudflared tunnel --url http://localhost:3001
```

Ele gerará um link HTTPS seguro (ex: `https://random-name.trycloudflare.com`). Basta colar esse link nas configurações ⚙️ do Chat da IA!

---

## 💻 Como rodar no próprio Computador (Opcional)
Na pasta raiz do projeto, basta rodar:

```bash
npm run ai-server
```
Ou simplesmente rodar `npm run dev` (o Vite já integra o servidor automaticamente!).

