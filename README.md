# aurum 💰

> Acompanhamento pessoal de investimentos — simples, bonito e direto ao ponto.

Um PWA (Progressive Web App) para registrar rentabilidades mensais, visualizar a evolução patrimonial e comparar com benchmarks de mercado. Desenvolvido para uso pessoal, sem dependência de backend ou banco de dados.

---

## ✨ Funcionalidades

- **Carteira** — visão geral do patrimônio total com breakdown por moeda (BRL, USD, EUR), cards por fundo com sparklines e histórico mensal expansível
- **Resumo** — gráficos de evolução patrimonial e rentabilidade acumulada, com filtro por mês
- **Benchmarks** — comparação visual entre seus fundos e indicadores de mercado (CDI, IPCA, S&P 500, Selic, Dólar), com dados buscados via IA
- **Registrar** — formulário rápido para inserir valor e rentabilidade mensal de cada fundo

---

## 📁 Estrutura

```
aurum/
├── investimentos.html        # PWA standalone (HTML/CSS/JS puro)
├── investimentos-preview.jsx # Componente React com aba de Benchmarks
└── README.md
```

---

## 🚀 Como usar

### Opção 1 — HTML standalone (mais simples)

Basta abrir o arquivo `investimentos.html` no navegador. Nenhuma instalação necessária.

```bash
# Clone o repositório
git clone https://github.com/seu-usuario/aurum.git
cd aurum

# Abra no navegador
open investimentos.html
```

### Opção 2 — Instalar como PWA no iPhone

1. Abra `investimentos.html` no **Safari**
2. Toque em **Compartilhar** → **Adicionar à Tela de Início**
3. O app aparece como ícone nativo na home

### Opção 3 — Hospedar com GitHub Pages

1. Vá em **Settings → Pages** no repositório
2. Selecione a branch `main` e pasta `/ (root)`
3. Acesse via `https://seu-usuario.github.io/aurum`

---

## 🏦 Fundos configurados

| Fundo | Moeda |
|---|---|
| Fundo de Emergência | BRL |
| T-Bond Brazil | BRL |
| T-Bond USA | USD |
| Eurobond | EUR |
| Baixo Risco | USD |
| Alto Risco | USD |

Para adicionar ou editar fundos, altere o array `FUNDS` e o objeto `SEED` no início do arquivo.

---

## 📊 Benchmarks

Os dados de benchmarks são buscados automaticamente via **Claude API** (Anthropic) ao abrir a aba. Em caso de indisponibilidade, o app usa valores estimados como fallback.

Benchmarks disponíveis:

| Indicador | Descrição |
|---|---|
| CDI | Certificado de Depósito Interbancário |
| IPCA | Inflação oficial brasileira |
| S&P 500 | Índice das 500 maiores empresas dos EUA |
| Selic | Taxa básica de juros do Brasil |
| Dólar | Variação cambial BRL/USD |

---

## 🎨 Stack & Design

- **HTML/CSS/JS puro** — sem frameworks, sem build step
- **React JSX** — versão alternativa com componentes separados
- **Chart.js** — gráficos via CDN
- **Google Fonts** — Playfair Display + DM Sans + DM Mono
- **localStorage** — persistência de dados no dispositivo
- Tema escuro com identidade dourada (`#c9954a`)

---

## 🔧 Personalização

### Trocar os dados iniciais

No arquivo `investimentos.html`, localize o objeto `SEED` e ajuste os valores:

```js
const SEED = {
  emergencia: {
    values: [18101.67, ...],  // valor do patrimônio a cada mês
    returns: [0.80, ...]      // rentabilidade % a cada mês
  },
  // ...
};
```

### Adicionar um novo fundo

```js
// 1. Adicione no array FUNDS
{ id: "novo_fundo", name: "Meu Novo Fundo", currency: "BRL", symbol: "R$", ... }

// 2. Adicione os dados no objeto SEED
novo_fundo: { values: [...], returns: [...] }
```

---

## 📄 Licença

Uso pessoal. Sinta-se livre para adaptar.

---

*Feito com ☕ e Claude*
