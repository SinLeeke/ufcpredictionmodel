# Cómo contribuir

## Commits

Formato [Conventional Commits](https://www.conventionalcommits.org/es/) en español:

```
tipo(ámbito): qué cambia, en presente (máx. 72 caracteres)

Por qué cambia. Si se midió, el número y en cuántos períodos.
```

- **Tipos:** `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `revert`.
- **Ámbitos:** `cuotas`, `mercado`, `cartelera`, `peleadores`, `perfil`, `rankings`,
  `inicio`, `vivo`, `carga`, `fotos`, `modelo`, `datos`, `scraping`, `ui`, `scripts`.
  Usa `ui` solo si el cambio cruza varias secciones; si es de una, nómbrala.
- Para usar la plantilla una vez por clon: `git config commit.template .gitmessage`.

## Ramas

Tres niveles, nada más:

| Rama | Para qué | Quién escribe |
|---|---|---|
| `main` | Lo que está desplegado en producción (Vercel). | Solo entra desde `dev` por pull request. |
| `dev` | Integración: todo lo terminado y probado que va a la próxima entrega. | Solo entra desde ramas de trabajo por pull request. |
| `feat/<tema>`, `fix/<tema>`, `docs/<tema>`, `chore/<tema>` | Una implementación concreta. | Se crea **desde `dev`** y vuelve a `dev`. |

```
git switch dev && git pull
git switch -c feat/parlay        # una rama por tema, siempre desde dev
# ...commits...
git push -u origin feat/parlay
gh pr create --base dev          # el PR va a dev, nunca directo a main
```

- Nada de nombres aleatorios en el remoto (`claude/...`, `worktree-...`, `ola/...`):
  las ramas de agentes se integran en local a su rama de tema y no se suben.
- Una rama de tema se integra a `dev` con `git merge --squash` (un commit con buen
  mensaje) y se borra del remoto al cerrarse el PR.
- Para publicar: PR de `dev` a `main` con merge normal (no squash), así `main` y
  `dev` comparten historia. `main` no se reescribe ni recibe commits directos.
- Un arreglo urgente de producción sale de `main` como `fix/<tema>`, entra a `main`
  por PR y después se integra también a `dev`.

## Antes de integrar

Las tres suites, desde la raíz:

```
python -m unittest discover -s tests
node --test tests/*.test.cjs
node tests/test_analisis.js
```

Ningún test escribe en `data/ufc.db` (usa `tests/util.aislar_base`). Para cambios
en el modelo, la regla de `CLAUDE.md`: nada entra sin medirse en varios períodos.
