import { ELEMENT_COLORS } from '../config/elements';
import {
  DOT_SPRITES,
  ELEMENT_SPRITES,
  getCachedSprite,
  getEnemySpriteUrl,
  getMapBackgroundUrl,
  getUnitSpriteUrl,
  PixelSprite,
} from '../config/sprites';
import { getUnitStatsAtLevel, UNIT_MAP } from '../config/units';
import { ActiveEnemy, AttackShape, MapTheme, PlacedUnit, Vec2 } from '../types/game';
import { GameEngine } from './GameEngine';

export interface HoverState {
  tile: Vec2 | null;
  placingUnitId: string | null;
}

export function renderGame(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  hover: HoverState
) {
  ctx.imageSmoothingEnabled = true;
  const { cols, rows, tileSize, theme } = engine.map;
  const width = cols * tileSize;
  const height = rows * tileSize;

  ctx.clearRect(0, 0, width, height);

  // 1. Draw chibi map background (or fallback tiles while loading)
  const mapImg = getCachedSprite(getMapBackgroundUrl(engine.map.id));
  if (mapImg) {
    ctx.drawImage(mapImg, 0, 0, width, height);
    // Subtle grid & path guide when placing a unit
    if (hover.placingUnitId) {
      ctx.save();
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const key = `${c},${r}`;
          const x = c * tileSize;
          const y = r * tileSize;
          if (engine.pathTiles.has(key) || engine.blockedTiles.has(key)) {
            ctx.fillStyle = 'rgba(232, 66, 78, 0.14)';
            ctx.fillRect(x, y, tileSize, tileSize);
          } else {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
            ctx.lineWidth = 1;
            ctx.strokeRect(x, y, tileSize, tileSize);
          }
        }
      }
      ctx.restore();
    }
  } else {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const key = `${c},${r}`;
        const x = c * tileSize;
        const y = r * tileSize;
        const isDark = (c + r) % 2 === 0;

        if (engine.pathTiles.has(key)) {
          ctx.fillStyle = isDark ? theme.pathA : theme.pathB;
          ctx.fillRect(x, y, tileSize, tileSize);
          ctx.fillStyle = 'rgba(255,255,255,0.04)';
          ctx.fillRect(x + 4, y + 4, 4, 4);
        } else {
          ctx.fillStyle = isDark ? theme.grassA : theme.grassB;
          ctx.fillRect(x, y, tileSize, tileSize);
        }

        if (engine.blockedTiles.has(key)) {
          drawObstacle(ctx, x, y, tileSize, theme);
        }
      }
    }
  }

  // 2. Draw spawn portal & base crystal
  const start = engine.worldWaypoints[0];
  const end = engine.worldWaypoints[engine.worldWaypoints.length - 1];
  drawPortal(ctx, start.x, start.y);
  drawBaseCrystal(ctx, end.x, end.y, engine.baseHp / engine.maxBaseHp);

  // 3. Draw placement preview
  if (hover.tile && hover.placingUnitId) {
    const cfg = UNIT_MAP[hover.placingUnitId];
    if (cfg) {
      const valid = engine.canPlaceAt(hover.tile.x, hover.tile.y);
      const px = hover.tile.x * tileSize;
      const py = hover.tile.y * tileSize;
      const cx = px + tileSize / 2;
      const cy = py + tileSize / 2;

      ctx.fillStyle = valid ? 'rgba(88, 214, 141, 0.35)' : 'rgba(232, 66, 78, 0.4)';
      ctx.fillRect(px, py, tileSize, tileSize);

      ctx.beginPath();
      ctx.arc(cx, cy, cfg.range, 0, Math.PI * 2);
      ctx.fillStyle = valid ? 'rgba(88, 214, 141, 0.12)' : 'rgba(232, 66, 78, 0.12)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = valid ? '#58d68d' : '#e8424e';
      ctx.stroke();

      drawAttackShapePreview(
        ctx,
        cx,
        cy,
        cfg.range,
        cfg.attackShape,
        0,
        cfg.aoeRadius,
        valid ? '#58d68d' : '#e8424e'
      );
    }
  }

  // 4. Draw selected unit range & hitbox preview
  if (engine.selectedUnitId) {
    const selected = engine.units.find((u) => u.instanceId === engine.selectedUnitId);
    if (selected) {
      const cfg = UNIT_MAP[selected.configId];
      if (cfg) {
        const stats = getUnitStatsAtLevel(
          cfg,
          selected.level,
          selected.trait,
          selected.shiny,
          selected.buffedDamagePct,
          selected.stars,
          selected.evolved,
          selected.trait2
        );
        ctx.beginPath();
        ctx.arc(selected.x, selected.y, stats.range, 0, Math.PI * 2);
        ctx.fillStyle =
          cfg.role === 'Support' ? 'rgba(255, 243, 161, 0.14)' : 'rgba(255, 206, 96, 0.12)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = cfg.role === 'Support' ? '#fff3a1' : '#ffce60';
        ctx.stroke();

        if (cfg.role === 'DPS') {
          drawAttackShapePreview(
            ctx,
            selected.x,
            selected.y,
            stats.range,
            cfg.attackShape,
            selected.facingAngle,
            cfg.aoeRadius,
            cfg.accentColor
          );
        }
      }
    }
  }

  // 5. Draw AoE / Line / Cone effects
  for (const fx of engine.effects) {
    const alpha = Math.max(0, fx.life / fx.maxLife);
    if (fx.kind === 'line' && fx.x2 !== undefined && fx.y2 !== undefined) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 6 * alpha + 2;
      ctx.beginPath();
      ctx.moveTo(fx.x, fx.y);
      ctx.lineTo(fx.x2, fx.y2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    } else if (fx.kind === 'cone' && fx.angle !== undefined) {
      ctx.save();
      ctx.globalAlpha = alpha * 0.45;
      ctx.fillStyle = fx.color;
      ctx.beginPath();
      ctx.moveTo(fx.x, fx.y);
      ctx.arc(fx.x, fx.y, fx.radius, fx.angle - 0.65, fx.angle + 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    } else {
      const currentRadius = fx.radius * (1 - alpha * 0.3);
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, currentRadius, 0, Math.PI * 2);
      ctx.fillStyle = fx.color;
      ctx.globalAlpha = alpha * 0.38;
      ctx.fill();
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 2;
      ctx.strokeStyle = fx.color;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  // 6. Draw placed units
  for (const unit of engine.units) {
    drawPixelUnit(ctx, unit, unit.instanceId === engine.selectedUnitId);
  }

  // 7. Draw enemies
  for (const enemy of engine.enemies) {
    drawPixelEnemy(ctx, enemy);
  }

  // 8. Draw projectiles
  for (const proj of engine.projectiles) {
    ctx.fillStyle = '#0a0810';
    ctx.fillRect(Math.round(proj.x - 4), Math.round(proj.y - 4), 8, 8);
    ctx.fillStyle = proj.color;
    ctx.fillRect(Math.round(proj.x - 3), Math.round(proj.y - 3), 6, 6);
  }

  // 9. Draw floating texts
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  for (const ft of engine.floatingTexts) {
    ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
    ctx.fillStyle = '#000';
    ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
  }
  ctx.globalAlpha = 1;
}

function drawObstacle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  theme: MapTheme
) {
  ctx.fillStyle = theme.obstacleDark;
  ctx.fillRect(x + 6, y + 8, size - 12, size - 14);
  ctx.fillStyle = theme.obstacleMid;
  ctx.fillRect(x + 8, y + 6, size - 16, size - 18);
  ctx.fillStyle = theme.obstacleLight;
  ctx.fillRect(x + 12, y + 10, 8, 8);
}

