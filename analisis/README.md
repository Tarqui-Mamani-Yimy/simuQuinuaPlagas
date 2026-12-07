# Análisis matemático y validación numérica

Módulo en Python del proyecto de modelado del agroecosistema de la quinua real del
Altiplano: cultivo ($B$), polilla *kcona kcona* (*Eurysacca melanocampta*, $P$) y
enemigo natural parasitoide ($E$). Complementa al simulador web (`../simulador/`):
aquí se hace el análisis simbólico de estabilidad, la validación numérica con SciPy,
el análisis de sensibilidad y se generan las trayectorias de referencia con las que
se comprueban los solvers de TypeScript.

Los modelos y parámetros por defecto (`models.py`) son los mismos de
`simulador/src/core/models.ts`, `params.ts` y `scenarios.ts` (unidades por planta:
$K = 100$ g MS/planta, $K_p = c\,B + \varepsilon_0$ con $c = 0.40$, campaña de 180 días).
El origen de cada valor está en `../docs/parametros.md`.

## 1. Estructura

```
analisis/
├── models.py             # Modelos (logística, plaga-enemigo, acoplado) y parámetros por defecto
├── stability.py          # Equilibrios, jacobianos, autovalores y clasificación (SymPy), fases 1-3
├── validate.py           # Validación SciPy, CSV de referencia y figuras 1-3
├── sensitivity.py        # Análisis de sensibilidad OAT, índices locales S y diagrama tornado
├── test_analysis.py      # Pruebas de estabilidad y validación (pytest)
├── test_sensitivity.py   # Pruebas de sensibilidad (pytest)
├── ANALISIS.md           # Informe de estabilidad e interpretación agronómica
├── SENSIBILIDAD.md       # Informe de sensibilidad paramétrica
├── requirements.txt      # Dependencias con versiones fijadas
├── pytest.ini
├── figures/              # Figuras PNG generadas (300 DPI)
└── reference/            # Trayectorias de referencia (CSV) y tabla de sensibilidad
```

## 2. Entorno

Se usa un entorno virtual local (ya ignorado por git). Desde la raíz del repositorio:

```bash
python3 -m venv analisis/.venv
analisis/.venv/bin/pip install -r analisis/requirements.txt
```

Dependencias: `numpy`, `scipy`, `sympy`, `matplotlib` y `pytest`.

## 3. Ejecución

Todos los comandos se ejecutan desde la raíz del repositorio.

### 3.1 Análisis de estabilidad

```bash
analisis/.venv/bin/python analisis/stability.py
```

Calcula con SymPy los equilibrios de las tres fases, sus jacobianos y autovalores con
los parámetros por defecto ($u = 0$ y $u = 0.2$) e imprime la tabla de clasificación.
La discusión completa está en `ANALISIS.md`.

### 3.2 Validación numérica y trayectorias de referencia

```bash
analisis/.venv/bin/python analisis/validate.py
```

- Compara `solve_ivp` (`rtol=1e-10`, `atol=1e-12`) con la solución exacta de la logística
  (error máximo $\approx 6.0 \times 10^{-8}$ g MS/planta).
- Integra el modelo acoplado en los cuatro escenarios climáticos (`normal`, `dry`,
  `frost`, `veryRainy`) y guarda `reference/<escenario>.csv` con columnas `t,B,P,E` y
  muestras diarias de $t = 0$ a $t = 180$.
- Genera `figures/phase_plane_pe.png`, `figures/scenarios_trajectories.png` y
  `figures/bifurcation_u.png`.

Los CSV son la referencia de `simulador/src/core/reference.test.ts`, que verifica que el
RK4 de TypeScript reproduce estas trayectorias con error relativo menor a $10^{-4}$.

### 3.3 Análisis de sensibilidad

```bash
analisis/.venv/bin/python analisis/sensitivity.py
```

- Barrido de un factor a la vez (OAT) de $r_0, \varepsilon, K, r_p, \alpha, \beta, \delta,
  \gamma, c, u, E_0$ sobre sus rangos de `PARAM_RANGES` (25 puntos cada uno), en el
  escenario `normal`.
- Índice de sensibilidad local normalizado $S = (\partial Y / Y)/(\partial p / p)$ por
  diferencias centrales en el punto por defecto, para $Y = B(180)$.
- Salidas: `reference/sensitivity.csv` (`parameter,value,B180,yield_loss`, 275
  evaluaciones), `figures/tornado_B180.png`, `figures/oat_curves.png` y
  `figures/sensitivity_index.png`.

La interpretación y el ranking de parámetros están en `SENSIBILIDAD.md`.

## 4. Pruebas

```bash
analisis/.venv/bin/python -m pytest analisis -q
```

Cada prueba verifica una regla:

| Archivo | Regla verificada |
| :--- | :--- |
| `test_analysis.py` | Error de SciPy frente a la logística exacta menor a $10^{-6} K$ |
| `test_analysis.py` | Cada equilibrio de la fase 2 anula el campo vectorial (tolerancia $10^{-9}$) |
| `test_analysis.py` | El equilibrio sin plaga es estable si $u > r_p$ e inestable si $u < r_p$ |
| `test_analysis.py` | Los CSV de referencia existen, llegan al día 180, sin NaN y con $B, P, E \ge 0$ |
| `test_sensitivity.py` | $S$ de $K$ sobre $B(180)$ es positivo |
| `test_sensitivity.py` | Subir $u$ por encima de $r_p$ lleva la pérdida de rendimiento a menos de 1 % |
| `test_sensitivity.py` | Toda corrida OAT termina sin NaN y con $B, P, E \ge 0$ |
| `test_sensitivity.py` | $B(180)$ en el punto por defecto coincide con `reference/normal.csv` (error relativo $< 10^{-6}$) |

## 5. Nota sobre los parámetros

La mayoría de los parámetros del modelo están **estimados** (ver `../docs/parametros.md`);
por eso los resultados cuantitativos deben leerse como escenarios del modelo y no como
predicciones de campo. `SENSIBILIDAD.md` indica cuáles de esos parámetros pesan más y,
por lo tanto, cuáles conviene medir primero.
