import { GAME_CONFIG, UpgradeOption } from '../config';
import { Player } from '../entities/Player';
import { TowerSystem } from './TowerSystem';

export class UpgradeManager {
  public getUpgradeChoices(player: Player, tower: TowerSystem): UpgradeOption[] {
    const pool: UpgradeOption[] = [
      {
        id: 'sword_damage',
        title: 'Tempered Blade',
        description: `Increase sword damage by +${GAME_CONFIG.upgrades.damageIncrement}.`,
        category: 'offense',
        iconKey: 'sword',
        badgeText: `${player.swordDamage} -> ${player.swordDamage + GAME_CONFIG.upgrades.damageIncrement}`,
      },
      {
        id: 'attack_speed',
        title: 'Whirlwind Stance',
        description: 'Strike 18% faster between sword swings.',
        category: 'offense',
        iconKey: 'zap',
        badgeText: `${Math.round(player.attackCooldownMs)}ms -> ${Math.max(
          GAME_CONFIG.upgrades.minAttackCooldownMs,
          Math.round(player.attackCooldownMs * GAME_CONFIG.upgrades.attackSpeedFactor)
        )}ms`,
      },
      {
        id: 'sword_range',
        title: 'Longsword Reach',
        description: `Extend sword cleave radius by +${GAME_CONFIG.upgrades.rangeIncrement}px.`,
        category: 'offense',
        iconKey: 'maximize',
        badgeText: `${player.swordRange} -> ${player.swordRange + GAME_CONFIG.upgrades.rangeIncrement}px`,
      },
      {
        id: 'dash_cooldown',
        title: 'Featherstep Greaves',
        description: 'Reduce dash cooldown by 22% for tighter dodges.',
        category: 'mobility',
        iconKey: 'wind',
        badgeText: `${(player.dashCooldownMs / 1000).toFixed(2)}s -> ${(
          Math.max(
            GAME_CONFIG.upgrades.minDashCooldownMs,
            player.dashCooldownMs * GAME_CONFIG.upgrades.dashCooldownFactor
          ) / 1000
        ).toFixed(2)}s`,
      },
      {
        id: 'heal_hearts',
        title: 'Royal Field Ration',
        description:
          player.hp < player.maxHp
            ? `Restore ${GAME_CONFIG.upgrades.healAmount} hearts immediately.`
            : 'Gain +1 maximum heart and restore full health.',
        category: 'defense',
        iconKey: 'heart',
        badgeText:
          player.hp < player.maxHp
            ? `${player.hp}/${player.maxHp} -> ${Math.min(player.maxHp, player.hp + GAME_CONFIG.upgrades.healAmount)}/${player.maxHp}`
            : `${player.maxHp} -> ${player.maxHp + 1} Max HP`,
      },
    ];

    if (!tower.active) {
      pool.push({
        id: 'activate_tower',
        title: 'Garrison Archery Tower',
        description: 'Unlock the island archery tower to automatically snipe nearby goblins.',
        category: 'tower',
        iconKey: 'tower',
        badgeText: 'Unlock Tower',
      });
    } else {
      pool.push({
        id: 'upgrade_tower',
        title: 'Master Bowyers',
        description: 'Archery tower fires 20% faster with +1 arrow damage.',
        category: 'tower',
        iconKey: 'tower',
        badgeText: `Lv.${tower.level} -> Lv.${tower.level + 1}`,
      });
    }

    // Shuffle and pick 3 distinct options
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const chosen = shuffled.slice(0, 3);

    // Ensure tower unlock gets surfaced early if not yet active (helpful on Wave 1-2)
    if (!tower.active && !chosen.some((u) => u.id === 'activate_tower')) {
      const towerOpt = pool.find((u) => u.id === 'activate_tower');
      if (towerOpt && Math.random() < 0.65) {
        chosen[2] = towerOpt;
      }
    }

    return chosen;
  }

  public applyUpgrade(id: string, player: Player, tower: TowerSystem): void {
    switch (id) {
      case 'sword_damage':
        player.swordDamage += GAME_CONFIG.upgrades.damageIncrement;
        break;
      case 'attack_speed':
        player.attackCooldownMs = Math.max(
          GAME_CONFIG.upgrades.minAttackCooldownMs,
          Math.round(player.attackCooldownMs * GAME_CONFIG.upgrades.attackSpeedFactor)
        );
        break;
      case 'sword_range':
        player.swordRange += GAME_CONFIG.upgrades.rangeIncrement;
        break;
      case 'dash_cooldown':
        player.dashCooldownMs = Math.max(
          GAME_CONFIG.upgrades.minDashCooldownMs,
          Math.round(player.dashCooldownMs * GAME_CONFIG.upgrades.dashCooldownFactor)
        );
        break;
      case 'heal_hearts':
        if (player.hp < player.maxHp) {
          player.heal(GAME_CONFIG.upgrades.healAmount);
        } else {
          player.maxHp += 1;
          player.hp = player.maxHp;
        }
        break;
      case 'activate_tower':
        tower.activate();
        break;
      case 'upgrade_tower':
        tower.upgrade();
        break;
    }
  }
}
