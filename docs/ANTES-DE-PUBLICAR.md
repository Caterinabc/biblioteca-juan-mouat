# Antes de publicar

Mientras falte algo de esta lista, `npm run revisar-publicacion` detiene la publicación y dice qué falta. Las pruebas locales (`npm run dev` y `npm run build`) siguen funcionando.

**No saltes esa revisión sin preguntar antes.**

## 1. Correo de la biblioteca
- [ ] Hoy el correo es **provisional y personal**. Cámbialo por el definitivo.
- [ ] En la planilla: pestaña **Config**, fila `correo_avisos`. Es la única celda que hay que cambiar allí.
- [ ] En el sitio: `CORREO_BIBLIOTECA` en `src/config.ts` (escríbelo ahí solo cuando sea el definitivo, porque el repositorio es público).
- [ ] Revisa que el correo de respuesta (`replyTo`) de los correos a lectores sea el definitivo. Sale de `correo_avisos`.
- Mientras sea provisional, conserva la etiqueta `+bjm`: un filtro de Gmail la usa.

## 2. Dirección de la biblioteca
- [ ] En la planilla: Config, fila `direccion`.
- [ ] En el sitio: `PENDIENTE_DIRECCION` en `src/config.ts` (se usa si la planilla no responde).

## 3. Enlace de Google Maps
- [ ] En la planilla: Config, fila `enlace_maps`.
- [ ] En el sitio: `PENDIENTE_MAPS` en `src/config.ts`.

## 4. Significado de "Wanglen ñi Trawun"
- [ ] Lo escribes tú. `PENDIENTE_SIGNIFICADO` en `src/config.ts`. No se traduce ni se inventa.

## 5. Correos a lectores
- [ ] Revisar todos los textos juntos (reserva confirmada, recordatorio, novedades). Están en un solo lugar: `apps-script/comun/correos.js`.

## 6. Antes de publicar el Apps Script definitivo
- [ ] Config: `correo_avisos`, `direccion` y `enlace_maps` con datos reales.
- [ ] La planilla sigue privada (compartida solo con el personal, nunca por enlace).
