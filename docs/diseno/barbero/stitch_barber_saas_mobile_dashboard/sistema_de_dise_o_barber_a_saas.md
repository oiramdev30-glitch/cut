---
name: "Navaja & Estilo — Sistema de Diseño"
description: "Sistema de diseño minimalista en tema oscuro para panel SaaS móvil de barberías en México, con superficie casi negra, tarjetas gris carbón y acento cálido en ámbar."
---

## Overview

**Navaja & Estilo** es un sistema de diseño diseñado para dueños de barberías en México que gestionan su negocio desde el celular entre corte y corte. La interfaz transmite precisión artesanal, calma operativa y claridad inmediata: sin ruido visual, con jerarquía tipográfica nítida y una dupla cromática inspirada en el poste clásico de barbería —azul cobalto como acento principal y rojo carmesí como acento secundario puntual— sobre superficies oscuras.

El estilo es **Minimalismo Oscuro Funcional**: fondo casi negro para evitar fatiga visual en jornadas largas, tarjetas en gris carbón con bordes sutiles de 1 px para separar bloques sin sombras pesadas, esquinas redondeadas consistentes (12 px a 16 px) y objetivos táctiles amplios (mínimo 44 px) pensados para usarse con una mano.

## Colors

La paleta parte de neutros profundos (casi negro y gris carbón) para las superficies, texto blanco hueso de alta legibilidad, gris medio para metadatos, **azul cobalto** (`#2563EB` / `#60A5FA`) como color de acento principal para botones, estado activo y cifras clave, y **rojo carmesí** (`#E11D48` / `#FB7185`) como acento secundario puntual de identidad barbería (emblema de marca y señalización de la próxima cita). Los colores semánticos de estado se usan exclusivamente en las etiquetas de citas (confirmada, completada, no asistió, cancelada).

```yaml
colors:
  accent: "#60A5FA"
  on-accent: "#0B0C0E"
  accent-muted: "#172554"
  on-accent-muted: "#93C5FD"
  barber-red: "#E11D48"
  on-barber-red: "#FFFFFF"
  barber-red-muted: "#2D1219"
  on-barber-red-muted: "#FDA4AF"
  status-confirmed: "#34D399"
  status-confirmed-bg: "#102820"
  status-completed: "#94A3B8"
  status-completed-bg: "#1E222A"
  status-noshow: "#FB923C"
  status-noshow-bg: "#2D1D12"
  status-cancelled: "#F87171"
  status-cancelled-bg: "#2E1618"
  light:
    primary: "#1D4ED8"
    on-primary: "#FFFFFF"
    surface: "#FAFAFA"
    on-surface: "#111214"
    surface-container: "#F4F4F5"
    on-surface-variant: "#52525B"
    outline: "#D4D4D8"
  dark:
    primary: "#2563EB"
    on-primary: "#FFFFFF"
    primary-container: "#1D4ED8"
    on-primary-container: "#FFFFFF"
    background: "#0B0C0E"
    on-background: "#F4F4F5"
    surface: "#0B0C0E"
    surface-container-low: "#121316"
    surface-container: "#18191D"
    surface-container-high: "#202228"
    on-surface: "#F4F4F5"
    on-surface-variant: "#9CA3AF"
    outline: "#52525B"
    outline-variant: "#272930"
```

## Typography

Se utiliza **Inter** en toda la jerarquía tipográfica por su legibilidad excepcional en pantallas móviles pequeñas y su soporte nativo de cifras tabulares (`tabular-nums`) para horarios, conteos e ingresos en pesos mexicanos (`$`).

Icons: Lucide

```yaml
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.4px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: -0.3px
  headline-lg-mobile:
    fontFamily: "Inter"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: -0.1px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.2px
```

## Layout & Spacing

Diseño **mobile-first** optimizado para ancho de **390 px**, con retícula fluida de 1 a 2 columnas según densidad (2 columnas iguales para las tarjetas de resumen KPI, 1 columna para listas de citas y tarjetas operativas). Escala base de 4 px / 8 px con margen lateral de 16 px (`page-margin`) y separación entre secciones de 20 px a 24 px. Todos los elementos interactivos garantizan una altura o área mínima táctil de **44 px**. La navegación inferior permanece fija con espacio inferior suficiente en el contenedor principal para evitar solapamientos.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 24px
  page-margin: 16px
```

## Elevation & Depth

Jerarquía por **capas tonales y bordes sutiles** en lugar de sombras paralelas: el lienzo base es casi negro (`#0B0C0E`), las tarjetas principales elevan un paso a gris carbón (`#18191D`) con borde de 1 px (`#272930`) y los elementos internos interactivos o chips usan `#202228`. Se prohíben sombras pesadas, brillos neón y desenfoques de vidrio (`backdrop-blur`) sobre contenido que compitan con la lectura rápida.

## Shapes

Esquinas redondeadas consistentes entre **12 px y 16 px**: las tarjetas principales y contenedores de resumen usan `16px` (`rounded-lg`), los botones, filas internas y tarjetas compactas usan `12px` (`rounded-md`), y las etiquetas de estado o avatares usan `9999px` (`rounded-full`).

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Transiciones rápidas y sobrias (`120ms` a `200ms`) para retroalimentación táctil en botones, copia de enlace y colapso/expansión de la tarjeta de primeros pasos. Solo se animan `transform`, `opacity` y color; nada se anima de forma continua ni decorativa.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tono:** Cercano, directo y profesional en **español de México** (tuteo amable: "Buen día", "Copia tu enlace", "Nueva cita").
- **Mayúsculas:** Tipo oración (*Sentence case*) en títulos, botones y etiquetas.
- **Formato numérico:** Pesos mexicanos con símbolo `$` y separador de miles (`$3,450`), horarios en formato 24 h o 12 h claro (`14:30`, `15:15`).
- **Estados:** Etiquetas breves de una o dos palabras (`Confirmada`, `Completada`, `No asistió`, `Cancelada`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Accordion** → `@components/accordion.html` — `accordion-single`, `accordion-group`
- **Avatar** → `@components/avatar.html` — `avatar-image`, `avatar-editable`
- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **List** → `@components/list.html` — `list-single`, `list-two-line`, `list-leading-icon`, `list-trailing-action`, `list-interactive`, `list-interactive-2`