function drawPortal(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.fillStyle = '#241438';
  ctx.fillRect(cx - 14, cy - 14, 28, 28);
  ctx.fillStyle = '#9b59b6';
  ctx.fillRect(cx - 10, cy - 10, 20, 20);
  ctx.fillStyle = '#e8daef';
  ctx.fillRect(cx - 4, cy - 4, 8, 8);
}

function drawBaseCrystal(ctx: CanvasRenderingContext2D, cx: number, cy: number, hpRatio: number) {
  ctx.fillStyle = '#0a0810';
  ctx.fillRect(cx - 14, cy - 16, 28, 32);
  ctx.fillStyle = hpRatio > 0.35 ? '#468cff' : '#e8424e';
  ctx.fillRect(cx - 11, cy - 13, 22, 26);
  ctx.fillStyle = '#cce8ff';
  ctx.fillRect(cx - 5, cy - 8, 10, 12);
}

function drawPixelUnit(ctx: CanvasRenderingContext2D, unit: PlacedUnit, isSelected: boolean) {
  const cfg = UNIT_MAP[unit.configId];
  if (!cfg) return;

  const bounce = unit.attackAnimTimer > 0 ? -3 : 0;
  const x = Math.round(unit.x);
  const y = Math.round(unit.y + bounce);

  if (unit.shiny) {
    ctx.strokeStyle = '#7df9ff';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 14, Math.round(unit.y) - 14, 28, 28);
  }

  if (unit.evolved) {
    ctx.save();
    ctx.strokeStyle = '#c77dff';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 15, Math.round(unit.y) - 15, 30, 30);
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#c77dff';
    ctx.beginPath();
    ctx.arc(x, Math.round(unit.y), 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Evolved golden crown pixels
    ctx.fillStyle = '#ffce60';
    ctx.fillRect(x - 6, y - 20, 3, 3);
    ctx.fillRect(x - 1, y - 21, 3, 4);
    ctx.fillRect(x + 4, y - 20, 3, 3);
  }

  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(x - 11, Math.round(unit.y) + 10, 22, 6);

  if (isSelected) {
    ctx.strokeStyle = '#ffce60';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 16, Math.round(unit.y) - 16, 32, 32);
  }

  const spriteImg = getCachedSprite(getUnitSpriteUrl(unit.configId, unit.shiny, unit.evolved));
  if (spriteImg) {
    const targetH = unit.evolved ? 46 : 40;
    const targetW = Math.round((spriteImg.naturalWidth / spriteImg.naturalHeight) * targetH);
    ctx.save();
    ctx.translate(x, y - 2);
    if (Math.cos(unit.facingAngle) < -0.1) {
      ctx.scale(-1, 1);
    }
    ctx.drawImage(spriteImg, -targetW / 2, -targetH / 2, targetW, targetH);
    ctx.restore();
  } else {
    ctx.fillStyle = '#0a0810';
    ctx.fillRect(x - 10, y - 6, 20, 18);
    ctx.fillStyle = cfg.color;
    ctx.fillRect(x - 8, y - 4, 16, 14);

    ctx.fillStyle = '#0a0810';
    ctx.fillRect(x - 9, y - 16, 18, 13);
    ctx.fillStyle = '#ffe0bd';
    ctx.fillRect(x - 7, y - 13, 14, 9);
    ctx.fillStyle = cfg.accentColor;
    ctx.fillRect(x - 8, y - 16, 16, 5);

    ctx.fillStyle = '#12101a';
    ctx.fillRect(x - 4, y - 10, 2, 3);
    ctx.fillRect(x + 2, y - 10, 2, 3);
  }

  if (unit.buffedDamagePct > 0 && cfg.role === 'DPS') {
    ctx.fillStyle = '#fff3a1';
    ctx.fillRect(x + 9, y - 15, 4, 4);
  }

  if (unit.autoUpgrade) {
    ctx.fillStyle = '#58d68d';
    ctx.fillRect(x - 13, y - 15, 4, 4);
  }

  if (unit.stunTimer > 0) {
    ctx.fillStyle = '#b470ff';
    ctx.fillRect(x - 8, y - 20, 16, 4);
  }

  for (let i = 0; i < Math.min(unit.level, 10); i++) {
    ctx.fillStyle = i >= 5 ? '#7df9ff' : '#ffce60';
    ctx.fillRect(x - 10 + (i % 5) * 4, Math.round(unit.y) + 13 + Math.floor(i / 5) * 4, 3, 3);
  }

  // Element pixel badge (top-right of unit)
  const elemSprite = ELEMENT_SPRITES[cfg.element];
  if (elemSprite) {
    drawSpriteMatrix(ctx, elemSprite, x + 13, Math.round(unit.y) - 13, 1);
  }
}

