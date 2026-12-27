# Apps Script de la Biblioteca Juan Mouat

Dos proyectos independientes que abren la misma planilla por su ID:

| Carpeta | Para qué sirve | Quién entra |
|---|---|---|
| `panel/` | Panel privado del personal (préstamos, reservas, consultas, novedades) | Solo cuentas con acceso de editor a la planilla |
| `publico/` | API del catálogo del sitio | Cualquiera, sin datos personales |
| `comun/` | Código compartido. Se copia a los dos proyectos con `npm run apps:sync` | |

La planilla es **privada**: no se publica en la web ni se comparte por enlace.

## Primera vez: crear el proyecto del panel (con la planilla de PRUEBA)

Se hace en tu computador, con este repositorio clonado.

1. Activa la API de Apps Script en tu cuenta: <https://script.google.com/home/usersettings> (interruptor en "Activada").
2. Inicia sesión en `clasp`. No hace falta instalarlo: se usa con `npx` (así no pide permisos de administrador en el Mac). Se abre el navegador: elige tu cuenta y acepta.
   ```bash
   npx @google/clasp@3.4.1 login
   ```
3. Crea el proyecto del panel y sube el código. **El orden importa:** `create-script` reemplaza `appsscript.json` por uno básico, sin los permisos ni la configuración del panel. Por eso se restaura desde git **antes** de subir.
   ```bash
   npm install
   npm run apps:sync
   cd apps-script/panel
   npx @google/clasp@3.4.1 create-script --type standalone --title "Biblioteca Mouat - Panel (PRUEBA)"
   git checkout -- appsscript.json
   npm run apps:verificar
   npx @google/clasp@3.4.1 push --force
   npx @google/clasp@3.4.1 open-script
   ```
   `create-script` deja un archivo `.clasp.json` con el ID del proyecto. Ese archivo **no se sube a GitHub** (está en `.gitignore`).
   `npm run apps:verificar` falla si `appsscript.json` no tiene la configuración correcta, así que si algo salió mal no se sube.
4. En el editor que se abrió: **Configuración del proyecto** (engranaje), **Propiedades de la secuencia de comandos**, **Agregar propiedad**:
   - Propiedad: `PLANILLA_ID`
   - Valor: el ID de la planilla (el texto largo entre `/d/` y `/edit` en su dirección).
5. En el editor, arriba elige la función **`instalar`** y pulsa **Ejecutar**. La primera vez pide permisos: **Revisar permisos**, elige tu cuenta, y si aparece "Google no verificó esta app" pulsa **Configuración avanzada** y **Ir a Biblioteca Mouat - Panel (no seguro)**. Es tu propio proyecto.
6. Abre la planilla: deben existir las pestañas Libros, Personas, Prestamos, Reservas, Consultas, Historial y Config. En **Config**, escribe el correo de avisos en `correo_avisos`.

`instalar` se puede ejecutar de nuevo cuando quieras: no duplica ni borra datos.

## Qué hace `instalar`

- Crea las pestañas que falten, con sus columnas, formatos y listas desplegables.
- Pone la planilla en zona horaria America/Santiago.
- La primera vez, copia el catálogo de la pestaña original (`Sheet1`) a **Libros**, con los mismos números, marcados como ya anunciados. No toca ni borra `Sheet1`.
- Crea un disparador que numera solo los libros nuevos que se peguen en Libros sin número. Los números nunca se reutilizan.

## Si `appsscript.json` quedó pisado

Síntoma: el proyecto en Google no tiene los permisos del panel, o `git status` muestra `appsscript.json` modificado sin que lo hayas tocado. Solución, dentro de `apps-script/panel`:

```bash
git checkout -- appsscript.json
npm run apps:verificar
npx @google/clasp@3.4.1 push --force
```

Después, en el editor, vuelve a ejecutar `instalar` y acepta los permisos nuevos.

## Cambios en el código compartido

Edita siempre `comun/`, no las copias `comun_*.js`. Después:

```bash
npm run apps:sync
npm run test:apps
```
