import { memo } from 'react';
import { foodName, type FoodId } from '../pet/foods';
import { FOOD_SIZE, mergeRuns, runsToPaths, SPRITES, toColors, type PathList } from '../pet/sprites';

const cache = new Map<string, PathList>();
function pathsOf(id: string): PathList {
  let p = cache.get(id);
  if (!p) cache.set(id, (p = runsToPaths(mergeRuns(toColors((SPRITES.food[id as FoodId] ?? SPRITES.food.seed).icon)))));
  return p;
}

/** A snack, 16 × 16 pixels; `size` in CSS px, best a multiple of 16. Decoration unless `label` is set. */
export const FoodIcon = memo(function FoodIcon({ id, size = 32, label = false }: { id: string; size?: number; label?: boolean }) {
  return (
    <svg className="pet-food" width={size} height={size} viewBox={`0 0 ${FOOD_SIZE} ${FOOD_SIZE}`} shapeRendering="crispEdges" role={label ? 'img' : undefined} aria-label={label ? foodName(id) : undefined} aria-hidden={label ? undefined : true}>
      {pathsOf(id).map((p) => (
        <path key={p.fill} fill={p.fill} d={p.d} />
      ))}
    </svg>
  );
});
