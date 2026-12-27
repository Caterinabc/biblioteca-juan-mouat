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
2. Instala `clasp` (necesita Node 20 o más) e inicia sesión:
   ```bash
   npm install -g @google/clasp
   clasp login
   ```
   Se abre el navegador: elige tu cuenta y acepta los permisos.
3. Crea el proyecto del panel y sube el código:
   ```bash
   npm install
   npm run apps:sync
   cd apps-script/panel
   clasp create-script --type standalone --title "Biblioteca Mouat - Panel (PRUEBA)"
   clasp push --force
   clasp open-script
   ```
   `clasp create-script` deja un archivo `.clasp.json` con el ID del proyecto. Ese archivo **no se sube a GitHub** (está en `.gitignore`).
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

## Cambios en el código compartido

Edita siempre `comun/`, no las copias `comun_*.js`. Después:

```bash
npm run apps:sync
npm run test:apps
```
