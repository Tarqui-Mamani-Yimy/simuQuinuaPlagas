/**
 * MathML Core elements used by the model equations panel. React renders
 * them natively (MathML namespace); @types/react does not declare them.
 */
import type { DetailedHTMLProps, HTMLAttributes } from "react";

type MathElement = DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
  display?: "block" | "inline";
  mathvariant?: string;
  stretchy?: string;
};

declare module "react" {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      math: MathElement;
      mrow: MathElement;
      mi: MathElement;
      mo: MathElement;
      mn: MathElement;
      mfrac: MathElement;
      msub: MathElement;
      msup: MathElement;
      msubsup: MathElement;
      mtext: MathElement;
      mspace: MathElement & { width?: string };
    }
  }
}
