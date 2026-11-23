# Control Financiero Dashboard

Un dashboard financiero personal elegante, minimalista y de alto rendimiento inspirado en estética oscura con acentos cream (`#F5EFE6`), tipografía `Plus Jakarta Sans` y números en `JetBrains Mono`.

## 🚀 Características Principales

- **Inicio Limpio desde Cero (0)**: Todos los saldos, ahorros, gastos, inversiones, metas y recordatorios arrancan limpios y se guardan reactivamente en almacenamiento local persistente (`localStorage`).
- **Métrica de Límite de Gasto Mensual**:
  - Indicador circular interactivo con el porcentaje consumido del límite de gasto del mes.
  - Configuración y edición del presupuesto máximo mensual.
- **Calendario Ancho & Monocromático**:
  - Vista de calendario amplia situada en la parte superior.
  - Al hacer clic en cualquier día o en el botón de programación, se abre un modal animado para registrar recordatorios de fechas de pago con concepto, monto y moneda.
- **Metas de Ahorro con Distribución Porcentual**:
  - Ubicado directamente debajo del calendario.
  - Gráfica de barras verticales que calcula dinámicamente qué porcentaje del fondo de ahorros se destina a cada meta (e.g. Carro, Casa, Viaje, etc.).
- **Próximos Pagos (Recordatorios Cercanos)**:
  - Widget que muestra automáticamente los 2 recordatorios de pago más cercanos.
- **Dinero Invertido con Conversión Dual & Gráfica de Pastel (Pai)**:
  - Registro de activos con selección de moneda (Dólares `$` o Quetzales `Q`).
  - Desglose con cálculo automático del activo predominante ("En qué tenemos más invertido").
  - Gráfica SVG interactiva de pastel (Pai/Donut) con hover interactivo.
  - Conversión en tiempo real entre USD y GTQ (tasa de cambio estándar: 1 USD = 7.80 GTQ).
- **Movimientos Recientes**:
  - Puntos de estado monocromáticos y limpios:
    - 🟢 Verde para Ingresos
    - 🔴 Rojo para Gastos
    - ⚪ Blanco para Ahorros
  - Filtros por categoría y botón de transferencia directa de ingresos hacia ahorros.
- **Diseño Adaptativo Móvil**:
  - Totalmente optimizado para dispositivos móviles con barra de navegación flotante inferior.
  - Interfaz táctil, tipografías escalables y modales fluidos.

## 🛠️ Tecnologías

- HTML5 Semántico
- Tailwind CSS v3 (JIT Engine via CDN)
- Google Fonts (`Plus Jakarta Sans`, `JetBrains Mono`)
- JavaScript Vanilla ES6+ reactivo y optimizado
- LocalStorage persistente con versionado

## 🌐 Despliegue

Este proyecto está desplegado con GitHub Pages en la rama `main`.
