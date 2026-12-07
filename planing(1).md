# Planing del proyecto: Modelado de la quinua y su plaga con ecuaciones diferenciales

**Materia:** Ecuaciones Diferenciales
**Tema:** Agronomía / agricultura en el contexto boliviano
**Fecha de elaboración:** 17 de noviembre de 2026
**Última actualización:** 17 de noviembre de 2026 (correcciones al modelo, visualización 3D con React Three Fiber, equipo de agentes)

---

## 1. Idea general

Modelar con ecuaciones diferenciales el crecimiento de la **quinua real del Altiplano** (Oruro, Potosí) y su interacción con la **polilla de la quinua (kcona kcona)** y un enemigo natural, incluyendo el efecto de la **lluvia estacional**, las **heladas** y las estrategias de **control**.

Los resultados se presentan en un **simulador web con visualización 3D** (React Three Fiber): una parcela de quinua que crece, se daña y se recupera según la solución del modelo, y la trayectoria del sistema en el espacio de fase (B, P, E).

**Variante alternativa (misma estructura matemática):** papa con tizón tardío usando un modelo SIR adaptado, donde la tasa de infección depende de la lluvia. Se puede presentar como extensión.

---

## 2. Objetivos

**General:** analizar, con herramientas de ecuaciones diferenciales, cómo evolucionan un cultivo andino y su plaga bajo distintas condiciones climáticas y estrategias de control.

**Específicos:**
- Modelar el crecimiento del cultivo con la ecuación logística y resolverla analíticamente (también con tasa estacional r(t)).
- Construir un sistema no lineal cultivo-plaga-enemigo natural, acoplado en ambos sentidos, y estudiar sus equilibrios y su estabilidad.
- Incorporar la lluvia estacional (ecuación no autónoma) y las heladas (eventos bruscos).
- Comparar estrategias de control: sin control, fumigación química y control biológico.
- Resolver numéricamente con métodos propios (Euler, Runge-Kutta 4) y comparar con la solución exacta y con SciPy.
- Presentar los resultados con un simulador web interactivo con visualización 3D.

---

## 3. Modelo matemático

> Los valores de los parámetros son referenciales. Deben reemplazarse por datos reportados en tesis, artículos o instituciones locales (INIAF, PROINPA, universidades), citando la fuente. Los que no se encuentren se estiman y se justifican con un análisis de sensibilidad.

**Horizonte de tiempo:** se simula **una campaña agrícola** (siembra → cosecha, unos 5 a 7 meses; t en días). Para varias campañas, B se reinicia en cada siembra y P, E pasan de una campaña a la siguiente.

**Fase 1: Cultivo (logístico)**

dB/dt = r·B·(1 − B/K)

- B(t): biomasa del cultivo
- r: tasa de crecimiento
- K: capacidad de carga (biomasa máxima)

Solución exacta: B(t) = K / (1 + ((K − B0)/B0)·e^(−r·t)).

**Fase 2: Plaga y enemigo natural (depredador-presa con crecimiento logístico)**

dP/dt = rp·P·(1 − P/Kp) − α·P·E − u·P
dE/dt = β·α·P·E − δ·E

- P(t): población de la plaga
- E(t): población del enemigo natural
- u: tasa de mortalidad por fumigación (control químico)
- Control biológico: liberación de enemigos naturales (aumento de E0 o un término de liberación constante en dE/dt)

**Fase 3: Acople en ambos sentidos (sistema 3D)**

dB/dt = r·B·(1 − B/K) − γ·P·B
dP/dt = rp·P·(1 − P/(c·B)) − α·P·E − u·P
dE/dt = β·α·P·E − δ·E

- La plaga daña al cultivo (−γ·P·B) y **depende de él**: su capacidad de carga es Kp = c·B. Si el cultivo cae, la plaga también cae.
- Cuidado numérico: cuando B → 0 el término P/(c·B) diverge; usar Kp = c·B + ε0 con ε0 pequeño, o cortar la simulación si B < Bmin.
- El estado (B, P, E) es tridimensional, y por eso su trayectoria se visualiza en 3D.

**Fase 4: Clima (no autónomo)**

