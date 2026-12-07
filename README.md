# Hexis

App de treino (musculação) feito como PWA pro iPhone. Funciona offline, guarda tudo no aparelho e instala pela tela inicial do Safari.

> ἕξις (hexis): pra Aristóteles, a disposição que você constrói pela repetição.

## Rodar no PC

```bash
npm install
npm run dev        # http://localhost:3000
```

Pra testar no iPhone na mesma rede Wi-Fi: `npm run dev -- -H 0.0.0.0` e abra `http://IP-DO-PC:3000` no Safari.
(O service worker, a instalação offline e as notificações só ligam no build de produção com HTTPS, ou seja, na Vercel.)
Pra testar as notificações localmente, copie `.env.example` pra `.env.local` e preencha.

## Publicar (Vercel, grátis)

1. Suba esta pasta pra um repositório no GitHub.
2. Em vercel.com → Add New → Project → importe o repositório.
3. Antes de clicar em Deploy, abra **Environment Variables** e cole as variáveis abaixo.
4. Deploy. No iPhone, abra o link no Safari → Compartilhar → Adicionar à Tela de Início.

Cada `git push` publica uma nova versão automaticamente.

### Variáveis de ambiente (notificação de fim do descanso)

Gere as chaves no seu PC com `npm run vapid` e preencha:

| Variável | Valor |
|---|---|
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Public Key gerada |
| `VAPID_PRIVATE_KEY` | Private Key gerada (não compartilhe) |
| `VAPID_SUBJECT` | `mailto:seu-email` |

Opcional, mas recomendado: crie uma conta grátis em console.upstash.com, abra **QStash** e copie:

| Variável | Onde achar |
|---|---|
| `QSTASH_TOKEN` | QStash → Request Builder / Token |
| `QSTASH_CURRENT_SIGNING_KEY` | QStash → Signing Keys |
| `QSTASH_NEXT_SIGNING_KEY` | QStash → Signing Keys |

Sem QStash o aviso funciona igual, mas só pra descansos de até 4min40 e sem cancelamento no servidor.
Com QStash funciona pra qualquer tempo, e pular ou ajustar o descanso cancela o aviso antigo.

Variáveis que começam com `NEXT_PUBLIC_` entram no build: se você adicionar depois, faça um novo deploy (Deployments → Redeploy).

### Ativar no iPhone

1. Abra o Hexis pelo ícone da Tela de Início (no Safari comum o iOS não deixa).
2. Ajustes → Notificações → **Fim do descanso** → Permitir.
3. Toque em "Enviar notificação de teste" e bloqueie a tela: o aviso chega em ~5 s.

## Estrutura

```
src/
  app/                 telas (Hoje, Fichas, Editor, Exercícios, Treino, Progresso, Ajustes)
  components/          UI, seletor de exercícios, timer de descanso, tab bar
  lib/db.ts            banco local (IndexedDB/Dexie), schema pronto pra sync
  lib/seed.ts          biblioteca com ~110 exercícios
  lib/workout.ts       regras do treino (iniciar, séries, finalizar, próxima ficha)
  lib/backup.ts        exportar/importar JSON
  lib/stats.ts         recordes, 1RM estimado, volume semanal, sequência, metas
  lib/progression.ts   sugestão de progressão (progressão dupla)
  lib/body.ts          medidas e fotos (comprimidas no aparelho)
  lib/push.ts          ativar notificações e agendar o aviso de descanso
  app/api/push/*       rotas na Vercel que enviam o Web Push (QStash opcional)
public/sw.js           service worker (offline + notificações)
```

## Roadmap

- [x] Fase 1: PWA, biblioteca, fichas, registro de séries, timer de descanso, histórico, backup
- [x] Fase 2: gráficos de evolução, recordes, calendário + sequência, metas, sugestão de progressão
- [x] Fase 3: medidas e fotos, notificação de descanso com tela bloqueada (Web Push)
- [x] Extras: tipos de série (aquecimento, drop, falha), bi-set, RIR, anotação fixa, imagens de execução, mapa muscular, conquistas, imagem do treino pra story
- [ ] Fase 4: sincronização na nuvem (Supabase)

Imagens dos exercícios: free-exercise-db (domínio público), veja `public/exercicios/CREDITOS.md`.
