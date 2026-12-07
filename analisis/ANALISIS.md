# Análisis de estabilidad del sistema cultivo–plaga–enemigo natural

Este documento presenta el análisis cualitativo (puntos de equilibrio, matrices jacobianas, autovalores y clasificación de estabilidad) de las tres fases del modelo de quinua del Altiplano boliviano. Todos los resultados se obtienen con SymPy en `analisis/stability.py` y se validan numéricamente con SciPy en `analisis/validate.py`. Las verificaciones automáticas están en `analisis/test_analysis.py`.

> **Advertencia sobre parámetros estimados.** Según `docs/parametros.md`, **ningún** parámetro del modelo es un valor reportado de forma directa: todos son **Estimados** (derivados, calibrados o extrapolados desde literatura). Por tanto, las coordenadas de los equilibrios y los autovalores numéricos de este informe dependen de esas estimaciones. Las **condiciones cualitativas** (por ejemplo $u \ge r_p$, o el signo de un autovalor) son robustas a pequeñas variaciones, pero los **valores numéricos** deben leerse como órdenes de magnitud hasta contar con datos de campo. La columna "Depende de Estimados" de la tabla final indica de qué parámetros depende cada resultado.

## 1. Modelo y parámetros por defecto

Las unidades son a escala de planta (g MS/planta, larvas/planta, parasitoides/planta, días). Los valores por defecto son los de `analisis/models.py`, idénticos a `simulador/src/core/params.ts`.

| Símbolo | Valor | Significado | Estado |
| :---: | :---: | :--- | :---: |
| $r$ | $0.045\ \text{d}^{-1}$ | Tasa intrínseca de crecimiento del cultivo | Estimado |
| $K$ | $100\ \text{g MS/planta}$ | Capacidad de carga del cultivo | Estimado |
| $r_p$ | $0.050\ \text{d}^{-1}$ | Tasa intrínseca de crecimiento de la plaga | Estimado |
| $K_p$ | $40\ \text{larvas/planta}$ | Capacidad de carga de la plaga (Fase 2) | Estimado |
| $\alpha$ | $0.025$ | Tasa de ataque del enemigo natural | Estimado |
| $\beta$ | $0.70$ | Eficiencia de conversión del enemigo natural | Estimado |
| $\delta$ | $0.080\ \text{d}^{-1}$ | Mortalidad del enemigo natural | Estimado |
| $u$ | $0$ o $0.2\ \text{d}^{-1}$ | Control químico continuo | Estimado |
| $c$ | $0.40$ | Factor de capacidad plaga–biomasa | Estimado |
| $\gamma$ | $0.0010$ | Daño de la plaga al cultivo | Estimado |

**Fase 1** (cultivo con crecimiento logístico):

$$\frac{dB}{dt} = r\,B\left(1 - \frac{B}{K}\right)$$

**Fase 2** (plaga $P$ y enemigo natural $E$ con el cultivo como recurso fijo):

$$\frac{dP}{dt} = r_p P\left(1 - \frac{P}{K_p}\right) - \alpha P E - u P, \qquad \frac{dE}{dt} = \beta\alpha P E - \delta E$$

**Fase 3** (sistema acoplado $B, P, E$):

$$\frac{dB}{dt} = r B\left(1 - \frac{B}{K}\right) - \gamma P B, \quad \frac{dP}{dt} = r_p P\left(1 - \frac{P}{cB + \varepsilon_0}\right) - \alpha P E - uP, \quad \frac{dE}{dt} = \beta\alpha P E - \delta E$$

Para el análisis de equilibrios de la Fase 3 se usa el sistema **autónomo** (sin forzamiento estacional) con $\varepsilon_0 = 0$. El regularizador $\varepsilon_0 = 10^{-4}$ solo existe para evitar la indeterminación $P/(cB)$ en $B = 0$ durante la integración numérica; modifica los equilibrios en un orden $O(\varepsilon_0)$ y vuelve poco práctica la forma cerrada. Con $\varepsilon_0 = 0$ todos los equilibrios admiten forma cerrada. En $B = 0$ los términos degenerados toman su límite $\varepsilon_0 \to 0$ (es decir, $\partial \dot P/\partial B = 0$ y $\partial \dot P/\partial P = r_p - \alpha E - u$). Es el mismo criterio que usa `simulador/src/core/equilibria.ts`.

