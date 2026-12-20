# Radar 2ª Praça

Portal pessoal para garimpar **carros em leilão judicial (2ª praça) no TJSP** e fazer o
"raio-X" de cada lote: edital, processo no e-SAJ, custos reais, FIPE, parcelamento (art. 895 CPC),
revenda e riscos, com veredito **Recomendado / Atenção / Não recomendamos**.

O sistema **busca os lotes sozinho**: visita os leiloeiros, grava os carros judiciais de SP,
consulta o processo no e-SAJ e encontra a FIPE. Você só abre o radar e consulta.

## Rodar

```bash
npm install
npm run build && npm start      # http://localhost:3000 (busca automática a cada 6h)
npm run coletar                 # uma busca agora, pela linha de comando
npm test                        # testes do raio-X, coletores, FIPE, e-SAJ e extrator
```

Os dados ficam em `.data/` (Postgres embutido, PGlite). Para usar um Postgres de verdade
(ex.: em produção), defina `DATABASE_URL`; as migrações rodam sozinhas.

## Busca automática

| Fonte | O que traz |
|---|---|
| Mega Leilões | carros judiciais da listagem, com fotos, edital, processo, praças |
| Grupo Lance / Lance Judicial | idem |
| Portal Zuk | idem |
| Sodré Santoro | carros judiciais; a lista é lida num navegador de verdade (Chromium sem janela), a página do lote vem direto |
| Publicjud | editais do TJSP de vários leiloeiros (inclusive os que bloqueiam robôs) |

Em cada busca: lista os lotes → filtra carros judiciais de SP → abre a página dos novos (e
relê a cada 12h) → evita duplicar o mesmo carro (chassi/placa) → consulta o processo no e-SAJ
(1×/dia) → procura a FIPE (com cache no banco, pois a API tem limite diário).

O que você corrige à mão (marca, modelo, placa, processo, FIPE, anotações, favoritos,
simulação) **não é sobrescrito** pela busca seguinte.

Configuração por variável de ambiente:

| Variável | Padrão | Para quê |
|---|---|---|
| `COLETA_INTERVALO_HORAS` | 6 | intervalo da busca com o servidor ligado |
| `COLETA_AUTOMATICA` | 1 | `0` desliga o agendador embutido |
| `COLETA_LIMITE_DETALHES` | 80 | páginas de lote abertas por fonte em cada busca |
| `COLETA_LIMITE_FIPE` | 200 | consultas à API da FIPE por busca |
| `COLETA_LIMITE_ESAJ` | 40 | processos consultados no e-SAJ por busca |
| `COLETA_PAUSA_MS` | 700 | pausa entre acessos ao mesmo site |
| `CRON_SECRET` | — | protege `GET/POST /api/coletar` |

### Hospedagem sem servidor ligado (ex.: Vercel)

O agendador embutido só funciona com o servidor sempre ligado. Em hospedagem serverless,
chame `/api/coletar` com o cabeçalho `Authorization: Bearer <CRON_SECRET>` a partir de um
agendador (Vercel Schedules, GitHub Actions, cron). Cada chamada trabalha até ~4,5 min e o que
faltar entra na próxima. `?fonte=mega,zuk` limita as fontes.

## Como usar

1. Abra o **Radar**: os lotes chegam sozinhos, com selo **NOVO** nas últimas 48h.
   Em **Coletas** você vê quando foi a última busca e pode clicar em **Buscar agora**.
2. Cada lote tem o processo do **e-SAJ do TJSP** (partes, situação, andamentos) e a **FIPE**.
   Quando a FIPE foi achada automaticamente, confira se a versão bate (dá para trocar).
3. Use **Simular/ajustar** para lance pretendido, débitos, remoção e preço de venda.
4. Siga a **Conferência** (IPVA, multas, leiloeiro oficial, visita…) antes de dar lance.
5. Lote de um site que não é coletado? **Adicionar lote** por link ou texto.
6. Em **Configurações**: comissão, custos padrão, orçamento, entrada disponível e margem desejada.

## Limitações conhecidas

- Sites que bloqueiam acesso automático (Lance Leilões, Leilão
  Eletrônico, Tabaleiloes, Legis, GPAI) não são lidos direto; seus lotes entram pelos editais
  do Publicjud ou por importação manual.
- Freitas Leiloeiro hoje só tem leilões extrajudiciais (bancos): não é coletado.
- O PDF do edital é linkado, mas não lido (fica nos CDNs dos leiloeiros).
- A FIPE automática é uma estimativa da versão mais parecida: confira.
- Processos sigilosos ou migrados para o **eproc** do TJSP não são lidos.
- O raio-X é apoio à decisão: não substitui ler o edital e os autos.
