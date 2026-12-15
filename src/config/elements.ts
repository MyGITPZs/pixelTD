import { ElementType } from '../types/game';

export const ELEMENT_COLORS: Record<ElementType, string> = {
  Fire: '#ff5d47',
  Water: '#4aa3ff',
  Wind: '#58d68d',
  Thunder: '#ffd147',
  Light: '#fff3a1',
  Dark: '#b470ff',
};

const ADVANTAGE_MAP: Record<ElementType, ElementType> = {
  Fire: 'Wind',
  Wind: 'Thunder',
  Thunder: 'Water',
  Water: 'Fire',
  Light: 'Dark',
  Dark: 'Light',
};

export function getElementMultiplier(attacker: ElementType, defender: ElementType): number {
  if (ADVANTAGE_MAP[attacker] === defender) return 1.25;
  if (ADVANTAGE_MAP[defender] === attacker) {
    if ((attacker === 'Light' && defender === 'Dark') || (attacker === 'Dark' && defender === 'Light')) {
      return 1.25;
    }
    return 0.85;
  }
  return 1.0;
}