## 2. Fase 1: logística (línea de fase)

### 2.1 Equilibrios

Se resuelve $f(B) = rB(1 - B/K) = 0$:

$$B_1^* = 0, \qquad B_2^* = K = 100\ \text{g/planta}$$

### 2.2 Jacobiano y autovalores

En una dimensión el "jacobiano" es la pendiente $f'(B) = r\left(1 - \frac{2B}{K}\right)$:

$$f'(B_1^*) = +r = +0.0450, \qquad f'(B_2^*) = -r = -0.0450$$

### 2.3 Clasificación e interpretación

- $B_1^* = 0$ es **inestable** (repulsor 1D): cualquier biomasa inicial positiva, por pequeña que sea, crece.
- $B_2^* = K$ es **asintóticamente estable**: toda condición inicial $B_0 > 0$ converge a $K$.

*Interpretación agronómica.* Una plántula emergida ($B_0 = 1\ \text{g/planta}$) siempre alcanza la biomasa máxima del sitio si no hay perturbaciones; la escala de tiempo de la relajación es $1/r \approx 22$ días. El valor $B^* = K$ depende de la estimación de $K$, y la velocidad de aproximación depende de $r$ (ambos estimados). La validación numérica confirma la solución exacta: el error máximo de `solve_ivp` frente a la solución analítica es menor que $6.01 \times 10^{-8}$ (el criterio del test es $< 10^{-6} K$).

## 3. Fase 2: plaga y enemigo natural

### 3.1 Equilibrios en forma cerrada

Se igualan a cero ambas ecuaciones. De $\dot E = E(\beta\alpha P - \delta) = 0$ se obtiene $E = 0$ o $P = \delta/(\beta\alpha)$.

- **$E_1$ (extinción):** $(P^*, E^*) = (0, 0)$.
- **$E_2$ (sin enemigo):** $E^* = 0$ y $r_p(1 - P/K_p) - u = 0$, es decir

$$P^* = K_p\left(1 - \frac{u}{r_p}\right), \qquad E^* = 0$$

  Existe en el dominio biológico solo si $u < r_p$.

- **$E_3$ (coexistencia):** $P^* = \delta/(\beta\alpha)$ y $\dot P = 0$ con $P \ne 0$ da

$$P^* = \frac{\delta}{\beta\alpha}, \qquad E^* = \frac{1}{\alpha}\left[r_p\left(1 - \frac{\delta}{\beta\alpha K_p}\right) - u\right]$$

Con los valores por defecto y $u = 0$: $E_1 = (0, 0)$, $E_2 = (40.0, 0)$, $E_3 = (4.5714, 1.7714)$. Con $u = 0.2 > r_p$ solo existe $E_1$ en el dominio biológico.

### 3.2 Jacobiano

$$J_2(P, E) = \begin{pmatrix} r_p\left(1 - \dfrac{2P}{K_p}\right) - \alpha E - u & -\alpha P \\ \beta\alpha E & \beta\alpha P - \delta \end{pmatrix}$$

(SymPy lo entrega equivalente: la entrada $(1,1)$ es $-E\alpha + r_p(1 - P/K_p) - u - P r_p/K_p$.)

### 3.3 Autovalores y clasificación

**Extinción $E_1 = (0, 0)$.** $J_2 = \mathrm{diag}(r_p - u,\; -\delta)$, de modo que los autovalores son

$$\lambda_1 = r_p - u, \qquad \lambda_2 = -\delta = -0.0800$$

- Con $u = 0$: $\lambda = +0.0500,\; -0.0800$, un **punto silla (inestable)**.
- Con $u = 0.2$: $\lambda = -0.1500,\; -0.0800$, un **nodo estable (atractor)**.

**Sin enemigo $E_2 = (K_p(1 - u/r_p), 0)$.** La matriz es triangular, con autovalores

