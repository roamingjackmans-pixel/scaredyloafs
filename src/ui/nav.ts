// Navigation between screens, filled in by main.ts (keeps screens from importing each other in circles).
export const nav = {
  title: (): void => {},
  village: (): void => {},
  startRun: (_level: string, _star: number): void => {},
  resumeRun: (): void => {},
  levels: (): void => {},
  settings: (_after?: () => void): void => {},
  help: (): void => {},
};
