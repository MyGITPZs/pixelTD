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
import { IdleEngine } from './IdleEngine';

function drawPixelSprite(
  ctx: CanvasRenderingContext2D,
  sprite: PixelSprite,
  cx: number,
  cy: number,
  pxSize: number
) {
  const rows = sprite.rows;
  const cols = rows[0]?.length ?? 0;
  const startX = cx - (cols * pxSize) / 2;
  const startY = cy - (rows.length * pxSize) / 2;
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      const color = sprite.palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(startX + c * pxSize), Math.round(startY + r * pxSize), Math.ceil(pxSize), Math.ceil(pxSize));
    }
  }
}

interface BiomePalette {
  skyTop: string;
  skyBot: string;
  hillFar: string;
  hillNear: string;
  treeDark: string;
  treeLight: string;
  groundTop: string;
  groundMain: string;
  groundStripe: string;
  fence: string;
}

const BIOMES: Record<string, BiomePalette> = {
  pixel_valley: {
    skyTop: '#0d1b2a',
    skyBot: '#1b3b4b',
    hillFar: '#163832',
    hillNear: '#1e4d3b',
    treeDark: '#1b4332',
    treeLight: '#2d6a4f',
    groundTop: '#3c7a47',
    groundMain: '#285936',
    groundStripe: '#336b42',
    fence: '#7f5539',
  },
  magma_core: {
    skyTop: '#160a0d',
    skyBot: '#331215',
    hillFar: '#2b1316',
    hillNear: '#3f1c1d',
    treeDark: '#4a1c17',
    treeLight: '#a42416',
    groundTop: '#5c2c24',
    groundMain: '#381a17',
    groundStripe: '#ff5d47',
    fence: '#4a2c2a',
  },
  frost_pass: {
    skyTop: '#0b182e',
    skyBot: '#1c3b63',
    hillFar: '#1e385c',
    hillNear: '#2b4f7d',
    treeDark: '#234a5e',
    treeLight: '#6eb5d9',
    groundTop: '#7ea8cc',
    groundMain: '#52799c',
    groundStripe: '#9bc4e8',
    fence: '#4d6580',
  },
  shadow_citadel: {
    skyTop: '#110a1f',
    skyBot: '#291745',
    hillFar: '#1f1236',
    hillNear: '#2d1c4d',
    treeDark: '#1a0f2e',
    treeLight: '#4e2f7a',
    groundTop: '#3e2c5c',
    groundMain: '#241838',
    groundStripe: '#7f5af0',
    fence: '#4a3869',
  },
  celestial_ruins: {
    skyTop: '#0f2238',
    skyBot: '#2d5375',
    hillFar: '#26425e',
    hillNear: '#375e82',
    treeDark: '#2b4a66',
    treeLight: '#689cc2',
    groundTop: '#8c7d5e',
    groundMain: '#594e3a',
    groundStripe: '#ffce60',
    fence: '#a39370',
  },
};

