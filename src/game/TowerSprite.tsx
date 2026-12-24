import { getTower } from './defs';
import type { TowerId } from './defs';
import { VectorSprite } from './VectorSprite';

export function TowerSprite({ id, size = 64 }: { id: TowerId; size?: number }) {
  const def = getTower(id);
  return <VectorSprite id={id} color={def.color} accent={def.accent} size={size} label={def.name} />;
}