function drawPixelEnemy(ctx: CanvasRenderingContext2D, enemy: ActiveEnemy) {
  const x = Math.round(enemy.x);
  const y = Math.round(enemy.y);
  const r = enemy.radius;

  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(x - r, y + r - 3, r * 2, 5);

  const enemyImg = getCachedSprite(getEnemySpriteUrl(enemy.configId));
  if (enemyImg) {
    const targetH = enemy.isBoss ? 52 : 34;
    const targetW = Math.round((enemyImg.naturalWidth / enemyImg.naturalHeight) * targetH);
    ctx.save();
    if (enemy.hitFlashTimer > 0) {
      ctx.globalAlpha = 0.55;
    }
    ctx.drawImage(enemyImg, x - targetW / 2, y - targetH / 2 - 2, targetW, targetH);
    ctx.restore();
  } else {
    ctx.fillStyle = '#0a0810';
    ctx.fillRect(x - r - 1, y - r - 1, r * 2 + 2, r * 2 + 2);
    ctx.fillStyle = enemy.hitFlashTimer > 0 ? '#ffffff' : enemy.color;
    ctx.fillRect(x - r + 1, y - r + 1, r * 2 - 2, r * 2 - 2);

    if (enemy.isBoss) {
      ctx.fillStyle = '#ffce60';
      ctx.fillRect(x - 8, y - r - 6, 4, 5);
      ctx.fillRect(x + 4, y - r - 6, 4, 5);
    }

    ctx.fillStyle = '#0a0810';
    ctx.fillRect(x - 5, y - 3, 3, 4);
    ctx.fillRect(x + 2, y - 3, 3, 4);
  }

  const barW = Math.max(24, r * 2 + 4);
  const hpRatio = Math.max(0, enemy.hp / enemy.maxHp);
  ctx.fillStyle = '#0a0810';
  ctx.fillRect(x - barW / 2 - 1, y - r - 10, barW + 2, 6);
  ctx.fillStyle = '#2d2742';
  ctx.fillRect(x - barW / 2, y - r - 9, barW, 4);
  ctx.fillStyle = enemy.isBoss ? '#ffce60' : ELEMENT_COLORS[enemy.element];
  ctx.fillRect(x - barW / 2, y - r - 9, Math.round(barW * hpRatio), 4);

  // Draw active DoT pixel icons above HP bar
  if (enemy.dots.length > 0) {
    const startX = x - ((enemy.dots.length - 1) * 11) / 2;
    enemy.dots.forEach((dot, idx) => {
      const sprite = DOT_SPRITES[dot.type];
      if (sprite) {
        drawSpriteMatrix(ctx, sprite, Math.round(startX + idx * 11), y - r - 17, 1);
      }
    });
  }
}

