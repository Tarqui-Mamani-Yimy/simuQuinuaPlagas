# Análisis de sensibilidad del modelo acoplado cultivo–plaga–enemigo natural

Este documento resume el análisis de sensibilidad del sistema acoplado $(B, P, E)$ de la quinua del Altiplano boliviano, implementado en `analisis/sensitivity.py` (SciPy, reutilizando `models.py` y el integrador de escenarios de `validate.py`). Todos los rangos de variación provienen de `docs/parametros.md` y de `PARAM_RANGES` en `simulador/src/core/params.ts`; ninguno fue inventado para este análisis.

## 1. Objetivo y salidas de interés

El modelo acoplado (Fase 3) es

$$
\begin{aligned}
\frac{dB}{dt} &= r(t)\,B\left(1 - \frac{B}{K}\right) - \gamma P B, \qquad r(t) = r_0\left(1 + \epsilon \sin\frac{2\pi t}{T}\right),\\
\frac{dP}{dt} &= r_p P \left(1 - \frac{P}{cB + \varepsilon_0}\right) - \alpha P E - u P,\\
\frac{dE}{dt} &= \beta \alpha P E - \delta E.
\end{aligned}
$$

Las salidas de interés se evalúan en el escenario de referencia **normal** (`SCENARIOS["normal"]`, campaña de 180 días, $T = 180$):

1. **Biomasa final del cultivo $B(180)$** [g MS/planta], usada como indicador del rendimiento a la cosecha.
2. **Pérdida de rendimiento** [%], definida como

$$
\text{pérdida} = \frac{B_{\text{libre}}(180) - B(180)}{B_{\text{libre}}(180)} \times 100,
$$

donde $B_{\text{libre}}(180)$ es la biomasa final con los mismos parámetros y $P_0 = 0$ (sin plaga), igual que `yieldLossPercent` en `simulador/src/core/simulation.ts`.

En el punto por defecto, $B(180) = 65.4638\text{ g MS/planta}$ (coincide con el día 180 de `reference/normal.csv`) y la pérdida de rendimiento es $29.70\%$ respecto al cultivo sin plaga ($B_{\text{libre}}(180) = 93.11\text{ g MS/planta}$).

## 2. Método

### 2.1 Análisis uno-a-la-vez (OAT)

Para cada uno de los 11 parámetros $r_0, \epsilon, K, r_p, \alpha, \beta, \delta, \gamma, c, u, E_0$ se varió el valor a lo largo de todo su rango de `PARAM_RANGES` con **25 puntos equiespaciados** (`num_points = 25`), manteniendo los demás parámetros en su valor por defecto. Esto produce $11 \times 25 = 275$ evaluaciones, cada una con dos integraciones (con plaga y con $P_0 = 0$). Los resultados se guardan en `reference/sensitivity.csv`, con columnas `parameter,value,B180,yield_loss`.

Cada trayectoria se resuelve con `solve_scenario_trajectory` de `validate.py` (RK45, `rtol = 1e-10`, `atol = 1e-12`, muestreo diario), de modo que el punto por defecto reproduce exactamente la referencia `normal.csv`. Los parámetros $r_0$ y $\epsilon$ modifican la modulación estacional; el resto, los campos de `CoupledParams`.

### 2.2 Índice de sensibilidad local normalizado

En el punto por defecto $p_0$ se calcula

$$
S_p = \frac{\partial B(180)/B(180)}{\partial p/p} = \frac{\partial B(180)}{\partial p}\cdot\frac{p_0}{B(180)},
$$

mediante **diferencias centrales** con un paso relativo del $1\%$:

$$
\frac{\partial B(180)}{\partial p} \approx \frac{B(180;\,1.01\,p_0) - B(180;\,0.99\,p_0)}{0.02\,p_0}.
$$

$S_p$ es adimensional: un valor $S = 1$ significa que un aumento del $1\%$ en el parámetro produce un aumento del $1\%$ en $B(180)$. Permite comparar parámetros de unidades y magnitudes muy distintas.

### 2.3 Gráfico de tornado

Para cada parámetro se evalúa $B(180)$ en el mínimo y en el máximo de su rango, con los demás en su valor por defecto. Las barras se ordenan por el ancho del efecto $\Delta B = |B(180)_{\max} - B(180)_{\min}|$.

### 2.4 Nota sobre el control químico ($u$)