$$\lambda_1 = -(r_p - u), \qquad \lambda_2 = \beta\alpha K_p\left(1 - \frac{u}{r_p}\right) - \delta$$

Con $u = 0$: $\lambda = -0.0500,\; +0.6200$, un **punto silla (inestable)**. La dirección inestable corresponde a la invasión del enemigo natural: con la plaga en su capacidad de carga el recurso para el enemigo es abundante ($\beta\alpha K_p = 0.70 \gg \delta = 0.08$).

**Coexistencia $E_3 = (4.5714, 1.7714)$.** En este punto $J_{22} = 0$ y el polinomio característico es $\lambda^2 - J_{11}\lambda + \beta\alpha^2 P^* E^* = 0$ con

$$J_{11} = -\frac{r_p P^*}{K_p} = -0.0057143$$

La traza es $-0.00571$ y el determinante $\beta\alpha^2 P^*E^* = 0.003543$, por lo que

$$\lambda = -0.00285714 \pm 0.05945329\,i$$

Parte real negativa y parte imaginaria no nula: un **foco estable (espiral atractora)**. La parte real es pequeña, por lo que el amortiguamiento es muy lento (escala de $\approx 350$ días) y el periodo de las oscilaciones es $2\pi/0.0595 \approx 106$ días.

### 3.4 Condición de extinción de la plaga bajo control químico

El autovalor del origen en la dirección de la plaga es $r_p - u$. Cambia de signo en

$$\boxed{u \ge r_p = 0.050\ \text{d}^{-1}}$$

Para $u < r_p$ el origen es una silla y la plaga persiste en $E_2$ o $E_3$; para $u > r_p$ el origen es un nodo estable y la rama $P^* = K_p(1 - u/r_p)$ sale del dominio biológico (se vuelve negativa). Ambos equilibrios se intercambian la estabilidad en $u = r_p$, donde se cruzan: es una **bifurcación transcrítica**. El diagrama de bifurcación está en la figura `figures/bifurcation_u.png`.

### 3.5 Condición de persistencia del enemigo natural

$E_3$ tiene $E^* > 0$ si y solo si

$$\boxed{\frac{\delta}{\beta\alpha} < K_p\left(1 - \frac{u}{r_p}\right)}$$

Es decir, la densidad de plaga que el enemigo necesita para mantenerse ($P^* = \delta/(\beta\alpha) = 4.57$) debe ser menor que la que la plaga alcanzaría sin enemigo ($40$ con $u = 0$). Con los valores por defecto la condición se cumple con holgura para $u = 0$, y falla si $u \gtrsim r_p\left(1 - \frac{\delta}{\beta\alpha K_p}\right) = 0.0443$. Es decir, **un control químico sub-letal ($0.0443 < u < r_p$) elimina al enemigo natural antes de eliminar la plaga**.

### 3.6 Interpretación agronómica de la Fase 2

1. Sin control ($u = 0$) ni el origen ni la ausencia de enemigo son estados estables: la plaga siempre invade y el enemigo natural siempre invade cuando la plaga existe. El sistema converge en espiral a la coexistencia $E_3$ con $\approx 4.6$ larvas/planta y $\approx 1.8$ parasitoides/planta, muy por debajo de $K_p = 40$. Es decir, el control biológico por sí solo regula la plaga a ~11% de su capacidad.
2. Las oscilaciones son lentamente amortiguadas: en campo se esperan ciclos plaga–parasitoide de ~106 días (poco más de una campaña de 180 días), con picos sucesivos de plaga.
3. La dosis química $u \ge r_p$ lleva la plaga a extinción, pero también es letal para el enemigo (que entonces decae a $-\delta$): el sistema no se recupera por sí mismo tras suspender el control.
4. **Todos estos valores dependen de parámetros estimados** ($r_p, K_p, \alpha, \beta, \delta$, y $u$ para el control). La coexistencia $P^* = \delta/(\beta\alpha)$ es especialmente sensible a $\beta\alpha$ (producto de dos estimados).

