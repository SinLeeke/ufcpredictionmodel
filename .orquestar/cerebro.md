# Cerebro — ufc_predictor (ufcpredictionmodel)

Máximo ~60 líneas. Solo lo que NO se deduce leyendo el código.

## Estado
- 2026-11-29 — Encargo "web premiada + lista para publicar" en 6 olas. Ola 1 (diagnóstico, sin tocar código) en curso. Paradas: P1 tras ola 1, P2 tras ola 2, P3 tras la primera vista final.

## Decisiones
- 2026-11-29 — Olas en paralelo con ola.py y worktrees; rol diseno siempre Claude Opus — lo pidió el usuario.
- 2026-11-29 — Copia de models/ en backups/pre-ola1-2026-11-29 antes de la ola 1 — los worktrees enlazan data/ y models/ reales (junction).

## Convenciones no obvias
- Todo se corre con `python -m` desde la raíz (ver CLAUDE.md del repo).
- data/, models/, outputs/ no se versionan: en un worktree no existen salvo que se enlacen con "compartir".

## Cuidado
- backtest_valor.py y backtest_metodo.py ESCRIBEN pkl en models/: no correrlos en experimentos.
- Con UFC_DB global se rompe test_storage (parchea C.ROOT).
- CLAUDE.md del repo lista ideas ya medidas que fallaron (Glicko-2, flag 5 asaltos, calibración post-hoc): el encargo pide reevaluar algunas; preguntar al usuario en P1.
- Ya existe un plan de Fase 3 SQLite (backups/entregables-2026-10-04/plan-fase3.md, Q-1..Q-8 respondidas) que se cruza con la base de la ola 2.
