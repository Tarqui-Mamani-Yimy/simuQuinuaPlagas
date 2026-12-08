/**
 * The model's differential equations, written with native MathML (no
 * extra dependency, works offline): first symbolically, then with the
 * current slider parameters substituted, so each slider maps to a term.
 */

import { useMemo, type ReactNode } from "react";
import type { FrostEvent } from "../core/events";
import type { CoupledParams } from "../core/params";
import { equationValues } from "../core/equationValues";

const box: React.CSSProperties = {
  background: "#fff",
  border: "1px solid #ddd",
  borderRadius: 8,
  padding: "8px 12px",
  fontSize: 15,
  overflowX: "auto",
};

function Frac({ n, d }: { n: ReactNode; d: ReactNode }) {
  return (
    <mfrac>
      <mrow>{n}</mrow>
      <mrow>{d}</mrow>
    </mfrac>
  );
}

function Deriv({ v }: { v: string }) {
  return <Frac n={<><mi mathvariant="normal">d</mi><mi>{v}</mi></>} d={<><mi mathvariant="normal">d</mi><mi>t</mi></>} />;
}

function Sub({ base, sub }: { base: string; sub: string }) {
  return (
    <msub>
      <mi>{base}</mi>
      <mi>{sub}</mi>
    </msub>
  );
}

/** One display equation row. */
function Eq({ children }: { children: ReactNode }) {
  return (
    <math display="block" style={{ margin: "6px 0" }}>
      <mrow>{children}</mrow>
    </math>
  );
}

const dot = <mo>&#x22C5;</mo>;
const minus = <mo>&#x2212;</mo>;

