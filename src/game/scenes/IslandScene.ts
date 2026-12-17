import Phaser from 'phaser';
import { ResolvedAssetStatus } from '../assets/AssetCatalog';
import {
  GAME_CONFIG,
  GamePhase,
  getActiveRegularEnemyCap,
  HUDState,
  UpgradeOption,
} from '../config';
import { Boss } from '../entities/Boss';
import { Enemy } from '../entities/Enemy';
import { Player } from '../entities/Player';
import { AssetManager } from '../managers/AssetManager';
import { SaveManager } from '../managers/SaveManager';
import { SoundManager } from '../managers/SoundManager';
import { CombatSystem } from '../systems/CombatSystem';
import { EnemyAI } from '../systems/EnemyAI';
import { EnemySpawner } from '../systems/EnemySpawner';
import { TowerSystem } from '../systems/TowerSystem';
import { UpgradeManager } from '../systems/UpgradeManager';
import { WaveManager } from '../systems/WaveManager';
import {
  BoxObstacle,
  CircleObstacle,
  HorizontalCapsuleObstacle,
  IslandPlayBounds,
} from '../world/WorldCollision';

export class IslandScene extends Phaser.Scene {
  public soundManager: SoundManager;
  public assetManager!: AssetManager;
  private onHUDUpdate?: (state: HUDState) => void;
  private onAssetsUpdated?: (statuses: ResolvedAssetStatus[]) => void;

  private worldReady: boolean = false;
  private worldGroup?: Phaser.GameObjects.Group;

  private phase: GamePhase = 'TITLE';
  private player!: Player;
  private tower!: TowerSystem;
  private enemies: Enemy[] = [];
  private boss: Boss | null = null;

  private enemyAI = new EnemyAI();
  private spawner!: EnemySpawner;
  private waveManager = new WaveManager();
  private combat!: CombatSystem;
  private upgradeManager = new UpgradeManager();

  private obstacles: CircleObstacle[] = [];
  private capsules: HorizontalCapsuleObstacle[] = [];
  private boxes: BoxObstacle[] = [];
  private playBounds!: IslandPlayBounds;
  private islandCenterX: number = 0;
  private islandCenterY: number = 0;
  private heroSpawnX: number = 0;
  private heroSpawnY: number = 0;

  private kills: number = 0;
  private survivalTime: number = 0;
  private hitstopMs: number = 0;
  private waveBanner: string | null = null;
  private waveBannerTimerMs: number = 0;
  private currentUpgrades: UpgradeOption[] = [];
  private isNewRecord = { wave: false, time: false, kills: false };

  private keys!: {
    w: Phaser.Input.Keyboard.Key;
    a: Phaser.Input.Keyboard.Key;
    s: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key;
    shift: Phaser.Input.Keyboard.Key;
    esc: Phaser.Input.Keyboard.Key;
  };
  private mobileMoveX: number = 0;
  private mobileMoveY: number = 0;
  private bufferedAttack: boolean = false;
  private bufferedAttackAngle: number | undefined = undefined;
  private bufferedDash: boolean = false;

  private hudEmitAccumMs: number = 0;
  private titlePanAngle: number = 0;

  constructor(
    soundManager: SoundManager,
    onHUDUpdate?: (state: HUDState) => void,
    onAssetsUpdated?: (statuses: ResolvedAssetStatus[]) => void
  ) {
    super({ key: 'IslandScene' });
    this.soundManager = soundManager;
    this.onHUDUpdate = onHUDUpdate;
    this.onAssetsUpdated = onAssetsUpdated;
  }

  public async create(): Promise<void> {
    this.assetManager = new AssetManager(this);
    const statuses = await this.assetManager.loadAllAssets();
    this.onAssetsUpdated?.(statuses);

    this.spawner = new EnemySpawner(this);
    this.combat = new CombatSystem(this, this.soundManager);

    this.buildIslandWorld();

    this.islandCenterX = (this.playBounds.minX + this.playBounds.maxX) / 2;
    this.islandCenterY = (this.playBounds.minY + this.playBounds.maxY) / 2;

    this.heroSpawnX = this.islandCenterX;
    this.heroSpawnY = this.islandCenterY + GAME_CONFIG.castle.heroSouthOffset;

    const towerX = this.islandCenterX;
    const towerY = this.islandCenterY - GAME_CONFIG.castle.towerNorthOffset;

    this.placeCastleAtCenter();

    this.tower = new TowerSystem(this, towerX, towerY);
    this.addTowerCollider();

    this.player = new Player(this, this.heroSpawnX, this.heroSpawnY);

    this.setupCamera();
    this.setupInput();

    this.worldReady = true;
    this.phase = 'TITLE';
    this.emitHUD();
  }

