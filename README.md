# Hexis

App de treino (musculação) feito como PWA pro iPhone. Funciona offline, guarda tudo no aparelho e instala pela tela inicial do Safari.

> ἕξις (hexis): pra Aristóteles, a disposição que você constrói pela repetição.

## Rodar no PC

```bash
npm install
npm run dev        # http://localhost:3000
```

Pra testar no iPhone na mesma rede Wi-Fi: `npm run dev -- -H 0.0.0.0` e abra `http://IP-DO-PC:3000` no Safari.
(O service worker e a instalação offline só ligam no build de produção com HTTPS, ou seja, na Vercel.)

## Publicar (Vercel, grátis)

1. Suba esta pasta pra um repositório no GitHub.
2. Em vercel.com → Add New → Project → importe o repositório → Deploy (não precisa mudar nada).
3. No iPhone, abra o link no Safari → Compartilhar → Adicionar à Tela de Início.

Cada `git push` publica uma nova versão automaticamente.

## Estrutura

```
src/
  app/                 telas (Hoje, Fichas, Editor, Exercícios, Treino, Progresso, Ajustes)
  components/          UI, seletor de exercícios, timer de descanso, tab bar
  lib/db.ts            banco local (IndexedDB/Dexie), schema pronto pra sync
  lib/seed.ts          biblioteca com ~110 exercícios
  lib/workout.ts       regras do treino (iniciar, séries, finalizar, próxima ficha)
  lib/backup.ts        exportar/importar JSON
public/sw.js           service worker (offline)
```

## Roadmap

- [x] Fase 1: PWA, biblioteca, fichas, registro de séries, timer de descanso, histórico, backup
- [x] Fase 2: gráficos de evolução, recordes, calendário + sequência, metas, sugestão de progressão
- [ ] Fase 3: medidas e fotos, notificação de descanso com tela bloqueada (Web Push)
- [ ] Fase 4: sincronização na nuvem (Supabase)