Para el parámetro de control químico ($u$), cuyo valor base en el escenario de referencia es $u = 0.0\text{ día}^{-1}$ (sin pesticidas), la variación relativa $dp/p$ es matemáticamente indefinida porque el denominador se anula. Por convención, el índice normalizado se reporta como $S = 0$ en el origen. Para no perder información, la derivada se estima con una diferencia **unilateral hacia adelante** con paso absoluto $\Delta u = 10^{-3}\text{ día}^{-1}$, y se marca con un asterisco ($*$) en la tabla: $\partial B(180)/\partial u \approx -869.93$. El signo negativo indica que una dosis subletal diminuta reduce $B(180)$ (ver sección 5.3); el efecto relevante de $u$ es no lineal y de gran amplitud cuando $u \geq r_p$, por lo que debe leerse en las curvas OAT y no en $S$.

## 3. Rangos de los parámetros

Todos los rangos provienen de `docs/parametros.md` (sección 3, vacíos de información y parámetros para análisis de sensibilidad) y están codificados en `PARAM_RANGES` de `simulador/src/core/params.ts`, en unidades por planta. Todos los parámetros son **Estimados**, no reportados explícitamente en una fuente.

| Parámetro | Símbolo | Valor Base | Rango Sensibilidad ($[p_{\min}, p_{\max}]$) | Unidad | Estado | Justificación y Fuente (`docs/parametros.md` / `PARAM_RANGES`) |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| Crecimiento estacional base | $r_0$ | $0.040$ | $[0.025, 0.050]$ | día⁻¹ | Estimado | Docs: $[0.030, 0.050]$, extendido a $0.025$ en `PARAM_RANGES` para cubrir el escenario seco ($r_0 = 0.025$). |
| Amplitud estacional lluvia | $\epsilon$ | $0.40$ | $[0.0, 0.8]$ | adimensional | Estimado | Docs, sección 3.5: contrasta el caso autónomo ($\epsilon = 0$) con forzamientos climáticos extremos (SENAMHI Bolivia). |
| Capacidad de carga del cultivo | $K$ | $100.0$ | $[60.0, 150.0]$ | g MS/planta | Estimado | Docs: $[2000, 4500]$ kg/ha, extendido a $1800$ kg/ha ($60$ g/planta) para cubrir el escenario seco; densidad de 30 000 plantas/ha (Geerts et al., 2009). |
| Crecimiento de la plaga | $r_p$ | $0.050$ | $[0.035, 0.065]$ | día⁻¹ | Estimado | Docs: deducido por Euler-Lotka a partir de tablas de ciclo biológico (Saravia et al., 2014). |
| Tasa de ataque del parasitoide | $\alpha$ | $0.025$ | $[0.010, 0.045]$ | planta·ind⁻¹·día⁻¹ | Estimado | Docs: calibrada con parasitismo natural de 19.8–35 % (Yábar et al., 2002; Rasmussen et al., 2003). |
| Eficiencia de conversión | $\beta$ | $0.70$ | $[0.50, 0.90]$ | adimensional | Estimado | Docs: probabilidad de emergencia en parasitoides solitarios (Yábar et al., 2002). |
| Mortalidad del parasitoide | $\delta$ | $0.080$ | $[0.060, 0.120]$ | día⁻¹ | Estimado | Docs: inverso de la longevidad adulta (10–15 días) a temperaturas andinas. |
| Tasa de daño por consumo | $\gamma$ | $0.0010$ | $[0.0004, 0.0025]$ | (larva·día)⁻¹ | Estimado | Docs, sección 3: calibrada con el umbral de daño económico y pérdidas de 20–30 % (Saravia et al., 2014). |
| Factor de capacidad plaga | $c$ | $0.40$ | $[0.25, 0.60]$ | larvas/g MS | Estimado | Docs: relación empírica $K_p/K = 40/100$ larvas por g MS. |
| Control químico continuo | $u$ | $0.0$ | $[0.0, 0.40]$ | día⁻¹ | Estimado | `PARAM_RANGES`: el mínimo $0$ es el escenario sin control; el máximo $0.40$ es el extremo documentado de fumigación activa $[0.05, 0.40]$. |
| Densidad inicial parasitoide | $E_0$ | $0.1$ | $[0.0, 5.0]$ | parasitoides/planta | Estimado | `PARAM_RANGES`: rango de interfaz; los docs no dan un rango para la liberación inicial del enemigo natural. |