export function renderIdleGame(ctx: CanvasRenderingContext2D, engine: IdleEngine) {
  ctx.imageSmoothingEnabled = true;
  const { width, height } = engine;
  const biome = BIOMES[engine.mapId] ?? BIOMES.pixel_valley;
  const bgImg = getCachedSprite(getMapBackgroundUrl(engine.mapId));

  if (bgImg) {
    // Seamless ping-pong horizontal scrolling of the 16:9 illustrated map
    const drawH = height;
    const drawW = Math.max(width, Math.round((bgImg.naturalWidth / bgImg.naturalHeight) * drawH));
    const cycleW = drawW * 2;
    const scrollPx = (engine.scrollOffset * 1.45) % cycleW;

    for (let k = 0; k <= 2; k++) {
      const tileX = k * drawW - scrollPx;
      if (tileX + drawW < 0 || tileX > width) continue;
      if (k % 2 === 1) {
        ctx.save();
        ctx.translate(tileX + drawW, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(bgImg, 0, 0, drawW, drawH);
        ctx.restore();
      } else {
        ctx.drawImage(bgImg, tileX, 0, drawW, drawH);
      }
    }

    // Subtle top gradient for crisp Stage/Boss HUD legibility
    const topShade = ctx.createLinearGradient(0, 0, 0, 95);
    topShade.addColorStop(0, 'rgba(10, 8, 18, 0.58)');
    topShade.addColorStop(1, 'rgba(10, 8, 18, 0)');
    ctx.fillStyle = topShade;
    ctx.fillRect(0, 0, width, 95);
  } else {
    // Fallback procedural parallax while image loads
    const skyGrad = ctx.createLinearGradient(0, 0, 0, 250);
    skyGrad.addColorStop(0, biome.skyTop);
    skyGrad.addColorStop(1, biome.skyBot);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    for (let i = 0; i < 18; i++) {
      const sx = (i * 67 + 19) % width;
      const sy = (i * 43 + 11) % 130;
      ctx.fillRect(sx, sy, 2, 2);
    }

    const farOffset = (engine.scrollOffset * 0.25) % width;
    ctx.fillStyle = biome.hillFar;
    for (let rep = 0; rep < 2; rep++) {
      const ox = rep * width - farOffset;
      ctx.beginPath();
      ctx.moveTo(ox, 245);
      ctx.quadraticCurveTo(ox + 90, 165, ox + 190, 235);
      ctx.quadraticCurveTo(ox + 300, 150, ox + 420, 245);
      ctx.lineTo(ox + 420, 270);
      ctx.lineTo(ox, 270);
      ctx.closePath();
      ctx.fill();
    }

    const midOffset = (engine.scrollOffset * 0.55) % width;
    for (let rep = 0; rep < 2; rep++) {
      const ox = rep * width - midOffset;
      for (let i = 0; i < 4; i++) {
        const tx = ox + i * 115 + 35;
        ctx.fillStyle = biome.fence;
        ctx.fillRect(tx - 5, 200, 10, 48);
        ctx.fillStyle = biome.treeDark;
        ctx.beginPath();
        ctx.arc(tx, 192, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = biome.treeLight;
        ctx.beginPath();
        ctx.arc(tx - 4, 184, 19, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.fillStyle = biome.groundTop;
    ctx.fillRect(0, 245, width, 14);
    ctx.fillStyle = biome.groundMain;
    ctx.fillRect(0, 259, width, height - 259);

    const groundOffset = engine.scrollOffset % 70;
    ctx.fillStyle = biome.groundStripe;
    ctx.globalAlpha = 0.25;
    for (let x = -groundOffset; x < width + 70; x += 70) {
      ctx.fillRect(x, 290, 34, 4);
      ctx.fillRect(x + 25, 355, 42, 4);
      ctx.fillRect(x + 10, 415, 28, 4);
    }
    ctx.globalAlpha = 1;
  }

  // 5. Squad aura if Buff or Global Buff active
  if (engine.buffActive || engine.adBuffTimer > 0) {
    ctx.save();
    ctx.globalAlpha = engine.buffActive ? 0.2 : 0.12;
    ctx.fillStyle = engine.adBuffTimer > 0 ? '#ff9f1a' : '#ffce60';
    ctx.beginPath();
    ctx.ellipse(112, 362, 74, 52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 5.5 Running dust particles under hero feet
  if (!engine.reducedEffects) for (const dp of engine.dustParticles) {
    const alpha = Math.max(0, dp.life / dp.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha * 0.65;
    ctx.fillStyle = dp.color;
    ctx.beginPath();
    ctx.arc(dp.x, dp.y, dp.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 6. Draw Squad Heroes (sorted by Y for proper 2.5D depth)
  const sortedHeroes = [...engine.heroes].sort((a, b) => a.y - b.y);
  for (const hero of sortedHeroes) {
    // Soft oval shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(hero.x, hero.y + 18, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Shiny / Evolved under-ring
    if (hero.shiny || hero.evolved) {
      ctx.strokeStyle = hero.evolved ? '#ffce60' : '#7df9ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(hero.x, hero.y + 17, 19, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    const sprite = getCachedSprite(getUnitSpriteUrl(hero.configId, hero.shiny, hero.evolved));
    if (sprite) {
      const targetH = hero.evolved ? 54 : 48;
      const targetW = Math.round((sprite.naturalWidth / sprite.naturalHeight) * targetH);
      ctx.drawImage(sprite, hero.x - targetW / 2, hero.y - targetH / 2 - 4, targetW, targetH);
    } else {
      ctx.fillStyle = '#ffce60';
      ctx.beginPath();
      ctx.arc(hero.x, hero.y, 16, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Squad overall HP Bar above formation
  if (engine.heroes.length > 0) {
    const hpRatio = Math.max(0, engine.squadHp / engine.squadMaxHp);
    const barW = 92;
    const bx = 66;
    const by = 282;
    ctx.fillStyle = '#0a0810';
    ctx.fillRect(bx - 1, by - 1, barW + 2, 9);
    ctx.fillStyle = '#2d2742';
    ctx.fillRect(bx, by, barW, 7);
    ctx.fillStyle = hpRatio > 0.35 ? '#58d68d' : '#e8424e';
    ctx.fillRect(bx, by, Math.round(barW * hpRatio), 7);
  }

  // 7. Draw Enemies (sorted by Y)
  const sortedEnemies = [...engine.enemies].sort((a, b) => a.y - b.y);
  for (const enemy of sortedEnemies) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(enemy.x, enemy.y + (enemy.isBoss ? 26 : 16), enemy.radius * 0.9, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    const img = getCachedSprite(
      enemy.isHeroSprite
        ? getUnitSpriteUrl(enemy.configId, Boolean(enemy.shiny), Boolean(enemy.evolved))
        : getEnemySpriteUrl(enemy.configId)
    );
    if (enemy.isHeroSprite && (enemy.shiny || enemy.evolved)) {
      ctx.strokeStyle = enemy.evolved ? '#ff3b8b' : '#7df9ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(enemy.x, enemy.y + 17, 19, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (img) {
      const targetH = enemy.isHeroSprite ? (enemy.evolved ? 54 : 48) : enemy.isBoss ? 78 : 44;
      const targetW = Math.round((img.naturalWidth / img.naturalHeight) * targetH);
      const lungeOffset = enemy.attackAnimTimer && enemy.attackAnimTimer > 0 ? -10 : 0;
      ctx.save();
      ctx.translate(enemy.x + lungeOffset, enemy.y - 4);
      ctx.scale(-1, 1); // Face left toward player squad
      if (enemy.hitFlashTimer > 0) ctx.globalAlpha = 0.55;
      ctx.drawImage(img, -targetW / 2, -targetH / 2, targetW, targetH);
      ctx.restore();
    } else {
      ctx.fillStyle = enemy.color;
      ctx.beginPath();
      ctx.arc(enemy.x, enemy.y, enemy.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Enemy HP bar
    const bw = enemy.isBoss ? 68 : 34;
    const ratio = Math.max(0, enemy.hp / enemy.maxHp);
    const hy = enemy.y - (enemy.isBoss ? 48 : 28);
    ctx.fillStyle = '#0a0810';
    ctx.fillRect(enemy.x - bw / 2 - 1, hy - 1, bw + 2, 7);
    ctx.fillStyle = '#2d2742';
    ctx.fillRect(enemy.x - bw / 2, hy, bw, 5);
    ctx.fillStyle = enemy.isBoss ? '#ffce60' : ELEMENT_COLORS[enemy.element];
    ctx.fillRect(enemy.x - bw / 2, hy, Math.round(bw * ratio), 5);

    // Active DoT status icons above HP bar
    if (enemy.dots.length > 0) {
      const uniqueDots = Array.from(new Set(enemy.dots.map((d) => d.type)));
      const totalW = uniqueDots.length * 13;
      uniqueDots.forEach((dotType, idx) => {
        const sprite = DOT_SPRITES[dotType];
        if (sprite) {
          drawPixelSprite(ctx, sprite, enemy.x - totalW / 2 + 6 + idx * 13, hy - 8, 1.3);
        }
      });
    }
  }

  // 8. Element Projectiles
  for (const p of engine.projectiles) {
    const elSprite = ELEMENT_SPRITES[p.element];
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    if (elSprite) {
      drawPixelSprite(ctx, elSprite, p.x, p.y, 1.8);
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 9. Visual Effects
  if (!engine.reducedEffects) for (const fx of engine.effects) {
    const alpha = Math.max(0, fx.life / fx.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha * 0.55;
    if (fx.kind === 'line' && fx.x2 !== undefined && fx.y2 !== undefined) {
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(fx.x, fx.y);
      ctx.lineTo(fx.x2, fx.y2);
      ctx.stroke();
    } else {
      ctx.fillStyle = fx.color;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, fx.radius * (1.1 - alpha * 0.3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 10. Floating damage/heal/gold text
  ctx.textAlign = 'center';
  for (const ft of engine.floatingTexts) {
    const isCrit = ft.text.startsWith('💥');
    ctx.font = isCrit ? '900 14px monospace' : 'bold 11px monospace';
    ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
    ctx.fillStyle = '#000';
    ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
  }
  ctx.globalAlpha = 1;

  // 11. Time Stop overlay
  if (engine.timeStopTimer > 0) {
    ctx.fillStyle = 'rgba(125, 249, 255, 0.12)';
    ctx.fillRect(0, 0, width, height);
  }

  // 12. Stage Clear / Defeated banner
  if (engine.stageClearedBannerTimer > 0) {
    ctx.fillStyle = 'rgba(10, 8, 16, 0.65)';
    ctx.fillRect(0, 175, width, 44);
    ctx.font = '900 20px monospace';
    ctx.fillStyle = '#ffce60';
    const bannerText = engine.mode === 'boss_rush' ? 'BOSS DEFEATED! +15 GEMS' : `STAGE ${engine.stage - 1} CLEAR!`;
    ctx.fillText(bannerText, width / 2, 204);
  } else if (engine.squadDefeatedTimer > 0) {
    ctx.fillStyle = 'rgba(232, 66, 78, 0.72)';
    ctx.fillRect(0, 175, width, 44);
    ctx.font = '900 18px monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('RETRYING STAGE...', width / 2, 203);
  }
}
