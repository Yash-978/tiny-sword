export interface CircleObstacle {
  x: number;
  y: number;
  radius: number;
  kind: 'tree' | 'tower' | 'rock';
}

export interface HorizontalCapsuleObstacle {
  x: number;
  y: number;
  radius: number;
  halfLength: number;
  kind: 'castle';
}

export interface BoxObstacle {
  x: number;
  y: number;
  halfWidth: number;
  halfHeight: number;
  kind: 'archery' | 'building';
}

export interface IslandPlayBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export function closestPointOnHorizontalCapsuleSpine(
  px: number,
  capsule: HorizontalCapsuleObstacle
): { cx: number; cy: number } {
  const minX = capsule.x - capsule.halfLength;
  const maxX = capsule.x + capsule.halfLength;
  const cx = Math.max(minX, Math.min(maxX, px));
  return { cx, cy: capsule.y };
}

export function pointHitsHorizontalCapsule(
  px: number,
  py: number,
  entityRadius: number,
  capsule: HorizontalCapsuleObstacle
): boolean {
  const { cx, cy } = closestPointOnHorizontalCapsuleSpine(px, capsule);
  const dx = px - cx;
  const dy = py - cy;
  const minDist = capsule.radius + entityRadius;
  return dx * dx + dy * dy < minDist * minDist;
}

export function closestPointOnBox(
  px: number,
  py: number,
  box: BoxObstacle
): { cx: number; cy: number; inside: boolean } {
  const minX = box.x - box.halfWidth;
  const maxX = box.x + box.halfWidth;
  const minY = box.y - box.halfHeight;
  const maxY = box.y + box.halfHeight;
  const cx = Math.max(minX, Math.min(maxX, px));
  const cy = Math.max(minY, Math.min(maxY, py));
  const inside = px >= minX && px <= maxX && py >= minY && py <= maxY;
  return { cx, cy, inside };
}

export function pointHitsBox(
  px: number,
  py: number,
  entityRadius: number,
  box: BoxObstacle
): boolean {
  const { cx, cy, inside } = closestPointOnBox(px, py, box);
  if (inside) return true;
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy < entityRadius * entityRadius;
}

/**
 * Resolves circle obstacles, horizontal capsule obstacles (e.g. Black Castle),
 * solid box obstacles (e.g. Black Archery building), and clamps inside island bounds.
 */
export function resolveWorldCollision(
  x: number,
  y: number,
  entityRadius: number,
  obstacles: CircleObstacle[],
  bounds: IslandPlayBounds,
  capsules: HorizontalCapsuleObstacle[] = [],
  boxes: BoxObstacle[] = []
): { x: number; y: number; hitBoundary: boolean } {
  let rx = x;
  let ry = y;
  let hitBoundary = false;

  // Iterative resolution prevents corner wedging between nearby obstacles
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      const dx = rx - obs.x;
      const dy = ry - obs.y;
      const minDist = entityRadius + obs.radius;
      const distSq = dx * dx + dy * dy;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq) || 0.001;
        const overlap = minDist - dist;
        rx += (dx / dist) * overlap;
        ry += (dy / dist) * overlap;
      }
    }

    for (let i = 0; i < capsules.length; i++) {
      const cap = capsules[i];
      const { cx, cy } = closestPointOnHorizontalCapsuleSpine(rx, cap);
      const dx = rx - cx;
      const dy = ry - cy;
      const minDist = cap.radius + entityRadius;
      const distSq = dx * dx + dy * dy;
      if (distSq < minDist * minDist) {
        if (distSq < 0.0001) {
          ry = cy + (ry >= cy ? minDist : -minDist);
        } else {
          const dist = Math.sqrt(distSq);
          const overlap = minDist - dist;
          rx += (dx / dist) * overlap;
          ry += (dy / dist) * overlap;
        }
      }
    }

    for (let i = 0; i < boxes.length; i++) {
      const box = boxes[i];
      const minX = box.x - box.halfWidth;
      const maxX = box.x + box.halfWidth;
      const minY = box.y - box.halfHeight;
      const maxY = box.y + box.halfHeight;

      if (rx >= minX && rx <= maxX && ry >= minY && ry <= maxY) {
        const pushLeft = rx - minX + entityRadius;
        const pushRight = maxX - rx + entityRadius;
        const pushTop = ry - minY + entityRadius;
        const pushBottom = maxY - ry + entityRadius;
        const minPush = Math.min(pushLeft, pushRight, pushTop, pushBottom);
        if (minPush === pushLeft) rx = minX - entityRadius;
        else if (minPush === pushRight) rx = maxX + entityRadius;
        else if (minPush === pushTop) ry = minY - entityRadius;
        else ry = maxY + entityRadius;
      } else {
        const cx = Math.max(minX, Math.min(maxX, rx));
        const cy = Math.max(minY, Math.min(maxY, ry));
        const dx = rx - cx;
        const dy = ry - cy;
        const distSq = dx * dx + dy * dy;
        if (distSq < entityRadius * entityRadius) {
          const dist = Math.sqrt(distSq) || 0.001;
          const overlap = entityRadius - dist;
          rx += (dx / dist) * overlap;
          ry += (dy / dist) * overlap;
        }
      }
    }

    if (rx < bounds.minX + entityRadius) {
      rx = bounds.minX + entityRadius;
      hitBoundary = true;
    } else if (rx > bounds.maxX - entityRadius) {
      rx = bounds.maxX - entityRadius;
      hitBoundary = true;
    }

    if (ry < bounds.minY + entityRadius) {
      ry = bounds.minY + entityRadius;
      hitBoundary = true;
    } else if (ry > bounds.maxY - entityRadius) {
      ry = bounds.maxY - entityRadius;
      hitBoundary = true;
    }
  }

  return { x: rx, y: ry, hitBoundary };
}
