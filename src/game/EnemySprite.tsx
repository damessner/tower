import { getEnemy } from './defs';
import type { EnemyId } from './defs';
import { VectorSprite } from './VectorSprite';

export function EnemySprite({ id, size = 64 }: { id: EnemyId; size?: number }) {
  const def = getEnemy(id);
  return <VectorSprite id={id} color={def.color} accent={def.accent} size={size} label={def.name} />;
}
