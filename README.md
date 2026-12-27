# Janulus

App para aprender inglés con el **método de permutación de Powell Janulus**: en lugar de estudiar reglas sueltas, generas y repites en voz alta todas las combinaciones de una matriz de tres bloques.

```
sujeto  ×  modal (intención)  ×  acción
I           should               save some money
She         wants to             learn English
```

El **motor de generación está escrito en [Blood](https://bloodlang.com)** (lenguaje experimental, pre-alpha 0.0.25) y se compila a **WebAssembly**. La interfaz está hecha en **React 19 + Vite 8**.

## Cómo ejecutar

Requisitos: [Bun](https://bun.sh) para instalar dependencias y ejecutar scripts.

```bash
bun install
bun run dev        # desarrollo en http://localhost:5173
bun run build      # build de producción en dist/
bun run preview    # sirve dist/ (por defecto en 4173)
bun run lint       # oxlint
```

El WASM ya compilado vive en `src/engine/janulus_engine.wasm`, así que **no necesitas Blood para usar la app**.

## Datos de estudio (`public/data/`)

Los JSON de `public/data/` se generan a partir de material de estudio de terceros (PDFs y Excel), por lo que **están excluidos del repositorio público** vía `.gitignore`. Si quieres regenerarlos en local, coloca los archivos fuente en `sources/` (o define `JANULUS_SOURCES_DIR` y `JANULUS_IELTS_DIR`) y ejecuta:

```bash
bash scripts/content/build_all.sh
python3 scripts/content/build_excel_matrices.py
python3 scripts/content/build_ielts_vocab.py
python3 scripts/content/build_ielts_guides.py
python3 scripts/content/build_ielts_tests.py
python3 scripts/content/validate_ielts.py
```

## Recompilar el motor Blood

Solo si vas a modificar `engine/main.blood`. Requiere Blood 0.0.25+ en `PATH` (en esta máquina está en `~/.blood/bin`) y, en macOS, `llvm` + `lld` de Homebrew (`/opt/homebrew/opt/llvm/bin/clang`, `/opt/homebrew/bin/wasm-ld`).

```bash
bun run engine:test    # pruebas del lenguaje
bun run engine:build   # ejecuta tests y compila a src/engine/janulus_engine.wasm
```

`scripts/build-engine.sh` exporta `BLOOD_CC` y `BLOOD_WASM_LD` automáticamente si detecta las rutas de Homebrew.

## Qué hace

- **Práctica**: muestra una frase a la vez (sujeto dorado, modal celeste, acción violeta), la lee en voz alta con la Web Speech API, y te deja marcarla como *Repasar* o *La sé*. Atajos: `Espacio` escucha, `→` siguiente, `1` repasar, `2` la sé.
- **Filtros**: todas, pendientes y aprendidas; mazo barajado de forma determinista.
- **Matriz**: editor de las tres columnas (agregar/eliminar filas, sujeto en tercera persona con conjugación automática del modal, pistas en español). Por defecto 6 sujetos × 6 modales × 12 acciones = **432 frases**.
- **Progreso**: porcentaje aprendido, estados y listas agrupadas, con opción de reiniciar.

Los datos (matriz, progreso, voz, velocidad) se guardan en `localStorage`. El progreso se indexa por el texto en inglés de la frase, así que editar la matriz no borra lo aprendido en las frases que siguen existiendo.

## Arquitectura

```
engine/
  package.blood            manifiesto (declara los símbolos exportados)
  main.blood               motor: expansión de la matriz, JSON, ABI, tests
src/
  engine/janulus_engine.wasm   motor compilado (generado)
  engine.js                carga el WASM y expone generatePhrases(matrix)
  data.js                  matriz por defecto, persistencia, helpers
  useSpeech.js             Web Speech API (voces, velocidad)
  App.jsx                  shell, pestañas, estado y progreso
  components/
    PracticeView.jsx       tarjeta de práctica, filtros y calificación
    MatrixView.jsx         editor de la matriz
    ProgressView.jsx       panel de progreso
scripts/build-engine.sh    compila Blood → WASM
```

### ABI del WASM

```c
janulus_generate(input_ptr, input_len, out_ptr, out_len) -> u32
```

Recibe un JSON `{"subjects":[...],"modals":[...],"actions":[...]}` y devuelve las frases en JSON. El valor de retorno es la cantidad de bytes necesarios: si no caben en `out_len`, el cliente reintenta con un buffer más grande; los errores vuelven como `{"error":"..."}`. `src/engine.js` administra la memoria con `blood_alloc` / `blood_free`.

### Reglas de conjugación

Cada sujeto tiene `third: true/false`. Cada modal tiene forma base (`want to`) y tercera persona (`wants to`). Si el sujeto es tercera persona se usa la forma de tercera persona; el verbo de la acción no se conjuga. Las pistas en español son literales, bloque a bloque (`yo · querer · aprender inglés`), no traducciones completas.

## Alcance y límites

El método sirve para automatizar estructuras frecuentes mediante repetición masiva, no para reemplazar escucha extensiva, lectura ni gramática avanzada. Esta versión cubre frases afirmativas con sujeto + modal + acción; quedan fuera negativas, preguntas, tiempos compuestos y repetición espaciada programada (tipo Anki).

## Ideas para seguir

- Programación de repaso espaciado (SM-2 simplificado) y modo de solo escucha.
- Formas negativas e interrogativas como bloques opcionales.
- Exportar/importar matriz y progreso, o exportar a Anki.
- Empaquetado de escritorio con Tauri (se descartó por ahora).