Observación: los rangos de $r_0$, $K$ y $E_0$ en `PARAM_RANGES` no coinciden literalmente con los de `docs/parametros.md` por las razones indicadas en la tabla; el análisis usa siempre `PARAM_RANGES`, que es el rango efectivo del simulador.

## 4. Ranking de parámetros por $|S|$

Base: $B(180) = 65.4638\text{ g MS/planta}$ (escenario normal).

| Ranking | Parámetro | Símbolo | $S = \frac{\partial Y / Y}{\partial p / p}$ | Magnitud $|S|$ | Derivada $\frac{\partial Y}{\partial p}$ | Valor Base | Efecto Físico sobre $B(180)$ |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **1** | Crecimiento estacional base | $r_0$ | **$+1.7803$** | **$1.7803$** | $+2913.62$ | $0.040\text{ d}^{-1}$ | Altamente elástico: acelera el cierre del dosel vegetal. |
| **2** | Capacidad de carga del cultivo | $K$ | **$+0.9633$** | **$0.9633$** | $+0.63$ | $100.0\text{ g MS/planta}$ | Casi proporcional: $B(180)$ crece prácticamente en la misma proporción que el techo biológico. |
| **3** | Tasa de ataque del parasitoide | $\alpha$ | **$+0.8289$** | **$0.8289$** | $+2170.41$ | $0.025$ | Mayor ataque del enemigo natural reduce la plaga y protege la biomasa. |
| **4** | Eficiencia de conversión | $\beta$ | **$+0.7867$** | **$0.7867$** | $+73.57$ | $0.70$ | Más descendencia del parasitoide por larva consumida refuerza el control biológico. |
| **5** | Mortalidad del parasitoide | $\delta$ | **$-0.5865$** | **$0.5865$** | $-479.94$ | $0.080\text{ d}^{-1}$ | Un enemigo natural que muere antes controla peor la plaga. |
| **6** | Tasa de daño por consumo | $\gamma$ | **$-0.4684$** | **$0.4684$** | $-30661.91$ | $0.0010$ | Mayor daño por larva consumido reduce directamente la biomasa; derivada enorme por la escala de $\gamma$. |
| **7** | Crecimiento de la plaga | $r_p$ | **$+0.3579$** | **$0.3579$** | $+468.57$ | $0.050\text{ d}^{-1}$ | Efecto indirecto positivo: la plaga más prolífica agota el recurso y crece el enemigo natural en respuesta (ver sección 5.4). |
| **8** | Factor de capacidad plaga | $c$ | **$+0.2864$** | **$0.2864$** | $+46.87$ | $0.40$ | Mayor capacidad de la plaga eleva sobre todo la población del parasitoide, que a su vez regula el daño. |
| **9** | Densidad inicial parasitoide | $E_0$ | **$+0.0422$** | **$0.0422$** | $+27.61$ | $0.1$ | Efecto local pequeño; el parasitoide converge a su nivel de equilibrio. |
| **10** | Amplitud estacional lluvia | $\epsilon$ | **$-0.0117$** | **$0.0117$** | $-1.92$ | $0.40$ | Casi neutra: la modulación redistribuye el crecimiento en el año sin cambiar el promedio. |
| **11** | Control químico continuo | $u$ | **$+0.0000$** | **$0.0000$** | $-869.93^*$ | $0.0\text{ d}^{-1}$ | $S=0$ en el origen ($u=0$); efecto no lineal masivo a dosis $u > r_p$. |

$^*$ Derivada unilateral hacia adelante con $\Delta u = 10^{-3}\text{ día}^{-1}$ (sección 2.4). Las derivadas están en unidades de g MS/planta por unidad del parámetro, por lo que **no son comparables entre filas**; para comparar se usa $S$.

## 5. Interpretación

### 5.1 Parámetros dominantes

El índice $S$ confirma que la salida es **muy elástica** a unos pocos parámetros:

- **$r_0$ ($S = +1.78$)** es el más influyente: $B(180)$ varía más que proporcionalmente con la tasa base de crecimiento, porque un cultivo que cierra el dosel antes alcanza mayor biomasa y además escapa del daño en la fase de máximo ataque de la plaga. Es un parámetro **estimado** de la curva sigmoidea de Geerts et al. (2009), y el tornado lo confirma: el rango $[0.025, 0.050]$ produce el mayor ancho, $\Delta B \approx 57.0\text{ g MS/planta}$ ($B = 28.4$ a $85.3$).
- **$K$ ($S = +0.96$)** actúa casi proporcionalmente ($\Delta B \approx 55.8$ g MS/planta, de $39.1$ a $94.9$). Es también estimado, y depende de la densidad de plantas y del sitio.
- **Parámetros del enemigo natural, $\alpha$, $\beta$ y $\delta$ ($|S| = 0.83, 0.79, 0.59$)**: el control biológico es la segunda gran fuente de incertidumbre. $\alpha$ y $\beta$ tienen las **mayores elasticidades entre los parámetros de insectos** y $\delta$ la sigue. Con $\alpha = 0.045$ la biomasa final sube a $84.3$ y la pérdida de rendimiento cae a $9.5\%$; con $\alpha = 0.010$ la biomasa baja a $46.6$.
- **$\gamma$ ($S = -0.47$)** tiene la derivada más grande en valor absoluto por su escala, y es el **parámetro de insectos con mayor oscilación total** en el tornado: $\Delta B \approx 55.4\text{ g MS/planta}$ (de $83.0$ con $\gamma = 0.0004$ a $27.6$ con $\gamma = 0.0025$). Su rango es el más amplio en términos relativos (factor 6.25), de modo que, aunque $|S|$ local sea moderado, la incertidumbre en $\gamma$ afecta grandemente al resultado.
- **$r_p$, $c$, $E_0$ y $\epsilon$** tienen influencia moderada o baja ($|S| \leq 0.36$). $\epsilon$ es prácticamente irrelevante ($|S| = 0.012$; $\Delta B \approx 1.5$ g MS/planta).

### 5.2 Qué parámetros requieren datos de campo con prioridad

Todos los parámetros del modelo están clasificados como **Estimados** en `docs/parametros.md`. Combinando el índice local y la amplitud del tornado, los que más necesitan **medición en campo** son:

1. **$r_0$ y $K$**: dominan el resultado y pueden obtenerse con muestreos de biomasa en parcelas de la zona (curvas de crecimiento por fecha, biomasa máxima).
2. **$\gamma$**: genera el mayor desvío entre los parámetros de insectos; requiere experimentos de exclusión o jaulas con densidades conocidas de larvas y mediciones de biomasa o de pérdida.
3. **$\alpha$, $\beta$ y $\delta$**: son la base del control biológico; requieren tasas de parasitismo, emergencia y longevidad del parasitoide medidas en condiciones andinas ($8$–$14\,^\circ\text{C}$), no extrapoladas de laboratorio.

Los parámetros $\epsilon$, $E_0$ y $c$ pueden mantenerse con valores estimados sin riesgo importante para las conclusiones.

### 5.3 Control químico: efecto no lineal y resurgimiento

El índice local $S_u = 0$ **no** significa que $u$ sea irrelevante; sólo refleja que $dp/p$ no está definido en $u = 0$. La curva OAT de $u$ muestra un comportamiento no monótono:

| $u$ (día⁻¹) | $B(180)$ (g MS/planta) | Pérdida de rendimiento (%) |
| :---: | :---: | :---: |
| $0.00$ | $65.46$ | $29.70$ |
| $0.01$ | $58.07$ | $37.64$ |
| $0.02$ | $71.30$ | $23.43$ |
| $0.03$ | $84.32$ | $9.45$ |
| $0.04$ | $90.39$ | $2.93$ |
| $0.05$ | $92.30$ | $0.88$ |
| $0.06$ | $92.83$ | $0.31$ |
| $0.10$ | $93.07$ | $0.05$ |
| $0.40$ | $93.11$ | $0.01$ |

Dos consecuencias agronómicas:

- **Una dosis subletal ($0 < u < r_p$) perturba el control biológico y provoca resurgimiento de la plaga.** Con $u = 0.01$ la pérdida de rendimiento *aumenta* de $29.7\%$ a $37.6\%$: el insecticida reduce al parasitoide (que depende de la plaga como presa) antes de poder eliminar a la plaga, y esta rebrota sin su regulador. Por eso la derivada unilateral en $u = 0$ es negativa ($-869.93$).
- **Cuando $u \geq r_p = 0.050\text{ d}^{-1}$ la pérdida de rendimiento es inferior al $1\%$** ($0.88\%$ en $u = 0.05$ y $\leq 0.31\%$ para $u \geq 0.06$). Es la condición de extinción de la plaga por control químico, coherente con la bifurcación transcrítica analizada en `ANALISIS.md`, que ocurre exactamente en $u = r_p$.

