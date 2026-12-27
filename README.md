# Biblioteca Juan Mouat

> **ANTES DE PUBLICAR: cambiar el correo personal provisional** y completar la dirección, el enlace a Maps y el significado de "Wanglen ñi Trawun". Mira `docs/ANTES-DE-PUBLICAR.md`.

Catálogo público de la biblioteca (React + Vite, en GitHub Pages) conectado a una planilla de Google.

## Probar en tu computador
```bash
npm install
npm run dev
```

Para probar con la planilla real, crea un archivo `.env.local` (no se sube a GitHub):

```
VITE_API_URL=<dirección de la API publicada>
VITE_CORREO_BIBLIOTECA=<tu correo con la etiqueta +bjm>
```

## Comprobaciones
- `npm run test:apps`: pruebas de la parte de Google.
- `npm run revisar-publicacion`: lista lo que falta antes de publicar.
- `npm run build`: compila el sitio.
- `npm run catalogo:actualizar`: actualiza la copia de respaldo `src/books.ts` desde la planilla publicada.

La parte de Google (panel del personal y API) está en `apps-script/`. Guía: `apps-script/LEEME.md`.
