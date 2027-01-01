export interface LifeHealthConfig {
  type: 'healthbar';
  currentHealth: number;
  maxHealth: number;
  showNumbers?: boolean;
}

export function createLifeConfig(
  currentHealth: number,
  maxHealth: number = 100,
  showNumbers: boolean = true
): LifeHealthConfig {
  return {
    type: 'healthbar',
    currentHealth,
    maxHealth,
    showNumbers
  };
}