  private addTowerCollider(): void {
    this.boxes.push({
      x: this.tower.x - 2,
      y: this.tower.y + 24,
      halfWidth: 84,
      halfHeight: 62,
      kind: 'archery',
    });
  }

  private placeCastleAtCenter(): void {
    if (!this.textures.exists('black_castle')) {
      // Do not draw a synthetic gate box or place an invisible collider when Black Castle.png is absent
      return;
    }

    const cx = this.islandCenterX;
    const cy = this.islandCenterY;
    const w = GAME_CONFIG.castle.displayWidth;
    const h = GAME_CONFIG.castle.displayHeight;

    if (this.textures.exists('shadow')) {
      const sh = this.add.image(cx, cy + 40, 'shadow');
      sh.setScale(1.4, 0.85).setAlpha(0.75).setDepth(cy - 2);
      this.worldGroup?.add(sh);
    }

    const castle = this.add.image(cx, cy, 'black_castle');
    castle.setDisplaySize(w, h);
    castle.setDepth(cy + 36);
    this.worldGroup?.add(castle);

    this.capsules.push({
      x: cx,
      y: cy,
      radius: GAME_CONFIG.castle.capsuleRadius,
      halfLength: GAME_CONFIG.castle.capsuleHalfLength,
      kind: 'castle',
    });
  }

  public async reloadOriginalAssets(): Promise<ResolvedAssetStatus[]> {
    if (!this.assetManager) return [];
    const statuses = await this.assetManager.loadAllAssets();
    this.onAssetsUpdated?.(statuses);

    if (this.worldReady) {
      this.worldGroup?.clear(true, true);
      this.obstacles = [];
      this.capsules = [];
      this.boxes = [];
      this.buildIslandWorld();
      this.placeCastleAtCenter();
      this.addTowerCollider();
      this.tower.refreshTextures();
      this.player.refreshTextures();
    }
    return statuses;
  }