## 4. Fase 3: sistema acoplado $(B, P, E)$

### 4.1 Equilibrios (autónomo, $\varepsilon_0 = 0$)

- **$E_1$ (origen):** $(0, 0, 0)$.
- **$E_2$ (cultivo virgen):** $(K, 0, 0)$.
- **$E_3$ (sin enemigo):** $E^* = 0$, $P = cB(1 - u/r_p)$ y $r(1 - B/K) = \gamma P$:

$$B^* = \frac{rK}{r + K\gamma c\,(1 - u/r_p)}, \qquad P^* = cB^*\left(1 - \frac{u}{r_p}\right)$$

- **$E_4$ (coexistencia):** $P^* = \delta/(\beta\alpha)$, $B^* = K\left(1 - \dfrac{\gamma P^*}{r}\right)$ y, de $\dot P = 0$,

$$E^* = \frac{1}{\alpha}\left[r_p - u - \frac{r_p P^*}{c B^*}\right]$$

Valores por defecto con $u = 0$:

| Equilibrio | $B^*$ | $P^*$ | $E^*$ |
| :--- | :---: | :---: | :---: |
| $E_1$ | 0 | 0 | 0 |
| $E_2$ | 100.0 | 0 | 0 |
| $E_3$ | 52.94 | 21.18 | 0 |
| $E_4$ | 89.84 | 4.57 | 1.75 |

Con $u = 0.2 > r_p$ solo existen $E_1$ y $E_2$ en el dominio biológico: $E_3$ requiere $u < r_p$ y $E_4$ tiene $E^* < 0$.

### 4.2 Jacobiano (con $\varepsilon_0 = 0$)

$$J_3(B,P,E) = \begin{pmatrix} r - \dfrac{2rB}{K} - \gamma P & -\gamma B & 0 \\ \dfrac{r_p P^2}{c B^2} & r_p - \dfrac{2 r_p P}{cB} - \alpha E - u & -\alpha P \\ 0 & \beta\alpha E & \beta\alpha P - \delta \end{pmatrix}$$

Los autovalores se evalúan numéricamente en cada equilibrio con los parámetros por defecto (la forma cerrada de las raíces del polinomio cúbico no aporta información adicional).

### 4.3 Autovalores y clasificación ($u = 0$)

- **$E_1 = (0,0,0)$:** $J_3 = \mathrm{diag}(r,\, r_p,\, -\delta)$, así que $\lambda = +0.0450,\; +0.0500,\; -0.0800$: **silla inestable** con dos direcciones inestables (crecimiento del cultivo y de la plaga).
- **$E_2 = (K,0,0)$:** $\lambda = -0.0450,\; +0.0500,\; -0.0800$: **silla inestable** con una dirección inestable (la entrada de la plaga, $r_p - u$).
- **$E_3 = (52.94, 21.18, 0)$:** $\lambda = -0.0369 \pm 0.0298\,i,\; +0.2906$: **silla espiral inestable**. El autovalor real positivo corresponde a la invasión del enemigo natural; el par complejo, a la oscilación amortiguada cultivo–plaga.
- **$E_4 = (89.84, 4.57, 1.75)$:** $\lambda = -0.0402,\; -0.0033 \pm 0.0592\,i$: **foco-nodo estable (atractor 3D)**. La parte real del par complejo ($-0.0033$) es casi la de la Fase 2 ($-0.0029$): el cultivo cambia poco la dinámica plaga–enemigo.

### 4.4 Autovalores y clasificación ($u = 0.2$)

- **$E_2 = (K, 0, 0)$ (control total):** $\lambda = -0.0450,\; -0.1500,\; -0.0800$: **nodo estable 3D (atractor)**. Los tres autovalores son los de la Fase 1 ($-r$), el de la plaga ($r_p - u$) y el del enemigo ($-\delta$).
- $E_1$ sigue siendo inestable (silla: $+0.0450,\; -0.0800,\; -0.1500$) por la dirección del cultivo.

### 4.5 Interpretación agronómica de la Fase 3