- Lluvia estacional: r(t) = r0·(1 + ε·sen(2πt/T)), con T = duración de la campaña (o 365 días si se simulan varias).
- Escenarios: año normal, seco (r0 y ε menores), muy lluvioso (ε mayor; puede favorecer a la plaga).
- **Helada:** no es senoidal, es un evento brusco. Se modela como un pulso en el día t_h: B(t_h⁺) = (1 − f)·B(t_h⁻), con f la fracción dañada, o como un escalón temporal que reduce r.
- Con r(t) senoidal y K constante, la ecuación logística **sigue siendo separable**:
  ∫ dB / (B(1 − B/K)) = ∫ r(t) dt, lo que da una solución exacta para validar Euler y RK4 en la Fase 4.

---

## 4. Temas de ecuaciones diferenciales que se aplican

| Tema | Dónde aparece |
|---|---|
| Variables separables | Crecimiento exponencial inicial; logística con r(t) estacional |
| Ecuación logística (Bernoulli) | Fase 1, solución analítica |
| Lineales de primer orden / factor integrante | Extensión opcional: nutrientes del suelo dN/dt = a − b·N (si no se modela, se quita de la tabla) |
| Ecuaciones autónomas y recta de fase | Equilibrios del cultivo |
| Sistemas no lineales | Fases 2 y 3 |
| Puntos de equilibrio y linealización (Jacobiana) | Estabilidad del sistema 2D y 3D |
| Valores y vectores propios | Clasificación de equilibrios (nodo, silla, foco, centro) |
| Plano y espacio de fase | Trayectorias plaga-enemigo (2D) y cultivo-plaga-enemigo (3D) |
| Ecuaciones no autónomas | Fase 4, lluvia estacional |
| Bifurcaciones | Efecto de la dosis de control u (extinción de la plaga cuando u ≥ rp) |
| Métodos numéricos (Euler, RK4) | Simulación y análisis del error |
| Análisis de sensibilidad | Variación de parámetros |

---

## 5. Funcionalidades estrella

1. **Simulador interactivo** con controles deslizantes (tasas, dosis de fumigación, lluvia, helada).
2. **Plano de fase animado (2D)** P-E con campo de direcciones y equilibrios marcados (estable/inestable).
3. **Escenarios climáticos bolivianos:** año normal, seco, con helada y muy lluvioso, comparados lado a lado.
4. **Comparación de estrategias de control:** sin control, químico y biológico, con el rendimiento final del cultivo.
5. **Alerta de umbral:** indicador que cambia de color según la plaga se propague o se extinga.
6. **Comparación de métodos numéricos:** Euler vs. RK4 vs. solución exacta, con el error en función del paso.
7. **Diagrama de bifurcación** respecto a la dosis de control.
8. **Parcela 3D:** campo de plantas de quinua (React Three Fiber, con instancing) que crecen según B(t) y cambian de color (sana, afectada, recuperada) según P(t).
9. **Espacio de fase 3D:** trayectoria (B, P, E) animada, con cámara orbitable y equilibrios marcados.

**Prioridad para no sobrecargar el proyecto:** funcionalidades 1, 2, 3, 5, 8 y 9. Las demás son extras.

**Regla del 3D:** solo va en 3D lo que tiene sentido tridimensional (la parcela y el espacio (B, P, E)). Las gráficas de error, sensibilidad y bifurcación quedan en 2D.

---

## 6. Herramientas y arquitectura

**Validación y análisis (Python):** NumPy, SciPy (`solve_ivp`), Matplotlib. Sirve para validar el solver propio y producir las figuras del informe.

**Simulador web (TypeScript):**
- Vite + React + TypeScript
- `@react-three/fiber` y `@react-three/drei` (`OrbitControls`, `Line`, `Instances`) para el 3D
- `leva` (o sliders propios) para los parámetros
- Plotly o Chart.js para las gráficas 2D
- Vitest para las pruebas del solver

**Estructura del simulador:**

```
simulador/
  src/
    core/     ← TypeScript puro, sin React: modelos, RK4, Euler, escenarios
    scenes/   ← componentes R3F que solo reproducen la solución precalculada
    ui/       ← sliders, gráficas 2D, alertas
```

- `core/` calcula la solución una sola vez (arreglos de t, B, P, E). Se prueba con Vitest y se compara contra SciPy.
- Las escenas 3D **no resuelven EDOs**: reproducen los datos con `useFrame`. Así la matemática no depende del 3D.

**Animaciones para informe y presentación:** `matplotlib.animation.FuncAnimation` (GIF/MP4) y grabaciones de pantalla del simulador 3D, porque un PDF no puede mostrar 3D interactivo.

**Informe:** LaTeX o Word, con las figuras y capturas del simulador.