  private buildIslandWorld(): void {
    this.worldGroup = this.add.group();

    const { tileSize, mapCols, mapRows, islandMarginCols, islandMarginRows } =
      GAME_CONFIG.world;

    const minCol = islandMarginCols;
    const maxCol = mapCols - islandMarginCols - 1;
    const minRow = islandMarginRows;
    const maxRow = mapRows - islandMarginRows - 2;

    this.playBounds = {
      minX: minCol * tileSize + 24,
      maxX: (maxCol + 1) * tileSize - 24,
      minY: minRow * tileSize + 24,
      maxY: (maxRow + 1) * tileSize - 20,
    };

    const addWorld = <T extends Phaser.GameObjects.GameObject>(obj: T): T => {
      this.worldGroup?.add(obj);
      return obj;
    };

    for (let r = 0; r < mapRows; r++) {
      for (let c = 0; c < mapCols; c++) {
        const x = c * tileSize + tileSize / 2;
        const y = r * tileSize + tileSize / 2;
        const water = addWorld(this.add.image(x, y, 'water_bg'));
        water.setDepth(-120);
      }
    }

    const seaRocks: Array<[number, number]> = [
      [1, 2],
      [2, 9],
      [1, 16],
      [8, 1],
      [15, 1],
      [22, 1],
      [28, 4],
      [27, 12],
      [28, 18],
      [6, 20],
      [14, 21],
      [23, 20],
    ];
    seaRocks.forEach(([sc, sr], idx) => {
      const sx = sc * tileSize + 32;
      const sy = sr * tileSize + 32;
      const srSprite = addWorld(this.add.sprite(sx, sy, 'water_rocks', idx % 16));
      srSprite.setDepth(-110);
      if (this.anims.exists('water_rocks_loop')) {
        srSprite.play({ key: 'water_rocks_loop', startFrame: idx % 16 });
      }
    });

    for (let c = minCol; c <= maxCol; c++) {
      for (const r of [minRow, maxRow + 2]) {
        const fx = c * tileSize + 32;
        const fy = r * tileSize + (r === minRow ? 8 : 54);
        const foam = addWorld(this.add.sprite(fx, fy, 'water_foam', c % 16));
        foam.setDepth(-105);
        if (this.anims.exists('water_foam_loop')) {
          foam.play({ key: 'water_foam_loop', startFrame: (c + r) % 16 });
        }
      }
    }
    for (let r = minRow; r <= maxRow + 2; r++) {
      for (const c of [minCol, maxCol]) {
        const fx = c * tileSize + (c === minCol ? 8 : 56);
        const fy = r * tileSize + 32;
        const foam = addWorld(this.add.sprite(fx, fy, 'water_foam', r % 16));
        foam.setDepth(-105);
        if (this.anims.exists('water_foam_loop')) {
          foam.play({ key: 'water_foam_loop', startFrame: (c + r) % 16 });
        }
      }
    }

    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        const x = c * tileSize + tileSize / 2;
        const y = r * tileSize + tileSize / 2;
        let frame = 15;

        if (r === minRow) {
          frame = c === minCol ? 5 : c === maxCol ? 7 : 6;
        } else if (r === maxRow) {
          frame = c === minCol ? 23 : c === maxCol ? 25 : 24;
        } else if (c === minCol) {
          frame = 14;
        } else if (c === maxCol) {
          frame = 16;
        } else {
          frame = (c + r) % 3 === 0 ? 10 : 15;
        }

        const tile = addWorld(this.add.image(x, y, 'tilemap_color1', frame));
        tile.setDepth(-90);
      }
    }

    for (let c = minCol; c <= maxCol; c++) {
      const x = c * tileSize + tileSize / 2;
      const upperFrame = c === minCol ? 32 : c === maxCol ? 34 : 33;
      const lowerFrame = c === minCol ? 50 : c === maxCol ? 52 : 51;

      const upperCliff = addWorld(
        this.add.image(x, (maxRow + 1) * tileSize + 32, 'tilemap_color1', upperFrame)
      );
      upperCliff.setDepth(-88);

      const lowerCliff = addWorld(
        this.add.image(x, (maxRow + 2) * tileSize + 32, 'tilemap_color1', lowerFrame)
      );
      lowerCliff.setDepth(-87);
    }

    // Perimeter trees keeping wide paths around both left and right sides of the Black Castle
    const treeGridPositions: Array<[number, number]> = [
      [6, 5],
      [10, 4],
      [20, 4],
      [23, 6],
      [6, 11],
      [23, 12],
      [7, 16],
      [12, 16],
      [19, 16],
      [23, 16],
    ];
    treeGridPositions.forEach(([tc, tr], idx) => {
      const tx = tc * tileSize + 32;
      const ty = tr * tileSize + 10;
      const sh = addWorld(this.add.image(tx, ty + 78, 'shadow'));
      sh.setScale(0.75, 0.55).setAlpha(0.72).setDepth(ty + 40);

      const tree = addWorld(this.add.sprite(tx, ty, 'tree1', idx % 8));
      tree.setDepth(ty + 72);
      if (this.anims.exists('tree_sway')) {
        tree.play({ key: 'tree_sway', startFrame: idx % 8 });
      }
      this.obstacles.push({ x: tx, y: ty + 68, radius: 22, kind: 'tree' });
    });

    // Rocks placed clear of central castle side lanes
    const rockPositions: Array<[number, number]> = [
      [9, 7],
      [20, 7],
      [9, 14],
      [20, 14],
    ];
    for (const [rc, rr] of rockPositions) {
      const rx = rc * tileSize + 32;
      const ry = rr * tileSize + 32;
      const sh = addWorld(this.add.image(rx, ry + 14, 'shadow'));
      sh.setScale(0.4, 0.3).setAlpha(0.65).setDepth(ry - 2);
      const rock = addWorld(this.add.image(rx, ry, 'rock1'));
      rock.setDepth(ry + 8);
      this.obstacles.push({ x: rx, y: ry + 4, radius: 20, kind: 'rock' });
    }

    const bushPositions: Array<[number, number]> = [
      [8, 6],
      [13, 5],
      [17, 5],
      [21, 9],
      [8, 15],
      [21, 15],
      [14, 16],
      [16, 15],
    ];
    bushPositions.forEach(([bc, br], idx) => {
      const bx = bc * tileSize + 32;
      const by = br * tileSize + 32;
      const bush = addWorld(this.add.sprite(bx, by, 'bush1', idx % 8));
      bush.setDepth(by + 16);
      if (this.anims.exists('bush_sway')) {
        bush.play({ key: 'bush_sway', startFrame: idx % 8 });
      }
    });

    this.cameras.main.setBounds(0, 0, mapCols * tileSize, mapRows * tileSize);
  }

  private setupCamera(): void {
    const cam = this.cameras.main;
    const updateZoom = () => {
      const w = this.scale.width;
      const h = this.scale.height;
      const z = Math.max(0.75, Math.min(1.45, Math.min(w / 1020, h / 620)));
      cam.setZoom(Number(z.toFixed(2)));
    };
    updateZoom();
    this.scale.on('resize', updateZoom);
  }

  private setupInput(): void {
    const kb = this.input.keyboard;
    if (kb) {
      this.keys = {
        w: kb.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        a: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        s: kb.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        d: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D),
        up: kb.addKey(Phaser.Input.Keyboard.KeyCodes.UP),
        down: kb.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN),
        left: kb.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT),
        right: kb.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT),
        space: kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
        shift: kb.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT),
        esc: kb.addKey(Phaser.Input.Keyboard.KeyCodes.ESC),
      };

      kb.on('keydown-SPACE', () => {
        if (this.phase === 'PLAYING') {
          this.bufferedAttack = true;
          this.bufferedAttackAngle = undefined;
        }
      });
      kb.on('keydown-SHIFT', () => {
        if (this.phase === 'PLAYING') {
          this.bufferedDash = true;
        }
      });
      kb.on('keydown-ESC', () => {
        if (this.phase === 'PLAYING') {
          this.pauseGame();
        } else if (this.phase === 'PAUSED') {
          this.resumeGame();
        }
      });
    }

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.phase !== 'PLAYING') return;
      if (pointer.wasTouch) return;
      const worldPt = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      const angle = Math.atan2(worldPt.y - this.player.y, worldPt.x - this.player.x);
      this.bufferedAttack = true;
      this.bufferedAttackAngle = angle;
    });

    window.addEventListener('blur', this.handleWindowBlur);
  }

  private handleWindowBlur = (): void => {
    this.mobileMoveX = 0;
    this.mobileMoveY = 0;
    if (this.input?.keyboard) {
      this.input.keyboard.resetKeys();
    }
  };

  public startNewGame(endless = false): void {
    if (!this.worldReady) return;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.clearEntities();

    this.player.reset(this.heroSpawnX, this.heroSpawnY);
    this.tower.reset();
    this.spawner.reset();
    this.waveManager.reset(endless);
    this.enemyAI.reset();

    this.kills = 0;
    this.survivalTime = 0;
    this.hitstopMs = 0;
    this.isNewRecord = { wave: false, time: false, kills: false };
    this.currentUpgrades = [];
    this.bufferedAttack = false;
    this.bufferedDash = false;

    this.cameras.main.startFollow(this.player.sprite, true, 0.14, 0.14);
    this.phase = 'PLAYING';
    this.startWave(1);
    this.emitHUD();
  }

  public continueEndlessMode(): void {
    if (this.phase !== 'VICTORY') return;
    this.waveManager.endlessMode = true;
    this.phase = 'UPGRADE';
    this.currentUpgrades = this.upgradeManager.getUpgradeChoices(this.player, this.tower);
    this.emitHUD();
  }

  public selectUpgrade(upgradeId: string): void {
    if (this.phase !== 'UPGRADE') return;
    this.upgradeManager.applyUpgrade(upgradeId, this.player, this.tower);
    this.soundManager.playUpgradePick();
    this.currentUpgrades = [];
    this.phase = 'PLAYING';
    this.startWave(this.waveManager.currentWave + 1);
    this.emitHUD();
  }

  public pauseGame(): void {
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      this.emitHUD();
    }
  }

  public resumeGame(): void {
    if (this.phase === 'PAUSED') {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      this.phase = 'PLAYING';
      this.emitHUD();
    }
  }

  public returnToTitle(): void {
    if (!this.worldReady) return;
    this.clearEntities();
    this.player.reset(this.heroSpawnX, this.heroSpawnY);
    this.tower.reset();
    this.enemyAI.reset();
    this.cameras.main.stopFollow();
    this.waveBanner = null;
    this.phase = 'TITLE';
    this.emitHUD();
  }

  public setMobileMove(x: number, y: number): void {
    this.mobileMoveX = x;
    this.mobileMoveY = y;
  }

  public triggerMobileAttack(): void {
    if (this.phase === 'PLAYING') {
      this.bufferedAttack = true;
      this.bufferedAttackAngle = undefined;
    }
  }

  public triggerMobileDash(): void {
    if (this.phase === 'PLAYING') {
      this.bufferedDash = true;
    }
  }

  public toggleMute(): boolean {
    const next = !this.soundManager.isMuted();
    this.soundManager.setMuted(next);
    SaveManager.setMuted(next);
    return next;
  }

  private startWave(waveNum: number): void {
    const plan = this.waveManager.buildWave(waveNum);
    this.waveBanner = plan.label;
    this.waveBannerTimerMs = 2400;
    this.soundManager.playWaveStart();

    const initialSpawn = Math.min(
      GAME_CONFIG.waves.initialCount,
      this.waveManager.spawnQueue.length,
      getActiveRegularEnemyCap(waveNum)
    );
    for (let i = 0; i < initialSpawn; i++) {
      const type = this.waveManager.spawnQueue.shift()!;
      this.enemies.push(
        this.spawner.spawnEnemy(
          type,
          this.player.x,
          this.player.y,
          this.obstacles,
          this.playBounds,
          this.waveManager.hpMultiplier,
          this.capsules,
          this.boxes
        )
      );
    }

    if (this.waveManager.pendingBossSpawn) {
      this.spawnBoss();
    }
  }

  private spawnBoss(): void {
    this.waveManager.pendingBossSpawn = false;
    const pos = this.spawner.findSafeSpawnPoint(
      this.player.x,
      this.player.y,
      this.obstacles,
      this.playBounds,
      this.capsules,
      this.boxes
    );
    this.boss = new Boss(this, pos.x, pos.y, this.waveManager.hpMultiplier, {
      onSlamImpact: (bx, by, radius) => {
        this.soundManager.playBossSlam();
        this.cameras.main.shake(180, 0.009);
        this.combat.spawnSlamShockwave(bx, by, radius);
        if (Math.hypot(this.player.x - bx, this.player.y - by) <= radius + this.player.radius) {
          this.damagePlayer(bx, by, GAME_CONFIG.boss.damage);
        }
      },
      onPhaseTwo: () => {
        this.waveBanner = 'Black Warrior Enraged!';
        this.waveBannerTimerMs = 2000;
        this.cameras.main.shake(200, 0.008);
        this.combat.spawnHitParticles(this.boss!.x, this.boss!.y, 0xff4545, 16);
      },
      onVictoryComplete: () => {
        this.handleWaveCleared();
      },
    });
  }

  private clearEntities(): void {
    for (const e of this.enemies) {
      e.destroy();
    }
    this.enemies = [];
    if (this.boss) {
      this.boss.destroy();
      this.boss = null;
    }
    this.combat.clearProjectiles();
  }

  public update(_time: number, rawDeltaMs: number): void {
    if (!this.worldReady) return;
    const dtSec = Math.min(rawDeltaMs / 1000, 0.05);
    const dtMs = dtSec * 1000;

    if (this.phase === 'TITLE') {
      this.titlePanAngle += dtSec * 0.25;
      this.cameras.main.centerOn(
        this.islandCenterX + Math.cos(this.titlePanAngle) * 110,
        this.islandCenterY + Math.sin(this.titlePanAngle * 0.8) * 65
      );
      return;
    }

    if (this.phase !== 'PLAYING') {
      return;
    }

    if (this.hitstopMs > 0) {
      this.hitstopMs = Math.max(0, this.hitstopMs - dtMs);
      return;
    }

    this.survivalTime += dtSec;

    if (this.waveBannerTimerMs > 0) {
      this.waveBannerTimerMs = Math.max(0, this.waveBannerTimerMs - dtMs);
      if (this.waveBannerTimerMs <= 0) {
        this.waveBanner = null;
      }
    }

    let moveX = this.mobileMoveX;
    let moveY = this.mobileMoveY;
    if (this.keys) {
      if (this.keys.a.isDown || this.keys.left.isDown) moveX -= 1;
      if (this.keys.d.isDown || this.keys.right.isDown) moveX += 1;
      if (this.keys.w.isDown || this.keys.up.isDown) moveY -= 1;
      if (this.keys.s.isDown || this.keys.down.isDown) moveY += 1;
    }

    if (this.bufferedDash) {
      this.bufferedDash = false;
      if (this.player.startDash(moveX, moveY)) {
        this.soundManager.playDash();
        this.combat.spawnHitParticles(this.player.x, this.player.y + 12, 0xd8f0ff, 5);
      }
    }

    if (this.bufferedAttack) {
      this.bufferedAttack = false;
      if (this.player.canAttack()) {
        const aimAngle = this.player.startAttack(this.bufferedAttackAngle);
        this.combat.performPlayerSlash(
          this.player,
          aimAngle,
          this.enemies,
          this.boss,
          (killedEnemy) => this.handleEnemyKilled(killedEnemy),
          () => this.cameras.main.shake(70, 0.004),
          () => {
            this.hitstopMs = 38;
            this.cameras.main.shake(80, 0.004);
          }
        );
      }
    }

    this.player.update(
      dtSec,
      moveX,
      moveY,
      this.obstacles,
      this.playBounds,
      this.capsules,
      this.boxes
    );
    this.updateWaveSpawning(dtMs);

    this.enemyAI.updateAll(
      this.enemies,
      dtSec,
      this.player.x,
      this.player.y,
      this.player.radius,
      this.obstacles,
      this.playBounds,
      {
        onGoblinMeleeHit: (enemy) => {
          this.damagePlayer(enemy.x, enemy.y, enemy.damage);
        },
        onArcherShoot: (x, y, angle, damage, speed) => {
          this.combat.spawnArrow(x, y, angle, speed, damage, false);
        },
        onLancerChargeHit: (enemy) => {
          this.damagePlayer(enemy.x, enemy.y, enemy.damage);
        },
      },
      this.capsules,
      this.boxes
    );

    if (this.boss && !this.boss.dead) {
      const res = this.boss.update(
        dtSec,
        this.player.x,
        this.player.y,
        this.obstacles,
        this.playBounds,
        this.capsules,
        this.boxes
      );
      if (
        res.contactAttackActive &&
        Math.hypot(this.player.x - this.boss.x, this.player.y - this.boss.y) <=
          this.boss.radius + this.player.radius + 10
      ) {
        this.boss.markAttackHit();
        this.damagePlayer(this.boss.x, this.boss.y, GAME_CONFIG.boss.damage);
      }
    }

    this.tower.update(dtSec, this.enemies, this.boss, this.combat);

    this.combat.updateProjectiles(
      dtSec,
      this.player,
      this.enemies,
      this.boss,
      this.obstacles,
      this.playBounds,
      (fx, fy, dmg) => this.damagePlayer(fx, fy, dmg),
      (killed) => this.handleEnemyKilled(killed),
      this.capsules,
      this.boxes
    );

    this.pruneDeadEnemies();
    this.checkWaveCompletion();

    this.hudEmitAccumMs += dtMs;
    if (this.hudEmitAccumMs >= 50) {
      this.hudEmitAccumMs = 0;
      this.emitHUD();
    }
  }

  private updateWaveSpawning(dtMs: number): void {
    if (this.waveManager.spawnQueue.length === 0) return;
    const aliveCount = this.enemies.filter((e) => !e.dead).length;
    const activeCap = getActiveRegularEnemyCap(this.waveManager.currentWave);
    if (aliveCount >= activeCap) return;

    this.waveManager.spawnTimerMs -= dtMs;
    if (this.waveManager.spawnTimerMs <= 0) {
      const nextType = this.waveManager.spawnQueue.shift()!;
      this.enemies.push(
        this.spawner.spawnEnemy(
          nextType,
          this.player.x,
          this.player.y,
          this.obstacles,
          this.playBounds,
          this.waveManager.hpMultiplier,
          this.capsules,
          this.boxes
        )
      );
      this.waveManager.spawnTimerMs = GAME_CONFIG.waves.spawnIntervalMs;
    }
  }

  private handleEnemyKilled(enemy: Enemy): void {
    this.kills += 1;
    this.tweens.add({
      targets: enemy.sprite,
      alpha: 0,
      scaleX: enemy.baseScale * 0.75,
      scaleY: enemy.baseScale * 1.15,
      duration: 280,
      onComplete: () => enemy.destroy(),
    });
    enemy.shadow.setVisible(false);
  }

  private pruneDeadEnemies(): void {
    this.enemies = this.enemies.filter((e) => !e.dead);
  }

  private checkWaveCompletion(): void {
    if (this.phase !== 'PLAYING') return;
    const enemiesLeft = this.enemies.length + this.waveManager.spawnQueue.length;
    const bossAlive = this.boss !== null && !this.boss.dead;
    const bossDying = this.boss !== null && this.boss.dead;

    if (enemiesLeft === 0 && !bossAlive && !bossDying) {
      this.handleWaveCleared();
    }
  }

  private handleWaveCleared(): void {
    if (this.phase !== 'PLAYING') return;

    if (this.boss) {
      this.boss.destroy();
      this.boss = null;
    }
    this.combat.clearProjectiles();
    this.enemyAI.reset();

    if (
      this.waveManager.currentWave === GAME_CONFIG.waves.storyTotal &&
      !this.waveManager.endlessMode
    ) {
      this.soundManager.playVictory();
      const saved = SaveManager.saveRecords(
        this.waveManager.currentWave,
        this.survivalTime,
        this.kills
      );
      this.isNewRecord = saved.isNewRecord;
      this.phase = 'VICTORY';
      this.emitHUD();
      return;
    }

    this.currentUpgrades = this.upgradeManager.getUpgradeChoices(this.player, this.tower);
    this.phase = 'UPGRADE';
    this.emitHUD();
  }

  private damagePlayer(fromX: number, fromY: number, damage: number): void {
    const tookHit = this.player.takeDamage(damage, fromX, fromY);
    if (!tookHit) return;

    this.soundManager.playPlayerHurt();
    this.cameras.main.shake(150, 0.008);
    this.combat.spawnHitParticles(this.player.x, this.player.y, 0xff5252, 8);

    if (this.player.hp <= 0) {
      if (this.waveManager.endlessMode) {
        // Endless mode: Revive at castle spawn with full upgraded HP and 3s immunity
        this.player.reviveAt(
          this.heroSpawnX,
          this.heroSpawnY,
          GAME_CONFIG.player.reviveInvulnMs
        );
        this.soundManager.playUpgradePick();
        this.combat.spawnHitParticles(this.heroSpawnX, this.heroSpawnY, 0xffe278, 16);
        this.waveBanner = 'Revived at Castle! · 3s Immunity';
        this.waveBannerTimerMs = 2600;
        SaveManager.saveRecords(
          this.waveManager.currentWave,
          this.survivalTime,
          this.kills
        );
      } else {
        const saved = SaveManager.saveRecords(
          this.waveManager.currentWave,
          this.survivalTime,
          this.kills
        );
        this.isNewRecord = saved.isNewRecord;
        this.phase = 'GAME_OVER';
      }
    }
    this.emitHUD();
  }

  private emitHUD(): void {
    if (!this.onHUDUpdate || !this.player || !this.tower) return;
    const enemiesRemaining =
      this.enemies.length +
      this.waveManager.getRemainingToSpawn() +
      (this.boss && !this.boss.dead ? 1 : 0);

    this.onHUDUpdate({
      phase: this.phase,
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      wave: this.waveManager.currentWave,
      totalStoryWaves: GAME_CONFIG.waves.storyTotal,
      endlessMode: this.waveManager.endlessMode,
      kills: this.kills,
      survivalTime: this.survivalTime,
      enemiesRemaining,
      dashCooldownRatio: this.player.getDashCooldownRatio(),
      attackCooldownRatio: this.player.getAttackCooldownRatio(),
      towerActive: this.tower.active,
      towerLevel: this.tower.level,
      swordDamage: this.player.swordDamage,
      swordRange: this.player.swordRange,
      attackCooldownMs: this.player.attackCooldownMs,
      dashCooldownMs: this.player.dashCooldownMs,
      boss: {
        active: Boolean(this.boss && !this.boss.dead),
        name: this.boss?.name ?? GAME_CONFIG.boss.name,
        hp: this.boss?.hp ?? 0,
        maxHp: this.boss?.maxHp ?? GAME_CONFIG.boss.maxHp,
        phase: this.boss?.phase ?? 1,
      },
      waveBanner: this.waveBanner,
      upgradeChoices: this.currentUpgrades,
      isNewRecord: this.isNewRecord,
    });
  }

  public shutdown(): void {
    window.removeEventListener('blur', this.handleWindowBlur);
  }
}
