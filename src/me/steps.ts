// 온보딩: which steps there are, and where the learner was when iOS closed the app (pure except load/save).
export type StepId = 'hello' | 'install' | 'goal' | 'name' | 'packs';

const KEY = 'job-hunter:onboarding:v1';

/** `install`: an iPhone or iPad where the app is not on the home screen yet. */
export const stepsFor = (install: boolean): StepId[] => (install ? ['hello', 'install', 'goal', 'name', 'packs'] : ['hello', 'goal', 'name', 'packs']);

/** The step to show: the one in the address, else the one remembered when the app was opened, else the first. */
export function stepOf(steps: readonly StepId[], inAddress: string | null, remembered: string | null): StepId {
  return steps.find((s) => s === inAddress) ?? steps.find((s) => s === remembered) ?? steps[0];
}

export function loadStep(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** null = finished */
export function saveStep(step: StepId | null): void {
  try {
    if (step) localStorage.setItem(KEY, step);
    else localStorage.removeItem(KEY);
  } catch {
    /* starts at the first step next time */
  }
}