function drawSpriteMatrix(
  ctx: CanvasRenderingContext2D,
  sprite: PixelSprite,
  cx: number,
  cy: number,
  pixelSize: number
) {
  const h = sprite.rows.length;
  const w = sprite.rows[0]?.length ?? 0;
  const ox = Math.round(cx - (w * pixelSize) / 2);
  const oy = Math.round(cy - (h * pixelSize) / 2);
  for (let r = 0; r < h; r++) {
    const row = sprite.rows[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === '.') continue;
      const color = sprite.palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(ox + c * pixelSize, oy + r * pixelSize, pixelSize, pixelSize);
    }
  }
}

function drawAttackShapePreview(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  range: number,
  shape: AttackShape,
  angle: number,
  aoeRadius: number | undefined,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  if (shape === 'cone') {
    ctx.globalAlpha = 0.16;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, range, angle - 0.65, angle + 0.65);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else if (shape === 'line') {
    const ex = x + Math.cos(angle) * range;
    const ey = y + Math.sin(angle) * range;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 28;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (shape === 'circle' && aoeRadius) {
    const tx = x + Math.cos(angle) * Math.min(range * 0.6, range);
    const ty = y + Math.sin(angle) * Math.min(range * 0.6, range);
    ctx.globalAlpha = 0.18;
    ctx.beginPath();
    ctx.arc(tx, ty, aoeRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.6;
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}