---

## 7. Plan de trabajo

El 3D se construye **en paralelo con cada fase**, no al final: cada etapa entrega algo visible.

| Etapa | Actividad | Entregable | Capa 3D |
|---|---|---|---|
| 1 | Revisar bibliografía y conseguir parámetros reales (quinua, polilla, clima del Altiplano) | Tabla de parámetros con fuentes | — |
| 2 | Base del simulador: Vite + R3F, `core/` con Euler y RK4 | Proyecto que compila y pruebas del solver | Escena vacía con parcela |
| 3 | Fase 1: logística, solución analítica y análisis cualitativo | Teoría y gráfica B(t) | Plantas que crecen según B(t) |
| 4 | Fase 2: plaga-enemigo, equilibrios, Jacobiana y estabilidad | Plano de fase 2D y clasificación de equilibrios | Partículas de plaga y enemigo según P(t), E(t) |
| 5 | Fase 3: acople en ambos sentidos y estrategias de control | Comparación de escenarios de control | Color de daño en plantas y trayectoria (B, P, E) |
| 6 | Fase 4: lluvia estacional, heladas y escenarios climáticos | Simulaciones de año normal/seco/helada/lluvioso | Cielo, lluvia y evento de helada |
| 7 | Métodos numéricos: análisis del error y validación contra SciPy | Gráfica de comparación de errores | — |
| 8 | Análisis de sensibilidad y bifurcaciones | Gráficas de sensibilidad y bifurcación | — |
| 9 | Pulido del simulador y grabaciones | Simulador final, GIF/MP4 | Pulido visual |
| 10 | Redacción del informe y preparación de la presentación | Informe final y diapositivas | — |
| 11 | Revisión final y ensayo de la defensa | Proyecto listo | — |

**Regla de riesgo:** si el 3D atrasa el análisis matemático, se congela el 3D y se prioriza la matemática. La nota es de EDOs.

---

## 8. Equipo de agentes (vía Herdr)

El proyecto se arma con varios agentes de IA que corren en el workspace de Herdr de este proyecto (`wM`):

| Agente | Panel Herdr | Rol |
|---|---|---|
| Claude Code | `wM:p1` | Orquestador: planificación, reparto de tareas, revisión e integración |
| Agy (Antigravity) | `wM:p2` | Investigación: bibliografía, parámetros reales con fuentes y validación con Python/SciPy |
| OpenCode | `wM:p3` | Implementación: simulador web (Vite + React Three Fiber), `core/` del solver y pruebas |

**Reglas de coordinación:**
- Cada agente escribe solo en su zona: Agy en `docs/` y `analisis/`; OpenCode en `simulador/`; Claude en este planing y en la integración.
- Claude revisa el trabajo de cada agente antes de darlo por terminado.
- Las decisiones de producto (modelo final, alcance, entregas) las toma el estudiante.

---

## 9. Estructura del informe

1. Introducción y justificación (importancia de la quinua en Bolivia)
2. Objetivos
3. Marco teórico (ecuaciones diferenciales usadas)
4. Descripción del modelo y de los parámetros
5. Análisis analítico (solución logística, equilibrios, estabilidad)
6. Simulación numérica y comparación de métodos
7. Escenarios climáticos y estrategias de control
8. Análisis de sensibilidad
9. Conclusiones y limitaciones del modelo
10. Bibliografía
11. Anexos (código, animaciones y enlace al simulador)

---

## 10. Criterios para que el proyecto sea sólido

- Citar siempre la fuente de cada parámetro y aclarar cuáles son estimados.
- Combinar análisis analítico, cualitativo (plano y espacio de fase) y numérico.
- Explicar la interpretación agronómica de cada resultado, no solo la matemática.
- Declarar las limitaciones: el modelo es una simplificación de la realidad.
- Mostrar los resultados de forma visual (simulador 3D y animaciones).
- Validar el solver propio contra la solución exacta y contra SciPy.

---

## 11. Pendientes por definir

- [x] Decidir el formato del simulador: **página web con React Three Fiber**.
- [ ] Confirmar el modelo final: quinua + polilla (propuesto) o papa + tizón (SIR).
- [ ] Definir si el proyecto es individual o grupal y repartir tareas.
- [ ] Confirmar el nivel y los requisitos de la materia (sistemas de EDOs, métodos numéricos).
- [ ] Buscar los datos y parámetros reales de la región elegida (en curso con Agy).
