export type AssetSourceKind = 'public_art' | 'indexeddb' | 'missing';

export interface AssetSpec {
  key: string;
  label: string;
  category: 'Player' | 'Enemies' | 'Boss' | 'World' | 'UI';
  canonicalFilename: string;
  type: 'spritesheet' | 'image';
  frameWidth?: number;
  frameHeight?: number;
  aliases: string[];
}

export interface ResolvedAssetStatus {
  spec: AssetSpec;
  source: AssetSourceKind;
  url: string | null;
  importedFilename?: string;
}

export const ASSET_CATALOG: AssetSpec[] = [
  // Player (Red Warrior)
  {
    key: 'warrior_idle',
    label: 'Red Warrior Idle',
    category: 'Player',
    canonicalFilename: 'Warrior_Idle.png',
    type: 'spritesheet',
    frameWidth: 192,
    frameHeight: 192,
    aliases: ['warrioridle', 'redwarrioridle'],
  },
  {
    key: 'warrior_run',
    label: 'Red Warrior Run',
    category: 'Player',
    canonicalFilename: 'Warrior_Run.png',
    type: 'spritesheet',
    frameWidth: 192,
    frameHeight: 192,
    aliases: ['warriorrun', 'redwarriorrun'],
  },
  {
    key: 'warrior_attack1',
    label: 'Red Warrior Attack',
    category: 'Player',
    canonicalFilename: 'Warrior_Attack1.png',
    type: 'spritesheet',
    frameWidth: 192,
    frameHeight: 192,
    aliases: ['warriorattack1', 'warriorattack', 'redwarriorattack'],
  },

  // Enemies
  {
    key: 'goblin',
    label: 'Goblin Melee Sheet',
    category: 'Enemies',
    canonicalFilename: 'goblline.png',
    type: 'spritesheet',
    frameWidth: 256,
    frameHeight: 256,
    aliases: ['goblline', 'goblin', 'torchgoblin'],
  },
  {
    key: 'blue_archer_idle',
    label: 'Blue Archer Idle',
    category: 'Enemies',
    canonicalFilename: 'Blue_Archer_Idle.png',
    type: 'spritesheet',
    frameWidth: 192,
    frameHeight: 192,
    aliases: ['bluearcheridle', 'archeridle'],
  },
  {
    key: 'blue_archer_run',
    label: 'Blue Archer Run',
    category: 'Enemies',
    canonicalFilename: 'Blue_Archer_Run.png',
    type: 'spritesheet',
    frameWidth: 192,
    frameHeight: 192,
    aliases: ['bluearcherrun', 'archerrun'],
  },
  {
    key: 'blue_archer_shoot',
    label: 'Blue Archer Shoot',
    category: 'Enemies',
    canonicalFilename: 'Blue_Archer_Shoot.png',
    type: 'spritesheet',
    frameWidth: 192,
    frameHeight: 192,
    aliases: ['bluearchershoot', 'archershoot', 'bluearcherattack'],
  },
  {
    key: 'blue_arrow',
    label: 'Blue Arrow Projectile',
    category: 'Enemies',
    canonicalFilename: 'Blue_Arrow.png',
    type: 'image',
    aliases: ['bluearrow', 'arrow'],
  },
  {
    key: 'blue_lancer_idle',
    label: 'Blue Lancer Idle',
    category: 'Enemies',
    canonicalFilename: 'Blue_Lancer_Idle.png',
    type: 'spritesheet',
    frameWidth: 320,
    frameHeight: 320,
    aliases: ['bluelanceridle', 'lanceridle'],
  },
  {
    key: 'blue_lancer_run',
    label: 'Blue Lancer Run',
    category: 'Enemies',
    canonicalFilename: 'Blue_Lancer_Run.png',
    type: 'spritesheet',
    frameWidth: 320,
    frameHeight: 320,
    aliases: ['bluelancerrun', 'lancerrun'],
  },
  {
    key: 'blue_lancer_right_attack',
    label: 'Lancer Attack Right',
    category: 'Enemies',
    canonicalFilename: 'Blue_Lancer_Right_Attack.png',
    type: 'spritesheet',
    frameWidth: 320,
    frameHeight: 320,
    aliases: ['bluelancerrightattack', 'lancerrightattack'],
  },
  {
    key: 'blue_lancer_up_attack',
    label: 'Lancer Attack Up',
    category: 'Enemies',
    canonicalFilename: 'Blue_Lancer_Up_Attack.png',
    type: 'spritesheet',
    frameWidth: 320,
    frameHeight: 320,
    aliases: ['bluelancerupattack', 'lancerupattack'],
  },
  {
    key: 'blue_lancer_down_attack',
    label: 'Lancer Attack Down',
    category: 'Enemies',
    canonicalFilename: 'Blue_Lancer_Down_Attack.png',
    type: 'spritesheet',
    frameWidth: 320,
    frameHeight: 320,
    aliases: ['bluelancerdownattack', 'lancerdownattack'],
  },
  {
    key: 'blue_lancer_upright_attack',
    label: 'Lancer Attack Up-Right',
    category: 'Enemies',
    canonicalFilename: 'Blue_Lancer_UpRight_Attack.png',
    type: 'spritesheet',
    frameWidth: 320,
    frameHeight: 320,
    aliases: ['bluelanceruprightattack', 'lanceruprightattack'],
  },
  {
    key: 'blue_lancer_downright_attack',
    label: 'Lancer Attack Down-Right',
    category: 'Enemies',
    canonicalFilename: 'Blue_Lancer_DownRight_Attack.png',
    type: 'spritesheet',
    frameWidth: 320,
    frameHeight: 320,
    aliases: ['bluelancerdownrightattack', 'lancerdownrightattack'],
  },

  // Boss (Black Warrior)
  {
    key: 'black_warrior_idle',
    label: 'Black Warrior Boss Idle',
    category: 'Boss',
    canonicalFilename: 'Black_Warrior_Idle.png',
    type: 'spritesheet',
    frameWidth: 192,
    frameHeight: 192,
    aliases: ['blackwarrioridle', 'bosswarrioridle'],
  },
  {
    key: 'black_warrior_run',
    label: 'Black Warrior Boss Run',
    category: 'Boss',
    canonicalFilename: 'Black_Warrior_Run.png',
    type: 'spritesheet',
    frameWidth: 192,
    frameHeight: 192,
    aliases: ['blackwarriorrun', 'bosswarriorrun'],
  },
  {
    key: 'black_warrior_attack1',
    label: 'Black Warrior Boss Slash',
    category: 'Boss',
    canonicalFilename: 'Black_Warrior_Attack1.png',
    type: 'spritesheet',
    frameWidth: 192,
    frameHeight: 192,
    aliases: ['blackwarriorattack1', 'blackwarriorattack'],
  },
  {
    key: 'black_warrior_attack2',
    label: 'Black Warrior Boss Slam',
    category: 'Boss',
    canonicalFilename: 'Black_Warrior_Attack2.png',
    type: 'spritesheet',
    frameWidth: 192,
    frameHeight: 192,
    aliases: ['blackwarriorattack2'],
  },
  {
    key: 'black_warrior_guard',
    label: 'Black Warrior Boss Guard',
    category: 'Boss',
    canonicalFilename: 'Black_Warrior_Guard.png',
    type: 'spritesheet',
    frameWidth: 192,
    frameHeight: 192,
    aliases: ['blackwarriorguard'],
  },

  // World & Buildings
  {
    key: 'black_castle',
    label: 'Black Castle Keep',
    category: 'World',
    canonicalFilename: 'Black Castle.png',
    type: 'image',
    aliases: ['blackcastle', 'castle'],
  },
  {
    key: 'black_archery',
    label: 'Archery Building',
    category: 'World',
    canonicalFilename: 'Black_Archery.png',
    type: 'image',
    aliases: ['blackarchery', 'archery', 'archerytower'],
  },
  {
    key: 'tilemap_color1',
    label: 'Island Terrain Tilemap',
    category: 'World',
    canonicalFilename: 'Tilemap_color1.png',
    type: 'spritesheet',
    frameWidth: 64,
    frameHeight: 64,
    aliases: ['tilemapcolor1', 'tilemap'],
  },
  {
    key: 'water_bg',
    label: 'Water Background Color',
    category: 'World',
    canonicalFilename: 'Water_Background_color.png',
    type: 'image',
    aliases: ['waterbackgroundcolor', 'waterbackground'],
  },
  {
    key: 'water_foam',
    label: 'Water Foam',
    category: 'World',
    canonicalFilename: 'Water_Foam.png',
    type: 'spritesheet',
    frameWidth: 192,
    frameHeight: 192,
    aliases: ['waterfoam', 'foam'],
  },
  {
    key: 'water_rocks',
    label: 'Water Rocks',
    category: 'World',
    canonicalFilename: 'Water_Rocks_01.png',
    type: 'spritesheet',
    frameWidth: 64,
    frameHeight: 64,
    aliases: ['waterrocks01', 'waterrocks'],
  },
  {
    key: 'tree1',
    label: 'Animated Tree',
    category: 'World',
    canonicalFilename: 'Tree1.png',
    type: 'spritesheet',
    frameWidth: 192,
    frameHeight: 256,
    aliases: ['tree1', 'tree'],
  },
  {
    key: 'bush1',
    label: 'Animated Bush',
    category: 'World',
    canonicalFilename: 'Bushe1.png',
    type: 'spritesheet',
    frameWidth: 128,
    frameHeight: 128,
    aliases: ['bushe1', 'bush1', 'bush'],
  },
  {
    key: 'rock1',
    label: 'Island Rock',
    category: 'World',
    canonicalFilename: 'Rock1.png',
    type: 'image',
    aliases: ['rock1', 'rock'],
  },
  {
    key: 'shadow',
    label: 'Entity Shadow',
    category: 'World',
    canonicalFilename: 'Shadow.png',
    type: 'image',
    aliases: ['shadow'],
  },

  // UI Icons
  {
    key: 'sword_btn',
    label: 'Sword Button Icon',
    category: 'UI',
    canonicalFilename: 'sword.png',
    type: 'image',
    aliases: ['sword'],
  },
  {
    key: 'sword_btn_light',
    label: 'Sword Button Light',
    category: 'UI',
    canonicalFilename: 'sword1.png',
    type: 'image',
    aliases: ['sword1'],
  },
  {
    key: 'sword_btn_dark',
    label: 'Sword Button Dark',
    category: 'UI',
    canonicalFilename: 'sword2.png',
    type: 'image',
    aliases: ['sword2'],
  },
];

function normalizeName(filename: string): string {
  const base = filename.split(/[/\\]/).pop() ?? filename;
  const noExt = base.replace(/\.png$/i, '');
  const noHash = noExt.replace(/_[0-9a-f]{6,10}$/i, '');
  return noHash.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function matchFilenameToAssetKey(filename: string): AssetSpec | null {
  const norm = normalizeName(filename);
  for (const spec of ASSET_CATALOG) {
    if (normalizeName(spec.canonicalFilename) === norm) return spec;
    if (spec.aliases.includes(norm)) return spec;
  }
  return null;
}