1. **Sin control, la coexistencia $E_4$ es el único atractor.** La plaga no se elimina, pero el enemigo natural la mantiene en $\approx 4.6$ larvas/planta y el cultivo alcanza $B^* \approx 89.84$ de $K = 100$. El **control biológico rescata ~90% de $K$**.
2. **Sin enemigo natural ($E_3$)** el cultivo cae a $B^* = 52.94$ ($\approx 53\%$ de $K$) con $21.2$ larvas/planta; ese estado es inestable porque el enemigo puede invadir (autovalor $+0.2906$). Por eso conservar la población de parasitoides es decisivo: si se pierde, el cultivo pierde cerca de la mitad de la biomasa.
3. **Control químico $u \ge r_p$:** el equilibrio $E_2$ (cultivo virgen) se vuelve un atractor estable. La plaga desaparece (bifurcación transcrítica en $u = r_p = 0.050$) y el cultivo llega a $K$. Pero esto exige una dosis continua $u \ge r_p$; si el control es sub-letal el enemigo natural puede desaparecer sin que se elimine la plaga (sección 3.5).
4. **Dependencia de estimados.** Todos los valores numéricos dependen de parámetros estimados; $\gamma$ y $c$ (que determinan cuánto daña la plaga al cultivo) son los menos respaldados por observaciones directas y gobiernan $B^*$ en $E_3$ y $E_4$. La estructura cualitativa (tipos de silla, estabilidad de $E_4$ y de $E_2$ con $u > r_p$) es robusta; el rescate del 90% no lo es.

## 5. Tabla de clasificación

| Fase | Equilibrio | Estado / Coordenadas ($B^*, P^*, E^*$) | Autovalores $\lambda_i$ | Clasificación de Estabilidad | Depende de Estimados |
| :---: | :--- | :---: | :---: | :--- | :---: |
| **Fase 1** | $B_1^*$ (Origen) | $B^* = 0.0\text{ g/planta}$ | $+0.0450$ | Inestable (repulsor 1D) | Sí ($r$) |
| **Fase 1** | $B_2^*$ (Capacidad) | $B^* = 100.0\text{ g/planta}$ | $-0.0450$ | **Asintóticamente estable** | Sí ($r, K$) |
| **Fase 2** ($u=0$) | $E_1$ (Extinción) | $(P^*, E^*) = (0.0, 0.0)$ | $+0.0500,\; -0.0800$ | Punto silla (inestable) | Sí ($r_p, \delta$) |
| **Fase 2** ($u=0$) | $E_2$ (Sin enemigo) | $(P^*, E^*) = (40.0, 0.0)$ | $-0.0500,\; +0.6200$ | Punto silla (inestable) | Sí ($r_p, K_p, \alpha, \beta, \delta$) |
| **Fase 2** ($u=0$) | $E_3$ (Coexistencia) | $(P^*, E^*) = (4.5714, 1.7714)$ | $-0.0029 \pm 0.0595 i$ | **Foco estable (espiral atractora)** | Sí ($r_p, K_p, \alpha, \beta, \delta$) |
| **Fase 2** ($u=0.2$) | $E_1$ (Extinción) | $(P^*, E^*) = (0.0, 0.0)$ | $-0.1500,\; -0.0800$ | **Nodo estable (atractor)** | Sí ($r_p, \delta, u$) |
| **Fase 3** ($u=0$) | $E_1$ (Origen) | $(B^*, P^*, E^*) = (0.0, 0.0, 0.0)$ | $+0.0450,\; +0.0500,\; -0.0800$ | Punto silla inestable (2 dim inest.) | Sí ($r, r_p, \delta$) |
| **Fase 3** ($u=0$) | $E_2$ (Cultivo virgen) | $(B^*, P^*, E^*) = (100.0, 0.0, 0.0)$ | $-0.0450,\; +0.0500,\; -0.0800$ | Punto silla inestable (1 dim inest.) | Sí ($r, K, r_p, \delta$) |
| **Fase 3** ($u=0$) | $E_3$ (Sin enemigo) | $(B^*, P^*, E^*) = (52.94, 21.18, 0.0)$ | $-0.0369 \pm 0.0298 i,\; +0.2906$ | Punto silla espiral inestable | Sí ($r, K, r_p, c, \gamma, \alpha, \beta, \delta$) |
| **Fase 3** ($u=0$) | $E_4$ (Coexistencia) | $(B^*, P^*, E^*) = (89.84, 4.57, 1.75)$ | $-0.0402,\; -0.0033 \pm 0.0592 i$ | **Foco-nodo estable (atractor 3D)** | Sí ($r, K, r_p, c, \gamma, \alpha, \beta, \delta$) |
| **Fase 3** ($u=0.2$) | $E_2$ (Control total) | $(B^*, P^*, E^*) = (100.0, 0.0, 0.0)$ | $-0.0450,\; -0.1500,\; -0.0800$ | **Nodo estable 3D (atractor)** | Sí ($r, K, r_p, \delta, u$) |

