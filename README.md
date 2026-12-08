# Rumbo — Control financiero personal

Aplicación web personal instalable (PWA) para registrar jornadas de trabajo como repartidor, controlar ingresos y gastos, y consultar el dinero disponible. Está pensada para usar desde el celular o la computadora y guarda la información localmente en el navegador.

## Requisitos

- Node.js 18 o superior
- npm

## Instalación y ejecución

Desde la carpeta del proyecto, ejecutá:

```bash
npm install
npm run dev
```

Vite mostrará la dirección local para abrir la aplicación en el navegador.

## Instalar en el celular

La aplicación está preparada para publicarse gratis en **GitHub Pages** con HTTPS:

1. Creá un repositorio en GitHub y subí el contenido de este proyecto (no hace falta subir `node_modules` ni `dist`).
2. En GitHub, abrí **Settings → Pages** y elegí **GitHub Actions** como fuente de publicación.
3. La acción **Deploy Rumbo to GitHub Pages** publicará la app automáticamente al subir cambios a `main` o `master`. Esperá a que termine correctamente en **Actions**.
4. Abrí la dirección que aparece en **Settings → Pages** desde el celular.

El proyecto usa rutas relativas, así que también funciona en la dirección habitual `https://tu-usuario.github.io/nombre-del-repositorio/`. El modo instalable requiere HTTPS (o `localhost` durante el desarrollo). Una vez publicada, abrí la dirección desde el celular:

- **Android:** abrí el enlace en Chrome y elegí **Instalar app** o **Agregar a pantalla de inicio**. Si aparece el botón **Instalar app** dentro de Rumbo, también podés usarlo.
- **iPhone:** abrí el enlace en Safari, tocá **Compartir** y luego **Añadir a pantalla de inicio**.

Una vez instalada, Rumbo puede abrirse en pantalla completa y cargar la aplicación sin conexión después de la primera visita. Los datos siguen guardándose en el almacenamiento local de ese navegador/dispositivo; la instalación no sincroniza ni transfiere automáticamente registros existentes.

Para generar y probar la versión de producción:

```bash
npm run build
npm run preview
```

En Windows PowerShell, si la política del sistema bloquea `npm.ps1`, podés usar `npm.cmd` en lugar de `npm`:

```powershell
npm.cmd install
npm.cmd run dev
```

## Funcionalidades

- **Dashboard:** resumen de ingresos, gastos, balance, jornadas y promedios; filtros por día, semana, mes o rango personalizado; gráficos y últimas jornadas.
- **Registro diario:** ingresos en efectivo y por transferencia, combustible, gastos de mantenimiento categorizados, gastos varios y observaciones. El resultado neto se actualiza al modificar los importes.
- **Historial:** búsqueda por fecha, filtro mensual, ordenamiento, detalle, edición y eliminación con confirmación. En pantallas pequeñas se presenta como tarjetas.
- **Gastos mensuales:** creación y edición de gastos, vencimientos y estado de pago. Incluye inicialmente Monotributo, Seguro, Celular y Comida, con un total de $ 388.500. Si un gasto fijo ya se anotó dentro de una jornada, se puede marcar para evitar descontarlo dos veces.
- **Objetivos de ahorro:** metas con importe, fecha límite opcional, progreso y sugerencia de ahorro semanal y mensual. Los aportes y retiros son movimientos internos, no gastos operativos.
- **Estadísticas:** ingresos, gastos, neto, porcentajes por categoría, mejor y peor jornada y filtros por período.
- **Exportaciones:** generación de informes PDF, descarga del historial en CSV y copia de seguridad JSON importable.
- **Interfaz:** diseño responsive, navegación lateral en escritorio, navegación inferior en celulares y modo claro/oscuro.

## Guardado y privacidad

Los datos se guardan automáticamente en `localStorage` del navegador. No se envían a un servidor ni se sincronizan con otros dispositivos. Si borrás los datos del navegador o cambiás de dispositivo, podés perder la información; descargá una copia JSON periódicamente desde **Ajustes**.

La aplicación inicia con gastos fijos sugeridos, pero no agrega jornadas ni ingresos ficticios. El balance se calcula a partir de los registros que cargues.

## Tecnologías

- React y TypeScript
- Vite
- Tailwind CSS
- Lucide React
- Recharts
- jsPDF
- LocalStorage