function Symbolic({ frost }: { frost: boolean }) {
  return (
    <>
      <Eq>
        <Deriv v="B" /><mo>=</mo><mi>r</mi><mo>(</mo><mi>t</mi><mo>)</mo><mi>B</mi>
        <mo>(</mo><mn>1</mn>{minus}<Frac n={<mi>B</mi>} d={<mi>K</mi>} /><mo>)</mo>
        {minus}<mi>&#x3B3;</mi><mi>P</mi><mi>B</mi>
      </Eq>
      <Eq>
        <Deriv v="P" /><mo>=</mo><Sub base="r" sub="p" /><mi>P</mi>
        <mo>(</mo><mn>1</mn>{minus}<Frac n={<mi>P</mi>} d={<><mi>c</mi><mi>B</mi></>} /><mo>)</mo>
        {minus}<mi>&#x3B1;</mi><mi>P</mi><mi>E</mi>{minus}<mi>u</mi><mi>P</mi>
      </Eq>
      <Eq>
        <Deriv v="E" /><mo>=</mo><mi>&#x3B2;</mi><mi>&#x3B1;</mi><mi>P</mi><mi>E</mi>{minus}<mi>&#x3B4;</mi><mi>E</mi>
      </Eq>
      <Eq>
        <mi>r</mi><mo>(</mo><mi>t</mi><mo>)</mo><mo>=</mo><Sub base="r" sub="0" />
        <mo>(</mo><mn>1</mn><mo>+</mo><mi>&#x3B5;</mi><mi>sin</mi><mo>&#x2061;</mo>
        <Frac n={<><mn>2</mn><mi>&#x3C0;</mi><mi>t</mi></>} d={<mi>T</mi>} /><mo>)</mo>
      </Eq>
      {frost && (
        <Eq>
          <mi>B</mi><mo>(</mo><msubsup><mi>t</mi><mi>h</mi><mo>+</mo></msubsup><mo>)</mo><mo>=</mo>
          <mo>(</mo><mn>1</mn>{minus}<mi>f</mi><mo>)</mo><mi>B</mi><mo>(</mo><msubsup><mi>t</mi><mi>h</mi><mo>&#x2212;</mo></msubsup><mo>)</mo>
        </Eq>
      )}
    </>
  );
}

function WithValues({ params, frost }: { params: CoupledParams; frost: FrostEvent | null | undefined }) {
  const v = useMemo(() => equationValues(params, frost), [params, frost]);
  const rOfT = v.seasonal ? (
    <><mi>r</mi><mo>(</mo><mi>t</mi><mo>)</mo></>
  ) : (
    <mn>{v.r}</mn>
  );
  return (
    <>
      <Eq>
        <Deriv v="B" /><mo>=</mo>{rOfT}{dot}<mi>B</mi>
        <mo>(</mo><mn>1</mn>{minus}<Frac n={<mi>B</mi>} d={<mn>{v.K}</mn>} /><mo>)</mo>
        {minus}<mn>{v.gamma}</mn>{dot}<mi>P</mi><mi>B</mi>
      </Eq>
      <Eq>
        <Deriv v="P" /><mo>=</mo><mn>{v.rp}</mn>{dot}<mi>P</mi>
        <mo>(</mo><mn>1</mn>{minus}<Frac n={<mi>P</mi>} d={<><mn>{v.c}</mn>{dot}<mi>B</mi></>} /><mo>)</mo>
        {minus}<mn>{v.alpha}</mn>{dot}<mi>P</mi><mi>E</mi>{minus}<mn>{v.u}</mn>{dot}<mi>P</mi>
      </Eq>
      <Eq>
        <Deriv v="E" /><mo>=</mo><mn>{v.betaAlpha}</mn>{dot}<mi>P</mi><mi>E</mi>{minus}<mn>{v.delta}</mn>{dot}<mi>E</mi>
      </Eq>
      {v.seasonal && (
        <Eq>
          <mi>r</mi><mo>(</mo><mi>t</mi><mo>)</mo><mo>=</mo><mn>{v.seasonal.r0}</mn>
          <mo>(</mo><mn>1</mn><mo>+</mo><mn>{v.seasonal.epsilon}</mn><mi>sin</mi><mo>&#x2061;</mo>
          <Frac n={<><mn>2</mn><mi>&#x3C0;</mi><mi>t</mi></>} d={<mn>{v.seasonal.T}</mn>} /><mo>)</mo>
        </Eq>
      )}
      {v.frost && (
        <Eq>
          <mi>B</mi><mo>(</mo><msup><mn>{v.frost.tH}</mn><mo>+</mo></msup><mo>)</mo><mo>=</mo>
          <mn>{v.frost.keep}</mn>{dot}<mi>B</mi><mo>(</mo><msup><mn>{v.frost.tH}</mn><mo>&#x2212;</mo></msup><mo>)</mo>
        </Eq>
      )}
      <Eq>
        <mi>B</mi><mo>(</mo><mn>0</mn><mo>)</mo><mo>=</mo><mn>{v.B0}</mn><mo>,</mo><mspace width="1em" />
        <mi>P</mi><mo>(</mo><mn>0</mn><mo>)</mo><mo>=</mo><mn>{v.P0}</mn><mo>,</mo><mspace width="1em" />
        <mi>E</mi><mo>(</mo><mn>0</mn><mo>)</mo><mo>=</mo><mn>{v.E0}</mn>
      </Eq>
    </>
  );
}

export function ModelEquations({ params, frost }: { params: CoupledParams; frost: FrostEvent | null | undefined }) {
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div style={box}>
        <Symbolic frost={Boolean(frost)} />
      </div>
      <div style={{ fontSize: 13, color: "#444" }}>Con los parámetros actuales (se actualiza al mover los controles):</div>
      <div style={box}>
        <WithValues params={params} frost={frost} />
      </div>
      <div style={{ fontSize: 12, color: "#555" }}>
        B: biomasa del cultivo [g/planta] · P: larvas de kcona kcona [larvas/planta] · E: parasitoides [por planta]. Se
        resuelve con RK4 (h = 0.1 día); la capacidad de la plaga usa c·B más un pequeño regularizador para no dividir nunca por cero.
      </div>
    </div>
  );
}
