---
name: "Vértice Acadêmico"
description: "Sistema de design editorial-técnico para plataforma universitária de estudos, simulados e telemetria de desempenho."
---

## Overview

Vértice Acadêmico combina rigor editorial acadêmico com clareza técnica para estudantes universitários de Engenharia e Direito. A interface prioriza leitura confortável de enunciados longos, hierarquia tipográfica nítida e superfícies claras com bordas arquitetônicas de 1px, evitando ruído visual e sombras pesadas.

## Colors

A paleta **Cobalt & Ice** usa azul cobalto profundo (`#0037B0` / `#1D4ED8`) como âncora de foco e ação primária sobre superfícies frias de papel acetinado (`#FAF8FF` / `#FFFFFF`), com carmesim (`#E11D48`) reservado para alertas críticos e marcadores de erro, além de tokens semânticos de acerto e atenção para feedback imediato no simulador.

```yaml
colors:
  accent: "#E11D48"
  success: "#15803D"
  on-success: "#FFFFFF"
  success-container: "#DCFCE7"
  on-success-container: "#14532D"
  warning: "#B45309"
  on-warning: "#FFFFFF"
  warning-container: "#FEF3C7"
  on-warning-container: "#78350F"
  light:
    primary: "#0037B0"
    on-primary: "#FFFFFF"
    primary-container: "#1D4ED8"
    on-primary-container: "#CAD3FF"
    secondary: "#4D5B94"
    on-secondary: "#FFFFFF"
    secondary-container: "#B0BEFE"
    on-secondary-container: "#3D4C83"
    tertiary: "#7F2500"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#A73400"
    on-tertiary-container: "#FFC9B7"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FAF8FF"
    on-background: "#1A1B23"
    surface: "#FAF8FF"
    surface-dim: "#D9D9E5"
    surface-bright: "#FAF8FF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F3F2FE"
    surface-container: "#EDEDF9"
    surface-container-high: "#E8E7F3"
    surface-container-highest: "#E2E1ED"
    on-surface: "#1A1B23"
    surface-variant: "#E0E1F4"
    on-surface-variant: "#434655"
    outline: "#747686"
    outline-variant: "#C4C5D7"
    inverse-surface: "#2E3039"
    inverse-on-surface: "#F0F0FB"
    inverse-primary: "#B7C4FF"
  dark:
    primary: "#B7C4FF"
    on-primary: "#002682"
    primary-container: "#1D4ED8"
    on-primary-container: "#CAD3FF"
    secondary: "#B7C4FF"
    on-secondary: "#1D2C63"
    secondary-container: "#35437B"
    on-secondary-container: "#A4B2F1"
    tertiary: "#FFB59C"
    on-tertiary: "#5C1900"
    tertiary-container: "#A73400"
    on-tertiary-container: "#FFC9B7"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#11131B"
    on-background: "#E2E1ED"
    surface: "#11131B"
    surface-dim: "#11131B"
    surface-bright: "#373942"
    surface-container-lowest: "#0C0E16"
    surface-container-low: "#1A1B23"
    surface-container: "#1E1F27"
    surface-container-high: "#282932"
    surface-container-highest: "#33343D"
    on-surface: "#E2E1ED"
    surface-variant: "#434655"
    on-surface-variant: "#C4C5D7"
    outline: "#8E90A0"
    outline-variant: "#434655"
    inverse-surface: "#E2E1ED"
    inverse-on-surface: "#2E3039"
    inverse-primary: "#2151DA"
```

## Typography

A tipografia une **Fraunces** para títulos editoriais e métricas de destaque, **Plus Jakarta Sans** para controles, navegação e leitura de questões, e **JetBrains Mono** para códigos de disciplina, identificadores de sessão e telemetria numérica (`tabular-nums`).

```yaml
typography:
  display-lg:
    fontFamily: "Fraunces"
    fontSize: 40px
    fontWeight: 600
    lineHeight: 48px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Fraunces"
    fontSize: 30px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Fraunces"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Fraunces"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0px
  body-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-md:
    fontFamily: "JetBrains Mono"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
```

## Layout & Spacing

O layout desktop adota uma barra lateral fixa de `240px` à esquerda com navegação principal (`Dashboard`, `Simulador`, `Administração`), um cabeçalho superior limpo e uma área principal fluida com largura máxima de `1200px` baseada em grade de 12 colunas sobre uma escala estrita de `4px` / `8px`.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 32px
```

## Elevation & Depth

Hierarquia construída por **camadas tonais e bordas finas de 1px** (`outline-variant`) sem sombras pesadas ou desfoque (`backdrop-blur` proibido). A superfície base (`surface`) recebe cartões em `surface-container-lowest` (`#FFFFFF`) delimitados por borda de 1px, enquanto áreas de apoio e cabeçalhos de tabela usam `surface-container-low`.

## Shapes

Linguagem arquitetônica precisa com cantos contidos: `4px` para botões, inputs e badges técnicos, `8px` para cartões e painéis de questão, e `9999px` apenas para avatares e indicadores de progresso contínuo.

```yaml
rounded:
  sm: 4px
  DEFAULT: 4px
  md: 8px
  lg: 12px
  full: 9999px
```

## Motion & Micro-interaction

Transições curtas e funcionais apenas em `opacity`, `color` e `transform`, respeitando `prefers-reduced-motion`. Nenhuma animação decorativa em loop.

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

- **Tom de voz:** Direto, acadêmico e encorajador, em português brasileiro claro (sem jargões de marketing).
- **Capitalização:** Sentence case em títulos, abas e botões (ex.: `Iniciar sessão de estudo`, `Exportar CSV`).
- **Terminologia fixa:** Sempre usar *Disciplina* (`Discipline`), *Questão* (`Question`), *Sessão* (`StudySession`), *Acurácia* (`Accuracy`) e *Dificuldade* (`Difficulty`).
- **Rótulos numéricos:** Percentuais de acurácia, contadores de questões e cronômetros usam `tabular-nums`.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
