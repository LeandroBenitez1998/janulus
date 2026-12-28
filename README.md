# Janulus Studio

Estudio local-first para aprender inglés (**A1 → C1**) basado en el **método de permutación de Powell Janulus**, repaso espaciado (**SM-2**), las **4 vías de Paul Nation** en tiempo real, exámenes cronometrados estilo **IELTS** y tutor bilingüe con **Ollama local**.

Su motor de dominio está escrito en **[Blood `0.0.25`](https://blood-lang.org)** y compilado a **WebAssembly** (`engine/`, ABI `v0.6.0`), acompañado por un servidor local opcional de persistencia escrito también en **Blood** con **`http` + `bsqlite`** (`server/`).

## Stack real

| Capa | Tecnología | Detalle |
| --- | --- | --- |
| **Motor de dominio (WASM)** | Blood `0.0.25` → WebAssembly | `12` archivos `.blood` (`5.026` líneas, `176 KB`), `15` símbolos FFI (`src/engine/janulus_engine.wasm`) |
| **Servidor SQLite local (opcional)** | Blood `0.0.25` (`http` + `bsqlite`) | `2` archivos `.blood` (`457` líneas, `15 KB`), binario nativo en `data/janulus-server` (`127.0.0.1:3001`) |
| **Interfaz web** | React 19 + Vite 8 + CSS puro | Router SPA `/` (`9` secciones), dashboard glass editorial en `/` y `/progreso`, Web Speech API y `MediaRecorder` |
| **IA local (opcional)** | Ollama | Prof. Julian bilingüe, roleplay, retelling y feedback de exámenes (`qwen3.5:0.8b`, `gpt-oss:20b`) |
| **Pipeline de contenido** | Python (`scripts/content/`) | Generadores portables y validadores para regenerar `public/data/` en local |

> **Nota sobre GitHub Languages:** GitHub Linguist todavía no reconoce la extensión `.blood`, por eso la barra lateral de GitHub muestra solo JavaScript, CSS, Python y Shell aunque el repositorio contiene **5.483 líneas (`191.7 KB`) de código Blood**.

## Secciones

- **`/` (`Hoy`)**: coach diario con modos `18 / 60 / 120 min`, metas diarias por vía, bloques accionables, racha y misiones del día.
- **`/practica`**: generación de matrices en `+`, `−` y `?` vía Blood/WASM, modos `ES → EN`, `Hueco` y `Leer / Shadowing`, trampas L1→L2 y calificación SM-2.
- **`/oido`**: dictado con diff LCS en Blood/WASM, detección de *connected speech*, shadowing con grabación local y clips de YouTube.
- **`/habla`**: **Prof. Julian** bilingüe (contexto real del progreso), roleplay dirigido, resumen de historias y registro de errores.
- **`/estudio`**: gramática formateada, workbook vinculado, vocabulario y biblioteca IELTS con navegación por árbol (`BranchedMenu`).
- **`/examenes`**: parciales/finales por etapa y simulacros cronometrados con rúbrica determinística en Blood + feedback opcional de Ollama.
- **`/matriz`**: editor de bloques `sujeto × patrón × acción` persistido sin perder el progreso SRS.
- **`/progreso`**: dashboard glass con gráfico real de flujo (`Input` vs `Output + Fluidez`), metas por vía (`Hoy` / `Total`), retención real, leeches, skyline, respaldo `.json`, exportación a **Anki `.tsv`** y sincronización **SQLite local**.
- **`/docs`**: guía del método y criterios de aprendizaje.

## Cómo ejecutar

Requisitos: [Bun](https://bun.sh).

```bash
bun install
bun run dev        # desarrollo en http://localhost:5173
bun run lint       # oxlint
bun test           # suite de tests (68 tests)
bun run build      # build de producción en dist/
```

El WASM ya compilado vive en `src/engine/janulus_engine.wasm`, así que **no necesitas Blood para usar la app**.

### Persistencia local con Blood + `bsqlite` (opcional)

Por defecto todo se guarda en `localStorage` (con respaldo manual `.json` e indicador semanal en `/progreso`). Para activar sincronización automática contra SQLite local (`data/janulus.sqlite`, excluido de git):

```bash
bun run server:build   # compila server/ con Blood 0.0.25 -> data/janulus-server
bun run server:start   # inicia HTTP en http://127.0.0.1:3001
```

Con el servidor levantado, Vite hace proxy de `/api → http://127.0.0.1:3001` y la app hidrata/sincroniza automáticamente las 17 claves `janulus.*` (incluyendo flush al cerrar la pestaña).

### Recompilar el motor Blood (WASM)

Solo si modificas `engine/*.blood`. Requiere Blood `0.0.25+` y, en macOS, `llvm` + `lld` (`wasm-ld`) de Homebrew:

```bash
bun run engine:test    # pruebas nativas de Blood (27 tests)
bun run engine:build   # test + build -> src/engine/janulus_engine.wasm
```

### Datos de estudio (`public/data/`)

Los JSON de `public/data/` se generan a partir de material de estudio de terceros (PDFs y Excel), por lo que **están excluidos del repositorio público** vía `.gitignore`. Para regenerarlos en local, coloca tus archivos fuente en `sources/` (o define `JANULUS_SOURCES_DIR` y `JANULUS_IELTS_DIR`) y ejecuta:

```bash
bash scripts/content/build_all.sh
python3 scripts/content/build_excel_matrices.py
python3 scripts/content/build_ielts_vocab.py
python3 scripts/content/build_ielts_guides.py
python3 scripts/content/build_ielts_tests.py
python3 scripts/content/validate_ielts.py
```

## Arquitectura

```text
engine/                     Blood 0.0.25 -> WASM (ABI v0.6.0, 15 símbolos FFI)
  main.blood                generación v1/v2, diff LCS, SM-2 base y janulus_root
  strands.blood             cálculo de las 4 vías de Paul Nation
  coach.blood               calendario gregoriano, racha, semana y plan diario
  gamification.blood        XP, niveles, rangos, combos, misiones y freezes
  srs.blood                 glosas legacy, sugerencia de grado, stats y preview
  listening.blood           connected speech, parser SRT/VTT/YouTube y IDs
  voices.blood              filtrado y ranking de voces naturales
  science.blood             trampas L1->L2, cloze, maestría y placement
  exams.blood               puntaje objetivo, rúbrica heurística y floor IELTS
  format.blood              formateo editorial de gramática e IELTS
  tutor_context.blood       guía contextual, roadmap y estado de Prof. Julian
server/                     Blood 0.0.25 native binary (http + bsqlite)
  main.blood                GET /api/health, GET/PUT /api/state (loopback only)
src/
  engine/janulus_engine.wasm   binario compilado
  engine.js                    bootstrap síncrono (initEngine + invokeJsonSync)
  dbSync.js                    autoguardado en tiempo real hacia SQLite local
  backup.js                    backup JSON, frescura semanal y export Anki TSV
  GlassDashboard.css           estilo editorial glass para / y /progreso
  components/                  vistas React (40 componentes)
scripts/
  build-engine.sh              compila engine/ -> WASM
  content/                     pipeline Python portable
```

## Versionado

Este proyecto sigue **SemVer** con tags en Git y GitHub Releases:

- **`v0.0.1`** — motor completo de lógica pura en Blood `0.0.25` (ABI `v0.6.0`), servidor local `http` + `bsqlite` con autoguardado, metas diarias por vía, dashboard editorial glass en `/` y `/progreso`, recuperación de glosas legacy en SRS y pipeline de contenido sanitizado para repositorio público.

## Alcance y límites

Janulus acelera la automatización de estructuras, el hábito diario y el seguimiento objetivo de las 4 vías, pero **no reemplaza** el input nativo extenso ni la conversación real con personas. Las voces sintéticas y la IA local funcionan como andamiaje de práctica diaria.