Todas las filas dependen de parámetros estimados (columna final): ningún valor numérico es un dato reportado directamente. Los resultados cualitativos (signo de cada autovalor) son los más robustos; las magnitudes dependen de las estimaciones.

## 6. Figuras

Las figuras se generan con `analisis/validate.py` y están en `analisis/figures/`.

- **Plano de fases plaga–enemigo (Fase 2):** [`figures/phase_plane_pe.png`](figures/phase_plane_pe.png). Muestra la espiral que converge a $E_3 = (4.57, 1.77)$ y las sillas $E_1$ y $E_2$ de la sección 3. La rotación lenta confirma la parte real pequeña $-0.0029$.
- **Trayectorias por escenario (Fase 3):** [`figures/scenarios_trajectories.png`](figures/scenarios_trajectories.png). Integra el sistema acoplado completo (con forzamiento estacional y $\varepsilon_0 = 10^{-4}$) para los cuatro escenarios climáticos (año normal, seco, helada, muy lluvioso). Los niveles de biomasa difieren de $B^* = 89.84$ porque la campaña dura 180 días (no se alcanza el equilibrio) y porque los escenarios usan otros $K, r_p, \delta$.
- **Diagrama de bifurcación en $u$:** [`figures/bifurcation_u.png`](figures/bifurcation_u.png). Muestra la rama de plaga $P^*(u)$ y el cambio de estabilidad en $u = r_p = 0.050$ (bifurcación transcrítica), coherente con la sección 3.4.

## 7. Verificación

| Comprobación | Resultado |
| :--- | :--- |
| `solve_ivp` frente a la solución exacta logística | Error máximo $< 6.01 \times 10^{-8}$ (criterio: $< 10^{-6} K$) |
| Campo vectorial de la Fase 2 en cada equilibrio | $\lvert \dot P \rvert, \lvert \dot E \rvert < 10^{-9}$ |
| Equilibrio libre de plaga | Estable si $u > r_p$, inestable si $u < r_p$ |
| CSV de referencia (4 escenarios) | 181 filas diarias hasta el día 180, sin NaN, $B, P, E \ge 0$ |

Los equilibrios de la Fase 3 coinciden con los de `simulador/src/core/equilibria.ts` (E1 a E4).

## 8. Resumen de conclusiones

1. La logística tiene un único atractor, $K$; el origen es repulsor.
2. En la Fase 2 sin control el sistema converge en espiral lenta a la coexistencia $(4.57, 1.77)$; el control biológico mantiene la plaga en ~11% de $K_p$.
3. El control químico con $u \ge r_p = 0.050$ extingue la plaga mediante una bifurcación transcrítica; con $u$ sub-letal se pierde primero el enemigo natural (condición de persistencia, sección 3.5).
4. En la Fase 3 la coexistencia $E_4$ rescata ~90% de $K$ ($B^* \approx 89.84$ de $100$); sin enemigo natural el cultivo cae a $\approx 53$.
5. **Todos los valores numéricos dependen de parámetros estimados**; el análisis de sensibilidad (`SENSIBILIDAD.md`) cuantifica cuáles requieren datos de campo con mayor prioridad.
