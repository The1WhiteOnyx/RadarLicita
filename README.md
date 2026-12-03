# ◉ RadarLicita

**As licitações certas para a sua pequena empresa, com a habilitação em dia.**

Projeto da AV2 de Inovação e Startups (Análise e Desenvolvimento de Sistemas).

## O problema

Micro e pequenas empresas (ME/EPP) querem vender para o governo, mas:

- os editais se espalham por dezenas de portais (PNCP, Compras.gov.br, BLL, Licitanet, portais municipais) e o dono não tem tempo de olhar todos os dias;
- quando encontra um edital, muitas vezes falta pouco para a sessão;
- uma certidão vencida no dia da sessão (FGTS, CNDT, Federal, Estadual, Municipal) leva à **inabilitação**, mesmo com o menor preço.

## A solução (MVP)

| Funcionalidade | Dor que resolve | Status |
|---|---|---|
| **Radar de editais** com nota de aderência de 0 a 100% (palavras-chave, UF, faixa de valor, exclusividade ME/EPP) | Busca manual em vários portais | Pronto |
| **Cofre de certidões** com validade e aviso de vencimento | Inabilitação por certidão vencida | Pronto |
| **Checagem de habilitação por edital**: avisa se alguma certidão vence antes da sessão | Descobrir o problema tarde demais | Pronto |
| **Minhas licitações**: funil Em análise → Proposta enviada → Em disputa → Ganhou/Perdeu | Controle em planilha ou caderno | Pronto |
| **Alertas** com resumo diário e envio pelo WhatsApp (link `wa.me`) | Perder prazos | Pronto |
| Importação automática do **PNCP** (API pública de consulta) | Cobertura nacional | Beta |
| Envio automático diário (WhatsApp Business API), leitura do edital por IA, relatório de taxa de vitória | — | Futuro |

## Arquitetura

```
 Navegador (HTML + CSS + JavaScript puro)
        │  fetch / JSON
        ▼
 API REST — Node.js + Express  ──────►  API pública do PNCP (editais abertos)
        │                         └────►  WhatsApp (link wa.me com o resumo)
        ▼
 Persistência em arquivo JSON (data/db.json)
 Hospedagem: Render (plano gratuito)
```

- **Frontend:** `public/` (sem framework e sem etapa de build)
- **Backend:** `server.js` e `src/` (`score.js` = regra de aderência e habilitação; `pncp.js` = integração; `db.js` = persistência; `seed.js` = base de demonstração)
- **Testes:** `test/` com o executor nativo do Node (`node --test`)

## Como rodar localmente

Requisito: **Node.js 20 ou superior**.

```bash
npm install
npm start
# abra http://localhost:3000
```

Conta de demonstração (já vem preenchida na tela de login):

- e-mail: `marcos@limpamais.com.br`
- senha: `radar2026`

Rodar os testes:

```bash
npm test
```

Restaurar a base de demonstração (as datas são recalculadas a partir de hoje):

```bash
curl -X POST http://localhost:3000/api/demo/reset
```

## Como publicar (Render, gratuito)

1. Suba este repositório no GitHub.
2. Em [render.com](https://render.com), clique em **New → Blueprint** e escolha o repositório (o arquivo `render.yaml` já configura tudo).
3. Aguarde o deploy e abra a URL gerada (`https://radarlicita-xxxx.onrender.com`).

> No plano gratuito o serviço "dorme" após 15 minutos sem acesso; abra o link 1 a 2 minutos antes da apresentação.

## Principais rotas da API

| Método | Rota | Descrição |
|---|---|---|
| POST | `/api/login` / `/api/cadastro` | Autenticação (senha com hash scrypt) |
| GET/PUT | `/api/me`, `/api/perfil` | Perfil de busca do fornecedor |
| GET | `/api/radar?minScore=60&uf=CE` | Editais abertos ordenados por aderência e prazo |
| GET | `/api/editais/:id` | Detalhe com motivos da aderência e situação da habilitação |
| POST | `/api/pncp/atualizar` | Importa editais abertos do PNCP para as UFs do perfil |
| GET/POST/PUT/DELETE | `/api/pipeline` | Minhas licitações |
| GET/POST | `/api/certidoes` | Cofre de certidões |
| GET | `/api/alertas` | Resumo de alertas e link do WhatsApp |

## Telas

| Radar | Detalhe do edital |
|---|---|
| ![Radar](docs/telas/radar.png) | ![Edital](docs/telas/edital.png) |

| Minhas licitações | Certidões | Alertas |
|---|---|---|
| ![Minhas licitações](docs/telas/minhas-licitacoes.png) | ![Certidões](docs/telas/certidoes.png) | ![Alertas](docs/telas/alertas.png) |

## Observação sobre os dados

Os editais da base inicial são **dados de demonstração** (órgãos reais, números e valores fictícios), com datas geradas a partir do dia atual. O botão **"Buscar no PNCP"** importa editais reais pela API pública de consulta do PNCP.