La dosis de control debe superar claramente $r_p$ o no aplicarse: las dosis intermedias son contraproducentes.

### 5.4 Efectos indirectos en $r_p$ y $c$

Los signos positivos de $S_{r_p}$ y $S_c$ pueden sorprender, ya que una plaga más prolífica debería dañar más. La explicación está en el acoplamiento tritrófico: un aumento de $r_p$ o de $c$ eleva la población de la plaga y, con ella, la del parasitoide, que sostiene un control más fuerte en la parte final de la campaña. Con $r_p = 0.065$, $B(180)$ sube a $69.9$ pero la pérdida de rendimiento cae a $24.9\%$ respecto al caso libre de plaga (el caso libre no depende de $r_p$, por lo que la comparación es consistente). Este resultado depende de que el modelo de enemigo natural sea correcto y subraya la necesidad de datos de campo sobre $\alpha$, $\beta$ y $\delta$.

### 5.5 Limitaciones

- Los índices $S$ son **locales**: valen en el punto por defecto. Los efectos de rango (tornado, curvas OAT) detectan no linealidades como la de $u$, pero el análisis OAT no captura interacciones entre parámetros; un análisis global (Sobol, Morris) o una malla bidimensional $\alpha$–$\gamma$ sería el siguiente paso.
- Todas las conclusiones dependen de que los valores base y los rangos sean **estimaciones** (ver `docs/parametros.md`) y se han calculado en el escenario normal; otros escenarios (seco, helada, muy lluvioso) pueden alterar el ranking.

## 6. Figuras

Las figuras se generan con `analisis/sensitivity.py` a 300 DPI.

### 6.1 Tornado de $B(180)$

![Tornado de B(180) por parámetro](figures/tornado_B180.png)

Barras ordenadas por el ancho del efecto $\Delta B$ al llevar cada parámetro a su mínimo y máximo. El orden es: $r_0$ ($57.0$), $K$ ($55.8$), $\gamma$ ($55.4$), $\alpha$ ($37.7$), $u$ ($27.7$), $\beta$ ($27.4$), $\delta$ ($26.3$), $E_0$ ($22.5$), $r_p$ ($12.7$), $c$ ($12.1$) y $\epsilon$ ($1.5$), en g MS/planta.

### 6.2 Curvas OAT

![Curvas OAT de B(180) y pérdida de rendimiento](figures/oat_curves.png)

Cuadrícula de $3 \times 4$ paneles, uno por parámetro: $B(180)$ (eje izquierdo, azul) y pérdida de rendimiento en % (eje derecho, rojo) a lo largo de cada rango; la línea discontinua marca el valor por defecto. Se aprecia la no linealidad del panel de $u$.

### 6.3 Índice de sensibilidad

![Índice de sensibilidad local normalizado](figures/sensitivity_index.png)

Barras del índice $S$ por parámetro (azul: positivo; rojo: negativo).

## 7. Reproducibilidad

Desde la raíz del repositorio, con el entorno virtual de `analisis/`:

```bash
analisis/.venv/bin/python analisis/sensitivity.py
analisis/.venv/bin/python -m pytest analisis/test_sensitivity.py -q
```

El primer comando imprime la biomasa base y el ranking de $S$, y regenera `reference/sensitivity.csv` (275 filas) y las tres figuras. Las pruebas verifican, una por regla:

1. $S_K > 0$ para $B(180)$.
2. Al subir $u$ de $0$ a un valor superior a $r_p$ la pérdida de rendimiento cae por debajo del $1\%$.
3. Las 275 corridas OAT terminan sin NaN y con $B, P, E \geq 0$.
4. $B(180)$ en el punto por defecto coincide con el día 180 de `reference/normal.csv` con error relativo menor que $10^{-6}$.

## 8. Archivos

| Archivo | Contenido |
| :--- | :--- |
| `analisis/sensitivity.py` | OAT, índices locales, CSV y figuras |
| `analisis/test_sensitivity.py` | Cuatro pruebas de pytest |
| `analisis/reference/sensitivity.csv` | 275 evaluaciones OAT (`parameter,value,B180,yield_loss`) |
| `analisis/figures/tornado_B180.png` | Tornado de $B(180)$ |
| `analisis/figures/oat_curves.png` | Curvas OAT (cuadrícula $3 \times 4$) |
| `analisis/figures/sensitivity_index.png` | Gráfico de barras de $S$ |
