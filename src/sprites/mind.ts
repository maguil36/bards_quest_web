export interface MindTooltipConfig {
  type: 'tooltip';
  mentalState: string;
}

export function createMindConfig(mentalState: string): MindTooltipConfig {
  return {
    type: 'tooltip',
    mentalState
  };
}
