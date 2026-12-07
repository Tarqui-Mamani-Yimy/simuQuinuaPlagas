import { logisticExact, type LogisticExactParams } from "./analytic";
import { logistic } from "./models";
import { euler, rk4, type Solution } from "./solvers";

export interface StepError {
  h: number;
  eulerError: number;
  rk4Error: number;
}

function maxExactError(solution: { t: number[]; y: number[][] }, params: LogisticExactParams): number {
  return Math.max(...solution.t.map((t, index) => Math.abs(solution.y[index][0] - logisticExact(t, params))));
}

/** Compare Euler and RK4 against the exact autonomous logistic solution. */
export function errorVsStep(params: LogisticExactParams, steps: number[]): StepError[] {
  const field = logistic(params);
  return steps.map((h) => ({
    h,
    eulerError: maxExactError(euler(field, [params.B0], 0, 180, h), params),
    rk4Error: maxExactError(rk4(field, [params.B0], 0, 180, h), params),
  }));
}

export interface MethodCurves {
  euler: Solution;
  rk4: Solution;
  /** Exact logistic solution sampled at the RK4 times. */
  exact: number[];
}

/** Euler, RK4 and exact logistic trajectories at one step h, for plotting. */
export function methodCurves(params: LogisticExactParams, h: number): MethodCurves {
  const field = logistic(params);
  const rk4Run = rk4(field, [params.B0], 0, 180, h);
  return {
    euler: euler(field, [params.B0], 0, 180, h),
    rk4: rk4Run,
    exact: rk4Run.t.map((t) => logisticExact(t, params)),
  };
}

/** Least-squares convergence order, represented by the log-log slope. */
export function observedOrder(hs: number[], errors: number[]): number {
  if (hs.length !== errors.length || hs.length < 2) throw new Error("At least two matching step/error values are required");
  const x = hs.map((h) => Math.log(h));
  const y = errors.map((error) => Math.log(error));
  const meanX = x.reduce((sum, value) => sum + value, 0) / x.length;
  const meanY = y.reduce((sum, value) => sum + value, 0) / y.length;
  const numerator = x.reduce((sum, value, index) => sum + (value - meanX) * (y[index] - meanY), 0);
  const denominator = x.reduce((sum, value) => sum + (value - meanX) ** 2, 0);
  return numerator / denominator;
}
