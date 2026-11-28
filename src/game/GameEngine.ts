import {controls,actionForInput,type ControlAction} from './logic/controlSettings.ts';
import {InteractiveTutorial} from './logic/interactiveTutorial.ts';
import {loadDemonSprites} from './rendering/demonBoss.ts';
import { placeHiddenChest } from './logic/hiddenChest.ts';
import { chestReward, type ChestKind } from './logic/chest.ts';
import {createDemonBoss} from './logic/demonBoss.ts';
import { trailObjective, type TrailAction } from './logic/trailObjective.ts';
import {restoreWeapons,getWeapons,equipWeapon,cleanOwnedWeapons,canUseWeapon,WEAPONS,DEFAULT_WEAPON,type WeaponHero,type WeaponId} from './logic/weapons.ts';
import {restoreOutfits,getOutfits,equipOutfit,canWearOutfit,SHOP_OUTFITS,type ShopOutfitId,type OutfitHero,type OutfitId} from './logic/outfits.ts';
import { SKILL_PICKUPS } from './logic/skillPickups.ts';
import { ManaPool, maxMana, comboManaCost, skillManaCost } from './logic/mana.ts';
import {ITEM_LOADOUT_LIMIT,SHOP_ITEMS,type PackedItem,type ShopItemId,type SupplyId,type Supplies} from './logic/shopItems.ts';
import { gameDevToolsEnabled } from './logic/devAccess.ts';
import { christmasSeason, type SeasonPreview } from './logic/christmas.ts';
import {enemyWaypoint} from './logic/enemyNavigation.ts';
import { PLAYER_MAX_HP, DAMAGE, SHIELD, applyDamage, damagePoints } from './logic/damage.ts';
import { ignite, newBurn, stepBurn } from './logic/burn.ts';
import { FROST_PRELUDE_KILLS, PILLAR_SUMMON, newPillarClocks, stepPillarSummons } from './logic/pillarSummon.ts';
import { createCaveSlimes, createEnemies, ENEMY_STATS, EMBER_SLIME_ID, updateEnemies, type Enemy } from './logic/enemies.ts';
import { ECHO_RUNES, RUNE_CUE, RUNE_STOCK_MAX, type EchoRuneId, type EchoRuneStock } from './logic/echoRunes.ts';
import { segmentCircle, segmentWall } from './logic/combatGeometry.ts';
import {ICE_MAGIC,ENEMY_CHILL,FROST_STRIKE,insideIceRay,type FrostZone} from './logic/iceMagic.ts';
import { puzzleBalance, SHARD_BONUS, ENEMY_TIME_BONUS, PUZZLE_HINTS, GUARDIAN_HP, BOSS_PLAYER_DAMAGE, SWORD_WAVE_RANGE, encounterBalance } from './logic/balance.ts';
import { heroStats, type HeroRanks, type HeroUpgradeStat } from './logic/heroUpgrades.ts';
import { TutorialDirector, levelMechanicTopics, type GuideTopic } from './logic/tutorials.ts';
import { PracticeProgress, PRACTICE_LEVEL_ID, practiceTask } from './logic/practiceGround.ts';
import { crossedGateTowardExit, isPuzzleExitOpen } from './logic/puzzle.ts';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Direction,
  GameScreen,
  LevelData,
  MovementSample,
  EchoEvent,
  RecordingStatus,
  EchoStatus,
} from './logic/types.ts';
import { HIT_FEEL, HitFeel, knockBack, slidePushed } from './logic/hitFeel.ts';
import { pfxSeconds, preloadPfx, type PfxName, type PfxShot } from './rendering/pixelfx.ts';
import { AERIS_ULT, RAGE, RagePool, icicleRain, insideBeam, ultimateVariant } from './logic/ultimate.ts';
import { resolveMovement, getActiveObstacles, resolveSpawnPosition, rectIntersects, getCharacterBoundingBox } from './logic/collision.ts';
import { trapEffects } from './logic/traps.ts';
import {
  RecordingManager,
  interpolateSample,
  MAX_RECORDING_DURATION_MS,
} from './logic/recorder.ts';
import {
  updatePressurePlates,
  updateSecurityDoors,
  checkExitReached,
} from './logic/puzzle.ts';
import { LEVELS, levelAt, TRAINING_IDX, TRAINING_LEVEL_ID, CHRISTMAS_TRAIL_IDX, HUNT_IDX } from './logic/levels.ts';
import { SnowHunt, HUNT_CARD, HUNT_COMBO_MP, type HuntHero, type HuntPickup } from './logic/snowHunt.ts';
import { TrainingStats } from './logic/training.ts';
import { sounds } from './logic/sound.ts';
import { GameRenderer } from './rendering/renderer.ts';
import { MECHANICAL_ENABLED, CLAW_DEV_TICKETS, Campaign, createBoss, updateBoss, bossShieldFloor, bossSegment, raiseBossShield, BOSS_SEGMENTS, type BossState, type CharacterClass } from './logic/campaign.ts';
import { ExplorationFog } from './rendering/explorationFog.ts';
import { drawTutorialObjective, renderAdventure } from './rendering/adventure.ts';
import { drawPortalEnergy, finishPixelFrame } from './rendering/portalEffects.ts';
import { translate, setCurrentLanguage, type Language } from '../i18n.ts';
import { voice, type VoiceRole } from './logic/voice.ts';
import { music, type MusicScene } from './logic/music.ts';
import { Combo, COMBO_HITS, comboDamage, hitDuration, type ComboHero } from './logic/combo.ts';
import { preloadComboSprites, comboPose } from './rendering/comboSprites.ts';
import { vfxSeconds, type Vfx, type VfxKind } from './rendering/vfx.ts';

/** A spell from Aeris's combo in flight: it moves, and strikes what it touches. */
export interface ComboShot { x: number; y: number; vx: number; vy: number; life: number; radius: number; amount: number; heavy: boolean; pierce: boolean; group: Set<object> }
export interface ComboFx { kind: 'arc' | 'spin' | 'impact' | 'nova' | 'charge'; x: number; y: number; angle: number; radius: number; life: number; max: number; heavy?: boolean; flip?: boolean }
export interface DamageText { x: number; y: number; text: string; life: number; max: number; heavy: boolean; blocked?: boolean; color?: string }
/** Expanding ring drawn where a rune was activated (player and each Echo), in the rune's colour. */
export interface RunePulse { x: number; y: number; color: string; life: number; max: number }
/** Hit circles of the combat targets (game px), for sword arcs and spells. */
const PILLAR_R = 26, BOSS_R = 44, ENEMY_R = 26;
// The game has no physical metre scale; 40 world units approximate one metre.
const ECHO_COMBAT_RADIUS = 3 * 40;
const ECHO_COMBAT_SPEED = 110;
type CombatTarget = BossState | BossState['pillars'][number] | Enemy;
/** Kael's swings: reach of the arc's centre in front of him, its radius, how many it can hit. */
const KAEL_SWINGS = [
  { reach: 46, radius: 48, max: 1 },          // Quick Slash
  { reach: 48, radius: 52, max: 1 },          // Reverse Slash
  { reach: 0, radius: 84, max: Infinity },    // Spinning Slash: all around him
  { reach: 54, radius: 76, max: Infinity },   // Heavy Finisher: bigger, after the dash
];
const FINISHER_DASH = 42;                     // px Kael lunges during the finisher's dash frames

export type CombatSkill = 'fire' | 'lightning' | 'stone' | 'haste' | 'armor' | 'wave';
export const CLASS_SKILLS: Record<CharacterClass, CombatSkill[]> = { mage: ['fire','lightning','stone'], swordsman: ['haste','armor','wave'], assassin: ['haste','armor','wave'], mechanical: ['fire','armor','haste'] };

export interface HUDState {
  missionBriefing?:boolean;
  trailAction?: TrailAction;
  echoLessonOpen?: boolean;
  outfits?:Record<OutfitHero,OutfitId>;
  ownedNoelSkins?:OutfitHero[];
  ownedOutfits?:ShopOutfitId[];
  weapons?:Record<WeaponHero,WeaponId>;
  ownedWeapons?:WeaponId[];
  guideTopic?: GuideTopic|null;
  guideLibrary?: boolean;
  screen: GameScreen;
  levelName: string;
  /** In the dev-only training ground (logic/training.ts). */
  training?: boolean;
  levelSubtitle: string;
  recordingStatus: RecordingStatus;
  recordingTimeRemaining: number;
  echoStatus: EchoStatus;
  echoCount: number; // 0 or 1
  /** Every Echo on the field, oldest first, for the touch Echo strip. */
  echoList?: { stability: number; status: EchoStatus }[];
  selectedEcho?: number;
  swapCooldown?: number;
  /** Touch: the next tap on the arena marks the Echoes' target instead of attacking. */
  targetMarkArmed?: boolean;
  echoCharges: number;
  echoStability: number;
  echoElapsedMs: number;
  echoDurationMs: number;
  echoEvents: EchoEvent[];
  dissonanceSeconds: number;
  isMuted: boolean;
  bannerMessage: string;
  elapsedLevelTime: number;
  bestTime?: number;
  completed: number[];
  lastReward: number | null;
  lastRuneReward?:EchoRuneId|null;
  echoRunes?:EchoRuneStock;
  runeLoadout?:EchoRuneId[];
  activeEchoRunes?:EchoRuneId[];
  /** Snow Hunt run snapshot (logic/snowHunt.ts), while in its arena. */
  hunt?:{wave:number;waveTime:number;waveBanner:number;level:number;xp:number;tickets:number;coins:number;kills:number;choices:string[]|null;offerKind:'level'|'wave';stacks:Record<string,number>;over:boolean;rerolls:number;xpPulse:number;hero:HuntHero};
  huntResult?:{wave:number;time:number;kills:number;level:number;tickets:number;coins:number};
  noelTickets?:number;
  spentRuneSlots?:number[];
  newItems?:boolean;
  newRunes?:boolean;
  pendingRuneChoices?:EchoRuneId[];
  enemiesRemaining?:number;
  health: number;
  maxHealth?:number;supplies?:Supplies;chanceCharges?:number;aidUnlocked?:boolean;usedSupplies?:SupplyId[];
  itemLoadout?: readonly PackedItem[];
  carriedItems?: readonly (PackedItem | null)[];
  preparingBattle?: boolean;
  bossHp: number;
  bossMaxHp?:number;
  bossKind?:'demon';
  mana?:number;maxMana?:number;skillManaCost?:number;rage?:number;maxRage?:number;hasUltimate?:boolean;
  bossPhase: number;
  bossIntroduction?: boolean;bossAction?:string;bossVulnerable?:boolean;
  demonHeatShield?: boolean;
  demonStunned?: boolean;
  demonRitual?: boolean;
  attackCooldown: number;
  dodgeCooldown: number;
  legTimeRemaining: number | null;
  checkpointIndex: number;
  checkpointCount: number;
  legTimeBudget?: number;
  runesHeld?: number;
  runesRequired?: number;
  finalGateCrossed?: boolean;
  exitOpen?: boolean;
  exitBlockingEnemiesRemaining?: number;
  finalGateNeedsRelease?: boolean;
  slowed: boolean;
  frostSlow?:number;
  defeatReason: 'timeout' | 'damage';
  volume: number;
  reducedMotion: boolean;
  voiceVolume: number;
  effectsVolume: number;
  musicVolume: number;
  showHints: boolean;
  devUnlocked: boolean;
  language: Language;
  characterClass: CharacterClass;
  weapon: 'staff' | 'sword';
  coins: number;
  heroRanks?: HeroRanks;
  heroUpgradeSpent?: Record<keyof HeroRanks, number>;
  timeItems: number;
  limitRings: number;
  chestKeys: number;
  whiteCrystals: number;
  mysticCrystals: number;
  echoLimit: number;
  limitRingActive: boolean;
  bestStars: Record<number, number>;
  lastRating: { stars: number; coins: number; commonCrystals?:number } | null;
  skillCooldown: number;
  bossArmor: number;
  pillarsRemaining: number;
  /** Level 6 before the Guardian wakes: Frost Crystals shattered so far (of FROST_PRELUDE_KILLS). */
  crystalsShattered?: number;
  /** The boss HP at which its shield comes back and the pillars rise again (0: the last quarter). */
  bossShieldAt?: number;
  activeBuff: string;
  skillDrop: CombatSkill | null;
  mechanicalOwned: boolean;
  /** Level id the loading screen is preparing, or null for the first load into the lobby. */
  loadingLevel?: number | null;
  /** True when this load was started from the main menu (Start / Continue): it ends with the portal. */
  loadingFromMenu?: boolean;
}

const SETTINGS_KEY = 'second-me-settings-v1';

/**
 * The saved settings the first screen needs before the engine exists: the intro film starts on
 * the app's first frame, so it must already speak the chosen language (and respect reduced motion).
 */
export function readSavedSettings(): { language: Language; reducedMotion: boolean } {
  try {
    const value = typeof localStorage === 'undefined' ? {} : JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}');
    return { language: value.language === 'en' ? 'en' : 'vi', reducedMotion: value.reducedMotion === true };
  } catch { return { language: 'vi', reducedMotion: false }; }
}

export class GameEngine {
  public gamepadMove={x:0,y:0};
  public clearControlInput(){this.heldKeys.clear();this.touchMove={x:0,y:0};this.gamepadMove={x:0,y:0};}
  public setGamepadInput(x:number,y:number,aimX=0,aimY=0){this.gamepadMove={x,y};if(Math.hypot(aimX,aimY)>.2)this.cursorTarget={x:this.player.x+aimX*200,y:this.player.y+aimY*200};}
  public performControl(action:ControlAction){
    if(controls.capturing||this.orientationBlocked||this.inventoryOpen||this.runeEditing||this.pendingBattleStart||this.missionBriefing||this.bossIntroduction||this.guides.blocking)return;
    if(action==='pause'){if(this.screen==='paused')this.resumeGame();else this.pauseGame();return;}
    if(this.screen!=='playing')return;
    switch(action){case 'attack':if(this.targetMarkArmed>0)this.markTarget(this.cursorTarget??{x:this.player.x+120,y:this.player.y});else this.attack();break;case 'skill':this.useSkill();break;case 'ultimate':this.useUltimate();break;case 'dodge':this.dodge();break;case 'record':this.toggleRecording();break;case 'summon':this.spawnEcho();break;case 'recall':this.dismissEcho();break;case 'echoPause':this.pauseEcho();break;case 'swap':this.swapEcho();break;case 'mark':this.armTargetMark();break;case 'time':this.useTimeItem();break;case 'item1':this.useCarriedItem(0);break;case 'item2':this.useCarriedItem(1);break;case 'item3':this.useCarriedItem(2);break;case 'retry':this.requestBattleRetry();break;case 'mute':this.toggleAudio();break;case 'guide':this.openGuide();break;case 'inventory':if(typeof document!=='undefined')document.dispatchEvent(new Event('game-open-inventory'));break;case 'fullscreen':if(typeof window!=='undefined')window.dispatchEvent(new Event('game-toggle-fullscreen'));break;}
  }

  public missionBriefingEnabled=false;
  public missionBriefing=false;
  public continueMission(){
    if(!this.missionBriefing||this.orientationBlocked)return;
    this.missionBriefing=false;this.screen='playing';this.heldKeys.clear();
    document.body.dataset.state='playing';this.voiceLevelStart();this.notifyHUD();
  }

  public get echoMarkArmed(){return this.targetMarkArmed>0;}
  public armEchoMark(){this.armTargetMark();}
  public markEchoTarget(target:{x:number;y:number}){return this.markTarget(target);}
  public readonly onboarding = new InteractiveTutorial();
  public tutorialUI: (patch: Partial<{chestOpen:boolean;chestAvailable:boolean;chestRates:boolean;chestRewards:boolean;shopConfirm:boolean;heroUpgrade:boolean;resetOpen:boolean}>)=>void = ()=>{};
  public get tutorialClockPaused() {
    if (!this.tutorialEnabled) return false;
    if (this.onboarding.context && !this.onboarding.disabled && this.showHints &&
        this.screen === 'playing' && this.currentLevel.id === 1 && !this.finalGateCrossed) return true;
    const step = this.onboarding.active;
    return !!step && ['combat', 'echo'].includes(step.track) && step.id !== 'combat.finish';
  }
  public notifyTutorialHUD(){this.notifyHUD();}

  // Screen state
  public screen: GameScreen = 'intro';
  /** Set by the UI while the cinematic intro covers the stage. */
  public suspendVisuals = false;
  /**
   * Set by the app UI: entering a level (picking one, the next one, the boss) shows the
   * loading screen first. Off by default, so tests and headless runs enter levels directly.
   */
  public levelLoading = false;
  /** The level the loading screen is preparing; `built` once it is set up behind the screen. */
  private pendingLevel: { idx: number; built: boolean; after?: () => void } | null = null;
  /** The current load began on the main menu, so it ends with the portal (otherwise a fade into the level). */
  private loadingFromMenu = false;
  private stageBlank = false;
  /** The menu screen whose still backdrop has been drawn (lobby, shop, characters). */
  private backdropFor: GameScreen | null = null;
  public currentLevelIdx: number = 0;
  public currentLevel: LevelData;

  // Player state
  public player = {
    x: 0,
    y: 0,
    direction: 'right' as Direction,
    isMoving: false,
    speed: 200, // 200 pixels/sec as specified
  };

  // Echo state
  private echoShape: {
    colorSlot?: number;
    x: number;
    y: number;
    direction: Direction;
    isMoving: boolean;
    elapsedMs: number;
    status: 'replaying' | 'paused' | 'finished';
    samples: MovementSample[];
    events?: EchoEvent[];
    nextEvent?: number;
    stability?: number;
    combatLife?: number;
    aggroTime?: number;
    attackTimer?: number;
    attackFlash?: number;
    attackTarget?: { x: number; y: number };
    combatAnchor?: { x: number; y: number };
    returnBlockedFor?: number;
    characterClass?: CharacterClass;
  } | null = null;
  public echoes: NonNullable<GameEngine['echoShape']>[] = [];
  public selectedEcho = 0;
  public get echo() { return this.echoes[this.selectedEcho]??null; }
  public set echo(value: GameEngine['echoShape']) {
    if(value) this.echoes[this.selectedEcho]=value;
    else {this.echoes.splice(this.selectedEcho,1);this.selectedEcho=Math.max(0,Math.min(this.selectedEcho,this.echoes.length-1));}
  }
  public pauseEcho() {if(this.screen==='playing'&&this.echo){this.echo.status=this.echo.status==='paused'?'replaying':'paused';sounds.playFeedback('echoPause');this.notifyHUD();}}

  // Recording
  public recorder = new RecordingManager();
  public echoCharges = 3;
  public limitRingActive = false;
  public get echoLimit() { return (this.limitRingActive ? 6 : 4) + (this.hunt?.stack('echoSlot') ?? 0); }
  private echoFreeSummon = true;
  public get availableEchoCharges() { return this.echoCharges + (this.echoFreeSummon ? 1 : 0); }
  public dissonanceSeconds = 0;
  private swapCooldown = 0;
  private echoGrace = 0;
  private pingTarget: {x:number;y:number;life:number}|null = null;
  /** Seconds left in touch "mark target" mode (armTargetMark). */
  private targetMarkArmed = 0;
  /** Shift + click, or a tap after armTargetMark: Echoes favour this spot for 4 s. Needs an Echo on the field. */
  public markTarget(target: { x: number; y: number }): boolean {
    this.targetMarkArmed = 0;
    if (this.screen !== 'playing' || !this.echo || this.inventoryOpen || this.runeEditing || this.orientationBlocked || this.missionBriefing) { this.notifyHUD(); return false; }
    this.pingTarget = { ...target, life: 4 };
    sounds.playFeedback('mark');
    this.showBanner(this.language==='vi'?'Echo ưu tiên mục tiêu đã đánh dấu.':'Echo target marked.');
    this.notifyHUD();
    return true;
  }
  /** Touch: toggles mark mode; while it is on, the next tap on the arena calls markTarget instead of attacking. */
  public armTargetMark() {
    this.targetMarkArmed = this.targetMarkArmed > 0 || !this.echo || this.screen !== 'playing' ? 0 : 4;
    if (this.targetMarkArmed) this.showBanner(this.language==='vi'?'Chạm vào mục tiêu để Echo ưu tiên đánh.':'Tap a target for your Echoes.');
    this.notifyHUD();
  }
  public campaign = new Campaign();
  public readonly guides = new TutorialDirector();
  /** What the player has practised on level 1 (logic/practiceGround.ts); kept across retries this session. */
  public readonly practice = new PracticeProgress();
  private practiceLast = { x: 0, y: 0, attack: 0, skill: 0, dodge: 0 };
  /** Set by the UI on touch screens: key hints then show the verb only (rendering/keyPrompt.ts). */
  public touchControls = false;
  /** Level 1, the practice ground: no clock, no death. Only with tutorials on (the app); tests and tutorial-off play keep it a timed trial. */
  public get isPracticeGround() { return this.tutorialEnabled && this.currentLevel.id === PRACTICE_LEVEL_ID; }
  /** Count what the player did this frame on the practice ground: distance walked, and each new attack, skill or dash (a cooldown that went up). */
  private trackPractice() {
    const last = this.practiceLast, me = this.player;
    this.practice.moved += Math.min(40, Math.hypot(me.x - last.x, me.y - last.y));
    if (this.attackCooldown > last.attack) this.practice.attack++;
    if (this.skillCooldown > last.skill) this.practice.skill++;
    if (this.dodgeTime > last.dodge) this.practice.dodge++;
    this.practiceLast = { x: me.x, y: me.y, attack: this.attackCooldown, skill: this.skillCooldown, dodge: this.dodgeTime };
  }
  public tutorialEnabled = false;
  /**
   * The Echo lesson: a paused, illustrated card shown the first time the hero reaches the Echo station of the
   * practice ground, so a new player sees what an Echo is before being asked to record one.
   */
  public echoLessonOpen = false;
  /** Set by the app (AdventureApp); off in tests and headless runs so play is never paused by a card nobody sees. */
  public echoLessonEnabled = false;
  private static readonly ECHO_LESSON_KEY = 'second-me-echo-lesson-v1';
  private get echoLessonSeen() { try { return localStorage.getItem(GameEngine.ECHO_LESSON_KEY) === '1'; } catch { return false; } }
  public openEchoLesson() { this.echoLessonOpen = true; this.heldKeys.clear(); this.notifyHUD(); }
  public closeEchoLesson() {
    this.echoLessonOpen = false; this.heldKeys.clear();
    try { localStorage.setItem(GameEngine.ECHO_LESSON_KEY, '1'); } catch { /* storage can be unavailable */ }
    this.notifyHUD();
  }
  public dismissGuide(){this.guides.dismiss();this.heldKeys.clear();this.notifyHUD();}
  public openGuide(){this.guides.openLibrary();this.heldKeys.clear();this.notifyHUD();}
  public replayGuide(topic:GuideTopic){this.guides.replay(topic);this.notifyHUD();}
  public closeGuide(){this.guides.closeLibrary();this.heldKeys.clear();this.notifyHUD();}
  public boss: BossState | null = null;
  public bossDeathElapsed = 0;
  private bossDeathPending = false;
  // Voice-over bookkeeping (lines are pre-rendered; see src/game/logic/voice.ts).
  private lastVoicedLevel = -1;
  private idleTime = 0;
  private lastBossPhase = 1;
  private lastBossMode = '';
  private bossStepDistance = 0;
  private bossLowVoiced = false;
  /** An ultimate's hit waits for its shout so the skill name lands with the impact. */
  private pendingUltimate: { kind: CombatSkill; time: number } | null = null;
  private get voiceRole(): VoiceRole { return this.characterClass === 'swordsman' ? 'kael' : this.characterClass === 'mechanical' ? 'rivet' : 'aeris'; }
  public maxHealth:number=PLAYER_MAX_HP;
  public health = PLAYER_MAX_HP;
  public usedSupplies=new Set<SupplyId>();
  private carriedItems: (PackedItem | null)[] = [];
  private pendingBattleStart: (() => void) | null = null;
  public supportAlly:{x:number;y:number;hp:number;hero:'mage'|'swordsman';direction:'up'|'down'|'left'|'right';isMoving:boolean;cooldown:number;attackFlash:number;target?:{x:number;y:number}}|null=null;
  public hurtFlash = 0;
  /** Set alight by any hit in the Ember Demon fight (logic/burn.ts); drawn by rendering/adventure.ts. */
  public burn = newBurn();
  private pillarClocks = newPillarClocks();
  private frostSlimes = 0;
  public incomingHits: {x:number;y:number;damage:number;absorbed:number;life:number}[] = [];
  public invulnerability = 0;
  public attackCooldown = 0;
  public attackFlash = 0;
  public attackAngle = 0;
  public summonEffects: {x:number;y:number;life:number}[] = [];
  /** One-shot sprite effects (rendering/vfx.ts): pickups, Kael's Sanctuary ring, the time potion's clock. */
  public vfx: Vfx[] = [];
  private startVfx(kind: VfxKind, follow = false) { this.vfx.push({ kind, x: this.player.x, y: this.player.y, age: 0, follow }); }
  public exitTravelRemaining = 0;
  public finalGateCrossed = false;
  public get exitBlockingEnemies() {
    const level = this.currentLevel;
    return this.enemies.filter(enemy => enemy.hp > 0 && (level.id === 7 ||
      level.id >= 8 && level.id <= 12 && level.plates.some(plate => plate.wardEnemyIds?.includes(enemy.id))));
  }
  public get exitOpen(): boolean {
    // Boss arenas (6, 13) have no boss yet while their prelude runs, but they are never left by the exit.
    return !this.boss && this.currentLevel.id !== 6 && this.currentLevel.id !== 13 && this.exitBlockingEnemies.length === 0 &&
      ((this.devUnlocked && this.currentLevel.id < 7) || isPuzzleExitOpen(this.currentLevel, this.checkpointIndex, this.finalGateCrossed));
  }
  private exitOpenedAt: number | null = null;
  public combatHits: { x: number; y: number; damage: number; life: number; broken: boolean }[] = [];
  public dodgeCooldown = 0;
  public dodgeTime = 0;
  public lastReward: number | null = null;
  public lastRuneReward:EchoRuneId|null=null;
  public activeEchoRunes=new Set<EchoRuneId>();
  private spentRuneSlots=new Set<number>();
  public enemies:Enemy[]=[];
  /** Damage readout of the dev training ground (logic/training.ts). */
  public training = new TrainingStats();
  /** True in the dev-only training ground. */
  public get isTraining() { return this.currentLevel.id === TRAINING_LEVEL_ID; }
  public legTimeRemaining: number | null = null;
  public hiddenChest: ReturnType<typeof placeHiddenChest> = null;
  public timePickup: { x: number; y: number } | null = null;
  public pickupSpawnTimer: number = puzzleBalance(1).shardInterval;
  private shardClaimedThisLeg = false;
  public trappedTime = 0;
  public checkpointIndex = 0;
  public readonly discoveredRunes = new Set<string>();
  public slowed = false;
  public defeatReason: 'timeout' | 'damage' = 'damage';
  public reducedMotion = false;
  public showHints = true;
  private devRequested = false;
  public get devUnlocked() { return this.devRequested; }
  public set devUnlocked(value: boolean) { this.devRequested = value; }
  public language: Language = 'vi';
  public characterClass: CharacterClass = 'mage';
  public lastRating: { stars: number; coins: number; commonCrystals?:number } | null = null;
  public mana=new ManaPool(()=>maxMana(this.characterClass)+(this.hunt?this.huntBonusMp+this.hunt.maxMpBonus:0));
  public skillCooldown = 0;
  public frostZones:FrostZone[]=[];
  public frostSlow=0;
  private cursorTarget:{x:number;y:number}|null=null;
  private mouseOverArena = false;
  public get mouseAimAngle(): number | null {
    if (!this.mouseOverArena || !this.cursorTarget || this.screen !== 'playing' || this.bossIntroduction ||
        this.inventoryOpen || this.runeEditing || this.guides.blocking || this.orientationBlocked ||
        this.exitTravelRemaining > 0 || this.bossDeathPending) return null;
    const dx = this.cursorTarget.x - this.player.x;
    const dy = this.cursorTarget.y - (this.player.y - 18);
    return Math.hypot(dx, dy) < 4 ? null : Math.atan2(dy, dx);
  }
  public lightCircle: { x:number; y:number; life:number; heal:number } | null = null;
  public overdrive = 0;
  public get insideLightCircle() { return !!this.lightCircle && Math.hypot(this.player.x-this.lightCircle.x,this.player.y-this.lightCircle.y)<=58; }
  public buyMechanical() { if(!MECHANICAL_ENABLED || this.screen !== 'shop') return; this.campaign.buyMechanical(); this.notifyHUD(); }

  public magicShots: { x: number; y: number; targetX: number; targetY: number; age: number; skill: boolean; duration?:number }[] = [];
  /** Kael's / Aeris's four-hit normal attack (logic/combo.ts); null for other classes. */
  public combo: Combo | null = null;
  /** Where the combo is aimed (latest press). */
  public comboAim = { x: 0, y: 0 };
  public comboShots: ComboShot[] = [];
  public comboFx: ComboFx[] = [];
  public damageTexts: DamageText[] = [];
  public runePulses: RunePulse[] = [];
  /** Per Echo and rune: seconds until that rune's on-hit callout may show again, so hits do not spam text. */
  private runeCueCooldown = new Map<string, number>();
  private lunge = { time: 0, vx: 0, vy: 0 };
  public droppedDarts: {x:number;y:number;life:number;angle:number}[] = [];
  private recoverableDarts = new WeakSet<object>();
  private phantomAim: { x: number; y: number } | null = null;
  public assassinDeathAge = -1;
  public get phantomDashing(){return this.phantomAim!==null;}
  public phantomTrail: { x: number; y: number; life: number }[] = [];
  private recoil = { distance: 0, x: 0, y: 0 };
  private assassinVelocity = { x: 0, y: 0 };
  public skillDrop: { kind: CombatSkill; x: number; y: number; fall: number } | null = null;
  public skillDropTimer = 5;
  public stoneShield = 0;
  public bossIntroduction = false;
  private demonPreludeWait = 0;
  private frostPreludeWait = 0;
  private pillarsSummoned = false;
  private demonRevealed = false;
  public revealDemon() { if (this.bossIntroduction && this.boss?.kind === 'demon') this.demonRevealed = true; }
  public beginBossFight() {
    if (!this.boss && this.currentLevel.id === 6) this.awakenGuardian();   // called before the crystals fell (tests, dev): skip them
    if (!this.bossIntroduction) return;
    this.revealDemon();
    this.bossIntroduction=false;this.heldKeys.clear();this.notifyHUD();
  }
  public armorShield = 0;
  public hasteTime = 0;
  public fireBurnTime = 0;
  public fireBurnTick = 0;
  public combatFlash: { x:number;y:number;kind:CombatSkill;time:number } | null = null;
  private devKeyCount = 0;
  private lastDevKeyAt = 0;

  // Rendering & audio
  private explorationFog = new ExplorationFog();
  /** Fog and a hidden chest belong to exploring; the Snow Hunt arena is a survival fight where every gem and incoming enemy must be seen. */
  public get usesExplorationFog() { return !this.isTraining && !this.isPracticeGround && !this.isSnowHunt; }
  private worldRenderer?:GameRenderer;
  public get renderer(){return this.worldRenderer ??= new GameRenderer();}
  /** Hit-stop, push-back and shake of landed combo hits (logic/hitFeel.ts). */
  public hitFeel = new HitFeel();
  /** pixelfx one-shots playing in the world (rendering/pixelfx.ts). */
  public pfx: PfxShot[] = [];
  /** Fills from landed hits and from being hurt; a full bar buys an Ultimate (logic/ultimate.ts). */
  public rage = new RagePool();
  /** Area hits waiting to land (seconds until they do), e.g. each icicle of Aeris's rain. */
  private delayedHits: { in: number; x: number; y: number; radius: number; damage: number; heavy: boolean }[] = [];
  /** Aeris's beam: charging, then firing from where she stood along `angle`. */
  public ultBeam: { x: number; y: number; angle: number; t: number; ticks: number } | null = null;
  /** Seconds left of Aeris's time stop: enemies, the boss and their shots stand still. */
  public timeStop = 0;
  private gameTime = 0;
  private elapsedLevelTime = 0;
  /** Seconds since the level started (read-only; the training board times its DPS by it). */
  public get levelClock() { return this.elapsedLevelTime; }
  private bannerMessage = '';
  private bannerTimer = 0;

  // Input
  private heldKeys = new Set<string>();
  /** On-screen joystick direction (TouchControls.tsx); used when no movement key is held. */
  private touchMove = { x: 0, y: 0 };
  public setTouchMove(x: number, y: number) { this.touchMove = { x, y }; }

  // Loop management
  private animFrameId: number | null = null;
  private lastTimestamp = 0;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;

  // State sync to React UI (throttled to ~10-15Hz or discrete changes)
  public onHUDChange: ((state: HUDState) => void) | null = null;
  private lastHUDNotify = 0;

  constructor() {
    this.campaign.load();restoreOutfits();
    this.loadSettings();
    this.validateEquippedOutfits();
    restoreWeapons();
    for(const hero of ['mage','swordsman','assassin'] as const)if(!canUseWeapon(hero,getWeapons()[hero],this.campaign.ownedWeapons))equipWeapon(hero,DEFAULT_WEAPON[hero],[]);
    setCurrentLanguage(this.language);
    if (typeof document !== 'undefined') document.title = 'SECOND ME — Vọng Ảnh';
    this.currentLevel = this.cloneLevel(LEVELS[0]);
    this.initPlayer();
  }

  private loadSettings() {
    try {
      if (typeof localStorage === 'undefined') return;
      const value = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}');
      sounds.setMuted(value.muted === true);
      sounds.setVolume(typeof value.volume === 'number' ? value.volume : 0.25);
      sounds.setVoiceVolume(typeof value.voiceVolume === 'number' ? value.voiceVolume : 1);
      sounds.setEffectsVolume(typeof value.effectsVolume === 'number' ? value.effectsVolume : 1);
      sounds.setMusicVolume(typeof value.musicVolume === 'number' ? value.musicVolume : 1);
      this.reducedMotion = value.reducedMotion === true;
      this.showHints = value.showHints !== false;
      this.devUnlocked = value.devUnlocked === true;
      this.language = value.language === 'en' ? 'en' : 'vi';
      this.characterClass = MECHANICAL_ENABLED && value.characterClass === 'mechanical' && this.campaign.mechanicalOwned ? 'mechanical' : value.characterClass === 'swordsman' ? 'swordsman' : value.characterClass === 'assassin' && this.devUnlocked ? 'assassin' : 'mage';
      this.player.speed = this.characterClass === 'assassin' ? 290 : 200;
      setCurrentLanguage(this.language);
      voice.lang = this.language;
      if (typeof document !== 'undefined') document.body.classList.toggle('reduced-motion', this.reducedMotion);
    } catch { /* Defaults keep the game playable. */ }
  }

  private saveSettings() {
    try { if (typeof localStorage !== 'undefined') localStorage.setItem(SETTINGS_KEY, JSON.stringify({
      muted: sounds.getMuted(), volume: sounds.getVolume(), voiceVolume: sounds.getVoiceVolume(), effectsVolume: sounds.getEffectsVolume(), musicVolume: sounds.getMusicVolume(), reducedMotion: this.reducedMotion, showHints: this.showHints, language: this.language, characterClass: this.characterClass, devUnlocked: this.devUnlocked,
    })); } catch { /* Ignore unavailable storage. */ }
  }

  private cloneLevel(source: LevelData): LevelData {
    return {
      ...source,
      walls: source.walls.map((w) => ({ ...w })),
      plates: source.plates.map((p) => ({ ...p })),
      doors: source.doors.map((d) => ({ ...d })),
      exit: { ...source.exit },
      decorations: source.decorations?.map((dc) => ({ ...dc })),
      traps: source.traps?.map(trap => ({ ...trap })),
    };
  }

  private initPlayer() {
    const obstacles = getActiveObstacles(this.currentLevel.walls, this.currentLevel.doors);
    const safeSpawn = resolveSpawnPosition(
      this.currentLevel.playerSpawn.x,
      this.currentLevel.playerSpawn.y,
      24,
      24,
      obstacles
    );
    this.player.x = safeSpawn.x;
    this.player.y = safeSpawn.y;
    this.player.direction = this.currentLevel.playerSpawn.direction;
    this.player.isMoving = false;
  }

  public setCanvas(canvas: HTMLCanvasElement | null) {
    this.canvas = canvas;
    if (canvas) {
      this.ctx = canvas.getContext('2d');
    } else {
      this.ctx = null;
    }
  }

  public showBanner(msg: string, durationSec: number = 2.5) {
    this.bannerMessage = translate(msg, this.language);
    this.bannerTimer = durationSec;
    this.notifyHUD();
  }

  public start(autostart: boolean = false, restoreCamp = false) {
    this.bindInputs();
    if (autostart) {
      this.startGame();
    } else if (restoreCamp) {
      this.continueGame();
    } else {
      this.screen = 'intro';
      document.body.dataset.state = 'intro';
      this.notifyHUD();
    }
    this.lastTimestamp = performance.now();
    this.loop(this.lastTimestamp);
  }

  public openLobby(withPortal = false) {
    this.loadingFromMenu = withPortal && this.screen === 'intro';
    this.pendingLevel = null;
    this.screen = 'loading';
    this.heldKeys.clear();
    document.body.dataset.state = 'loading';
    this.notifyHUD();
  }

  public finishLoading() {
    if (this.screen !== 'loading') return;
    const next = this.pendingLevel;
    if (!next) { this.goToLobby(); return; }
    this.revealLoadedLevel();
    this.pendingLevel = null;
    this.beginLevel();
    next.after?.();
  }

  /**
   * Called as the loading screen starts to fade: builds the pending level and lets the canvas
   * draw it, so the fade uncovers the level instead of the previous screen. Play (update,
   * input, voice) only starts in finishLoading.
   */
  public revealLoadedLevel() {
    const next = this.pendingLevel;
    if (this.screen !== 'loading' || !next || next.built) return;
    this.currentLevelIdx = next.idx;
    this.buildLevel();
    next.built = true;
  }

  /** Enters level `idx`, through the loading screen when the UI has one (see levelLoading). */
  private enterLevel(idx: number, after?: () => void) {
    if (!this.levelLoading) { this.currentLevelIdx = idx; this.restartLevel(); after?.(); return; }
    if (this.screen === 'loading') return;   // already on its way to a level
    this.loadingFromMenu = false;   // Clean loading screen without portal
    voice.stopAll();
    this.pendingLevel = { idx, built: false, after };
    this.screen = 'loading';
    this.heldKeys.clear();
    document.body.dataset.state = 'loading';
    this.notifyHUD();
  }

  public goToLobby() {
    // Leaving a Snow Hunt mid-run still banks what was collected; then the run and its stat cards go.
    if(this.hunt){this.endSnowHunt();this.hunt=null;this.huntResult=null;this.player.speed=this.characterClass==='assassin'?290:200;}
    if(this.christmasReturn){
      this.currentLevelIdx=this.christmasReturn.index;
      this.currentLevel=this.christmasReturn.level;
      this.christmasReturn=null;
    }
    this.activeEchoRunes.clear();
    this.spentRuneSlots.clear();
    voice.stopAll();
    this.screen = 'lobby';
    this.heldKeys.clear();
    document.body.dataset.state = 'lobby';
    this.notifyHUD();
  }
  /** Back to the painted title menu (from the lobby and its sub-screens). Progress is kept. */
  public goToMainMenu() {
    if (this.screen !== 'lobby' && this.screen !== 'shop' && this.screen !== 'characters') return;
    voice.stopAll();
    this.screen = 'intro';
    this.heldKeys.clear();
    document.body.dataset.state = 'intro';
    this.notifyHUD();
  }
  public get shopUnlocked(){return !this.tutorialEnabled||this.onboarding.disabled||this.devUnlocked||this.campaign.completed.includes(1);}
  public openShop() { if (this.screen !== 'lobby'||!this.shopUnlocked) return; this.screen = 'shop'; document.body.dataset.state = 'shop'; this.notifyHUD(); }
  public openCharacters() { if (this.screen !== 'lobby') return; this.screen = 'characters'; document.body.dataset.state = 'characters'; this.notifyHUD(); }
  private seasonPreview: SeasonPreview = 'auto';
  private christmasMusicDate = false;
  private nextChristmasMusicCheck = 0;

  /** The Christmas season is on: December in Vietnam, or the dev preview. */
  public get christmasSeasonOn() {
    return this.devSeasonPreview === 'christmas' || (this.devSeasonPreview === 'auto' && christmasSeason() !== null);
  }

  public get devSeasonPreview(): SeasonPreview {
    return this.devUnlocked ? this.seasonPreview : 'auto';
  }

  private validateEquippedOutfits() {
    for (const hero of ['mage', 'swordsman', 'assassin'] as const) {
      if (!canWearOutfit(hero, getOutfits()[hero], this.campaign.ownedOutfits, this.christmasSeasonOn, this.devUnlocked || this.campaign.ownedNoelSkins.includes(hero))) {
        equipOutfit(hero, 'default');
      }
    }
  }

  public setDevSeasonPreview(value: SeasonPreview) {
    if (!this.devUnlocked) return;
    this.seasonPreview = value;
    this.validateEquippedOutfits();
    this.notifyHUD();
  }

  private menuMusicScene(): MusicScene {
    const season = this.devSeasonPreview;
    if (season === 'christmas') return 'christmas-menu';
    if (season === 'none') return 'menu';
    const now = Date.now();
    if (now >= this.nextChristmasMusicCheck) {
      this.christmasMusicDate = christmasSeason(new Date(now)) !== null;
      this.nextChristmasMusicCheck = now + 1000;
    }
    return this.christmasMusicDate ? 'christmas-menu' : 'menu';
  }

  public claimChristmasGift() {
    if (this.devSeasonPreview !== 'auto') return false;
    if (!this.campaign.claimChristmasGift()) return false;
    sounds.playFeedback('purchase');
    this.notifyHUD();
    return true;
  }

  private christmasReturn: {index:number;level:LevelData}|null=null;
  public get isChristmasTrail(){return this.currentLevelIdx===CHRISTMAS_TRAIL_IDX;}

  // --- Snow Hunt: the Christmas wave-survival event (logic/snowHunt.ts). ---
  /** The run in progress while in the hunt arena, else null. */
  public hunt: SnowHunt|null=null;
  /** What the last run banked, shown on its result panel. */
  public huntResult:{wave:number;time:number;kills:number;level:number;tickets:number;coins:number}|null=null;
  private huntLast={attack:0,skill:0,dodge:0};
  /** Max HP and MP raised this run by shards (reset with the run). */
  private huntBonusHp=0;private huntBonusMp=0;
  /** Hunt weapons in flight (candy canes, blade waves, ice shards, darts, frost orbs) and bells about to burst. */
  public huntShots:{x:number;y:number;vx:number;vy:number;life:number;damage:number;radius:number;kind:'candy'|'slash'|'shard'|'dart'|'orb';pierce:number;hit:Set<string>;chill:boolean}[]=[];
  public huntBells:{x:number;y:number;fuse:number;damage:number;radius:number}[]=[];
  /** Angle of the orbiting snowballs (rendering/snowHunt.ts draws them from it). */
  public huntOrbitAngle=0;
  /** Counts XP arrivals; the HUD flashes the XP bar whenever it changes. */
  public huntXpPulse=0;
  private huntOrbitHits=new Map<string,number>();
  private huntTimers={candy:0,bell:2,whirl:3,orb:2,darts:2,attacks:0};
  private huntPickupSoundAt=0;
  public get isSnowHunt(){return this.currentLevelIdx===HUNT_IDX;}
  public startSnowHunt(){
    if(!this.canPlayChristmasTrail||this.orientationBlocked||!['intro','lobby','shop'].includes(this.screen))return false;
    if(!this.isSnowHunt&&!this.isChristmasTrail)this.christmasReturn={index:this.currentLevelIdx,level:this.currentLevel};
    this.enterLevel(HUNT_IDX);
    return true;
  }
  /** Take a power card from a level-up offer. */
  public chooseHuntCard(id:string){
    const card=this.hunt?.choose(id);
    if(!card)return false;
    if(card.needs)this.addDamageText(this.player.x,this.player.y-80,0,true,this.language==='vi'?'TIẾN HOÁ!':'EVOLVED!','#d39bff');
    if(card.rune)this.activeEchoRunes.add(card.rune);
    if(card.id==='manaPool')this.mana.value+=20;
    if(card.id==='tough'||card.id==='greed'){const before=this.maxHealth;this.maxHealth=this.huntMaxHealth();this.health=Math.max(1,Math.min(this.maxHealth,this.health+this.maxHealth-before));}
    this.runePulses.push({x:this.player.x,y:this.player.y,color:card.side==='echo'?'#9be7ff':'#ffd76a',life:.8,max:.8});
    sounds.playFeedback('rune');this.heldKeys.clear();this.notifyHUD();return true;
  }
  /** End the run (fallen or retreated) and bank its tickets and coins. */
  /** Claw machine (Christmas event): pay one play in Noel tickets. */
  /** Dev mode plays for free: tickets are never spent. */
  public enterClawMachine(){
    const granted = !this.devUnlocked && this.campaign.claimClawWelcome();
    if(granted)this.notifyHUD();
    return granted;
  }
  public spendClawPlay(){ const ok=this.devUnlocked||this.campaign.spendClawPlay(); this.notifyHUD(); return ok; }
  /** Tickets the claw machine may spend; unlimited (shown as ∞) in dev mode. */
  public get clawTickets(){ return this.devUnlocked?CLAW_DEV_TICKETS:this.campaign.noelTickets; }
  /** Claw machine prize collected from the tray: bank it and say so. */
  public claimClawPrize(kind:number){
    const prize=this.campaign.claimClawPrize(kind); if(!prize)return null;
    this.notifyHUD(); return prize;
  }
  public endSnowHunt(){
    const run=this.hunt;
    if(!run||run.state==='over')return;
    run.finish();
    this.campaign.addHuntRewards(run.tickets,run.coins);
    this.huntResult={wave:run.wave,time:run.time,kills:run.kills,level:run.level,tickets:run.tickets,coins:run.coins};
    this.heldKeys.clear();this.notifyHUD();
  }
  /** Redraw the cards on offer, once per run (plus one per boss beaten). */
  public rerollHuntCards(){ if(!this.hunt?.reroll())return false; sounds.playFeedback('swap'); this.notifyHUD(); return true; }
  public restartSnowHunt(){ if(this.isSnowHunt){this.restartLevel();this.notifyHUD();} }
  private huntMaxHealth(){ return Math.max(1,Math.round((this.heroStats.maxHealth+(this.hunt?.maxHpBonus??0)+this.huntBonusHp)*(this.hunt?.maxHpMul??1))); }
  /** Damage every living enemy within `radius` of a point and chill it (Blizzard, Snow Nova). */
  private huntBurst(x:number,y:number,radius:number,damage:number,color='#bfefff'){
    for(const e of this.enemies)if(e.hp>0&&e.kind!=='dummy'&&Math.hypot(e.x-x,e.y-y)<=radius){e.chillTime=Math.max(e.chillTime??0,1.5);this.strike(e,damage,false,{x,y});}
    this.runePulses.push({x,y,color,life:.6,max:.6});
  }
  /** One frame of the run: spawns, pickups, timed card effects, stat cards and clean-up. */
  private updateHunt(dt:number){
    const run=this.hunt!;
    // An attack or a dodge started since the last frame (its cooldown jumped up).
    const swung=this.attackCooldown>this.huntLast.attack,dodged=this.dodgeCooldown>this.huntLast.dodge;
    // Stat cards: move speed, and attack/skill/dash cooldowns scaled as soon as an action starts one.
    this.player.speed=(this.characterClass==='assassin'?290:200)*run.speedMul;
    const fury=run.has('fury')&&this.health<this.maxHealth*.3;
    if(this.attackCooldown>this.huntLast.attack)this.attackCooldown*=run.attackCooldownMul*(fury?1/1.4:1);
    if(this.skillCooldown>this.huntLast.skill)this.skillCooldown*=run.skillCooldownMul;
    if(this.dodgeCooldown>this.huntLast.dodge)this.dodgeCooldown*=run.dodgeCooldownMul;
    this.huntLast={attack:this.attackCooldown,skill:this.skillCooldown,dodge:this.dodgeCooldown};
    if(run.regenFraction>0&&this.health>0)this.health=Math.min(this.maxHealth,this.health+run.regenFraction*this.maxHealth*dt);
    if(run.manaRegen>0)this.mana.value=Math.min(this.mana.max,this.mana.value+run.manaRegen*dt);
    if(run.has('blizzard')){run.blizzardTimer-=dt;if(run.blizzardTimer<=0){run.blizzardTimer=run.blizzardEvery;this.huntBurst(this.player.x,this.player.y,run.blizzardRadius,run.blizzardDamage*run.damageMul);}}
    this.updateHuntWeapons(dt,run,swung,dodged);
    if(run.has('echoCharge')){run.echoChargeTimer-=dt;if(run.echoChargeTimer<=0){run.echoChargeTimer=run.echoChargeEvery;this.echoCharges=Math.min(this.echoLimit-(this.echoFreeSummon?1:0),this.echoCharges+1);}}
    // Waves: place new enemies on the edges, away from the hero, always hunting (seesAll).
    const spawns=run.update(dt,this.enemies.filter(e=>e.hp>0).length,Math.random,this.enemies.some(e=>e.hp>0&&e.id.startsWith('hunt-boss-')));
    const walls=getActiveObstacles(this.currentLevel.walls,this.currentLevel.doors);
    for(const s of spawns){
      let x=640,y=360;
      for(let tries=0;tries<12;tries++){
        const side=Math.floor(Math.random()*4);
        x=side===0?70:side===1?1210:70+Math.random()*1140;
        y=side===2?70:side===3?650:70+Math.random()*580;
        if(Math.hypot(x-this.player.x,y-this.player.y)>300)break;
      }
      const safe=resolveMovement(x,y,x,y,30,30,walls);
      const maxHp=Math.max(10,Math.round(ENEMY_STATS[s.kind].hp*s.hpScale));
      this.enemies.push({id:`hunt-${s.boss?'boss-':s.elite?'elite-':''}${run.kills}-${Math.random().toString(36).slice(2,7)}`,kind:s.kind,x:safe.x,y:safe.y,homeX:safe.x,homeY:safe.y,hp:maxHp,maxHp,mode:'idle',timer:.8,targetX:safe.x,targetY:safe.y,facingLeft:false,hitFlash:0,deathAge:0,targetId:null,seesAll:true,power:s.power,haste:s.haste});
      if(s.boss)this.showBanner(this.language==='vi'?`Boss đợt ${run.wave}: Troll khổng lồ!`:`Wave ${run.wave} boss: Giant Troll!`,3);
    }
    // Fallen enemies leave the field after their death animation.
    this.enemies=this.enemies.filter(e=>e.hp>0||e.deathAge<1.6);
    // Auto-attack and auto-aim: basic attacks fire at the nearest enemy in reach whenever they are ready.
    // Skill, ultimate, dodge and Echoes stay in the player's hands.
    if(this.attackCooldown<=0&&this.health>0&&this.dodgeTime<=0){
      const reach=this.characterClass==='swordsman'?95:this.characterClass==='mechanical'?110:320;
      const target=this.enemies.filter(e=>e.hp>0&&e.kind!=='dummy').map(e=>({e,d:Math.hypot(e.x-this.player.x,e.y-this.player.y)}))
        .filter(o=>o.d<=reach).sort((a,b)=>a.d-b.d)[0]?.e;
      if(target){this.cursorTarget={x:target.x,y:target.y};this.attack({x:target.x,y:target.y});}
    }
    // Pickups: the hero, and every Echo on the field, gather gems, tickets and coins in reach.
    // They fly to the hero (even what an Echo reached), then count, with a popup, a tick and a bar flash.
    const levelBefore=run.level;
    const arrived=run.attract([{x:this.player.x,y:this.player.y,r:run.pickupRadius},...this.echoes.map(e=>({x:e.x,y:e.y,r:run.echoPickupRadius}))],this.player,dt);
    if(arrived.length)this.huntPickupFeedback(arrived,levelBefore);
    // Potions, wave clears and shards: healing as a share of the maximum, raises as flat amounts.
    const fx=run.takeEffects();
    if(fx.maxHp){this.huntBonusHp+=fx.maxHp;const before=this.maxHealth;this.maxHealth=this.huntMaxHealth();this.health+=this.maxHealth-before;}
    if(fx.maxMp){this.huntBonusMp+=fx.maxMp;this.mana.value+=fx.maxMp;}
    if(fx.heal&&this.health>0)this.health=Math.min(this.maxHealth,this.health+fx.heal*this.maxHealth);
    if(fx.mana)this.mana.value=Math.min(this.mana.max,this.mana.value+fx.mana*this.mana.max);
    if(run.choices)this.heldKeys.clear();
  }
  /** The living enemy nearest a point, within `max`. */
  private nearestHuntEnemy(x:number,y:number,max=Infinity){
    let best:Enemy|undefined,bd=max;
    for(const e of this.enemies){if(e.hp<=0||e.kind==='dummy')continue;const d=Math.hypot(e.x-x,e.y-y);if(d<bd){bd=d;best=e;}}
    return best;
  }
  private huntShoot(kind:GameEngine['huntShots'][number]['kind'],x:number,y:number,angle:number,speed:number,damage:number,o:{radius?:number;life?:number;pierce?:number;chill?:boolean}={}){
    this.huntShots.push({x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:o.life??1.4,damage,radius:o.radius??12,kind,pierce:o.pierce??2,hit:new Set(),chill:!!o.chill});
  }
  /** Weapon and hero cards: orbiting snowballs, candy canes, bells, blade waves, ice shards, darts, whirl, frost orb. */
  private updateHuntWeapons(dt:number,run:SnowHunt,swung:boolean,dodged:boolean){
    const p=this.player,mul=run.damageMul,T=this.huntTimers;
    const aimAt=()=>{const t=this.nearestHuntEnemy(p.x,p.y);return t?Math.atan2(t.y-p.y,t.x-p.x):(p.direction==='left'?Math.PI:0);};
    // Snowballs circle the hero; each enemy can be struck by them twice a second.
    this.huntOrbitAngle+=dt*3.2;
    for(const [id,t] of [...this.huntOrbitHits])if(t-dt<=0)this.huntOrbitHits.delete(id);else this.huntOrbitHits.set(id,t-dt);
    const balls=run.snowballCount;
    for(let i=0;i<balls;i++){
      const a=this.huntOrbitAngle+i*Math.PI*2/balls,bx=p.x+Math.cos(a)*run.snowballRing,by=p.y-14+Math.sin(a)*run.snowballRing*.7;
      for(const e of this.enemies){
        if(e.hp<=0||e.kind==='dummy'||this.huntOrbitHits.has(e.id)||Math.hypot(e.x-bx,e.y-12-by)>run.snowballSize+18)continue;
        this.huntOrbitHits.set(e.id,.5);
        if(run.has('snowGlobe'))e.chillTime=Math.max(e.chillTime??0,1);
        this.strike(e,run.snowballDamage*mul,false,{x:bx,y:by});
      }
    }
    if(run.has('candy')){T.candy-=dt;if(T.candy<=0&&this.nearestHuntEnemy(p.x,p.y,520)){T.candy=run.candyEvery;const a=aimAt();for(let k=0;k<run.candyCount;k++)this.huntShoot('candy',p.x,p.y-16,a+(k-(run.candyCount-1)/2)*.22,420,run.candyDamage*mul,{pierce:2,life:1.3});}}
    if(run.has('bells')){T.bell-=dt;if(T.bell<=0){const near=this.enemies.filter(e=>e.hp>0&&e.kind!=='dummy'&&Math.hypot(e.x-p.x,e.y-p.y)<560);if(near.length){T.bell=4;for(let k=0;k<run.bellCount;k++){const e=near[Math.floor(Math.random()*near.length)];this.huntBells.push({x:e.x+(k?(Math.random()-.5)*60:0),y:e.y,fuse:.6,damage:run.bellDamage*mul,radius:run.bellRadius});}}}}
    for(const b of this.huntBells){b.fuse-=dt;if(b.fuse<=0){this.huntBurst(b.x,b.y,b.radius,b.damage,'#ffd76a');sounds.playFeedback('mark');}}
    this.huntBells=this.huntBells.filter(b=>b.fuse>0);
    if(swung){
      T.attacks++;
      const aim=Math.atan2((this.cursorTarget?.y??p.y)-p.y,(this.cursorTarget?.x??p.x+1)-p.x);
      if(run.has('waveSlash')&&T.attacks%(run.stack('waveSlash')>=2?2:3)===0)this.huntShoot('slash',p.x,p.y-16,aim,460,30*mul,{radius:22,pierce:6,life:.9});
      if(run.has('iceShard'))for(const s of run.stack('iceShard')>=2?[-.42,-.21,.21,.42]:[-.26,.26])this.huntShoot('shard',p.x,p.y-20,aim+s,520,12*mul,{pierce:1,life:.9,chill:true});
    }
    if(run.has('whirl')){T.whirl-=dt;if(T.whirl<=0){T.whirl=5;this.huntBurst(p.x,p.y,115,30*mul,'#ffe9a8');}}
    if(run.has('frostOrb')){T.orb-=dt;if(T.orb<=0&&this.nearestHuntEnemy(p.x,p.y,700)){T.orb=6;this.huntShoot('orb',p.x,p.y-20,aimAt(),150,26*mul,{radius:30,pierce:99,life:4,chill:true});}}
    if(run.has('dartRain')){T.darts-=dt;if(T.darts<=0&&this.nearestHuntEnemy(p.x,p.y,560)){T.darts=4;const a=aimAt(),n=run.stack('dartRain')>=2?8:5;for(let k=0;k<n;k++)this.huntShoot('dart',p.x,p.y-16,a+(k-(n-1)/2)*.16,560,14*mul,{pierce:1,life:.9});}}
    if(dodged&&run.has('shadowStep'))this.huntBurst(p.x,p.y,72,(12+8*run.stack('shadowStep'))*mul,'#c58dff');
    for(const s of this.huntShots){
      s.life-=dt;s.x+=s.vx*dt;s.y+=s.vy*dt;
      for(const e of this.enemies){
        if(s.pierce<0)break;
        if(e.hp<=0||e.kind==='dummy'||s.hit.has(e.id)||Math.hypot(e.x-s.x,e.y-12-s.y)>s.radius+16)continue;
        s.hit.add(e.id);s.pierce--;
        if(s.chill)e.chillTime=Math.max(e.chillTime??0,1.2);
        this.strike(e,s.damage,false,{x:s.x,y:s.y});
      }
    }
    this.huntShots=this.huntShots.filter(s=>s.life>0&&s.pierce>=0&&s.x>-40&&s.x<1320&&s.y>-40&&s.y<760);
  }
  /** What reached the hero this frame: popups, a soft tick (at most every 70 ms), the XP bar flash, and a level-up burst. */
  private huntPickupFeedback(arrived:HuntPickup[],levelBefore:number){
    const vi=this.language==='vi',sum=(kind:string)=>arrived.filter(p=>p.kind===kind).reduce((n,p)=>n+p.value,0);
    const xp=sum('xp'),tickets=sum('ticket'),coins=sum('coin'),x=this.player.x,y=this.player.y-58;
    if(xp){this.addDamageText(x,y,0,false,`+${xp} XP`,'#7fe8ff');this.huntXpPulse++;}
    if(tickets)this.addDamageText(x+28,y+10,0,false,vi?`+${tickets} vé`:`+${tickets} ticket${tickets>1?'s':''}`,'#ffd76a');
    if(coins)this.addDamageText(x-28,y+10,0,false,vi?`+${coins} xu`:`+${coins} coin${coins>1?'s':''}`,'#ffe58a');
    if(sum('hp'))this.addDamageText(x,y-16,0,false,vi?'+MÁU':'+HP','#ff8aa0');
    if(sum('mp'))this.addDamageText(x,y-16,0,false,'+MANA','#8ac8ff');
    if(sum('maxHp'))this.addDamageText(x,y-30,0,false,vi?'+MÁU TỐI ĐA':'+MAX HP','#ff8aa0');
    if(sum('maxMp'))this.addDamageText(x,y-30,0,false,vi?'+MANA TỐI ĐA':'+MAX MANA','#8ac8ff');
    const now=typeof performance==='undefined'?Date.now():performance.now();
    if(now-this.huntPickupSoundAt>70){this.huntPickupSoundAt=now;sounds.playFeedback('pickup');}
    if(this.hunt&&this.hunt.level>levelBefore){
      this.runePulses.push({x:this.player.x,y:this.player.y,color:'#ffd76a',life:1,max:1},{x:this.player.x,y:this.player.y,color:'#fff3c2',life:.7,max:.7});
      this.addDamageText(x,y-44,0,true,vi?'LÊN CẤP!':'LEVEL UP!','#ffd76a');
      this.renderer.emitMagic('sparkle',this.player.x,this.player.y-20,60);
      sounds.playFeedback('upgrade');
    }
  }
  public get canPlayChristmasTrail(){
    return (this.campaign.bossDefeated||this.devUnlocked) && !this.campaign.pendingRuneChoices.length &&
      (this.devSeasonPreview==='christmas'||(this.devSeasonPreview==='auto'&&christmasSeason()!==null));
  }
  public startChristmasTrail(){
    if(!this.canPlayChristmasTrail||this.orientationBlocked||!['intro','lobby','shop'].includes(this.screen))return false;
    this.christmasReturn={index:this.currentLevelIdx,level:this.currentLevel};
    this.enterLevel(CHRISTMAS_TRAIL_IDX);
    return true;
  }

  public buyTimeItem() { if (this.screen !== 'shop') return; if (this.campaign.buyTimeItem()) this.showBanner('Time potion purchased'); else this.showBanner('Not enough coins'); this.notifyHUD(); }
  public openChest(count:1|10,kind:ChestKind='royal') { if(this.screen!=='shop')return null;const rewards=this.campaign.openChest(count,Math.random,kind);this.notifyHUD();return rewards; }
  public buyLimitRing() { if (this.screen !== 'shop') return; if (this.campaign.buyLimitRing()) this.showBanner(this.language==='vi'?'Đã mua nhẫn tăng giới hạn.':'Limit ring purchased.'); else this.showBanner(this.language==='vi'?'Không đủ xu.':'Not enough coins.'); this.notifyHUD(); }
  public canUseLimitRing() {
    return this.canUseCombatItems() && !this.limitRingActive && this.carriedSlot('ring') >= 0 && this.campaign.limitRings > 0;
  }
  public useLimitRing(slot = this.carriedSlot('ring')) {
    if (this.carriedItems[slot]?.id !== 'ring' || !this.canUseLimitRing() || !this.campaign.useLimitRing()) return false;
    this.spendCarriedItem(slot);
    this.limitRingActive = true;
    this.echoCharges += 2;
    this.showBanner(this.language==='vi'?'Nhẫn đã dùng · Giới hạn 6 Echo trong màn này.':'Ring used · Echo limit is 6 for this level.');
    this.notifyHUD(); return true;
  }
  public setCharacterWeapon(hero:WeaponHero,id:WeaponId){if(!['characters','shop'].includes(this.screen))return false;const ok=equipWeapon(hero,id,this.campaign.ownedWeapons);if(ok)this.notifyHUD();return ok;}
  public setCharacterOutfit(hero:OutfitHero,id:OutfitId){if(!['characters','shop'].includes(this.screen)||!canWearOutfit(hero,id,this.campaign.ownedOutfits,this.christmasSeasonOn,this.devUnlocked||this.campaign.ownedNoelSkins.includes(hero)))return false;const ok=equipOutfit(hero,id);if(ok)this.notifyHUD();return ok;}
  public selectClass(value: CharacterClass) {
    if (this.screen !== 'lobby' && this.screen !== 'characters') return;
    if (value === 'assassin' && !this.devUnlocked) return;
    if (value === 'mechanical' && (!MECHANICAL_ENABLED || !this.campaign.mechanicalOwned)) return;
    this.characterClass = value;
    this.player.speed = value === 'assassin' ? 290 : 200;
    this.saveSettings();
    this.notifyHUD();
  }
  public get weapon(): 'staff' | 'sword' { return this.characterClass === 'mage' ? 'staff' : 'sword'; }
  private get heroStats() { return heroStats(this.characterClass, this.campaign.heroRanks); }
  private get personalSkillManaCost() { return skillManaCost(this.characterClass) - this.heroStats.skillManaDiscount; }
  private canManageHeroUpgrades(hero: CharacterClass) {
    return !this.campaign.pendingRuneChoices.length && (this.screen === 'characters' || (this.screen === 'lobby' && hero === this.characterClass));
  }
  public buyHeroUpgrade(hero: CharacterClass, stat: HeroUpgradeStat, expectedRank: number) {
    if (!this.canManageHeroUpgrades(hero)) return false;
    if (!this.campaign.buyHeroUpgrade(hero, stat, expectedRank)) return false;
    sounds.playFeedback('upgrade');
    this.notifyHUD();
    return true;
  }
  public resetHeroUpgrades(hero: CharacterClass, expectedSpent: number) {
    if (!this.canManageHeroUpgrades(hero) || !this.campaign.resetHeroUpgrades(hero, expectedSpent)) return false;
    this.notifyHUD();
    return true;
  }
  public canUseTimeItem() {
    return this.canUseCombatItems() && this.legTimeRemaining !== null && this.campaign.timeItems > 0 && this.carriedSlot('time') >= 0;
  }
  public useTimeItem(slot = this.carriedSlot('time')) {
    if (this.carriedItems[slot]?.id !== 'time' || !this.canUseTimeItem() || !this.campaign.useTimeItem()) return false;
    this.spendCarriedItem(slot);
    this.legTimeRemaining = (this.legTimeRemaining ?? 0) + 2;
    this.startVfx('clock', true);
    sounds.playFeedback('time');
    this.showBanner(this.language === 'vi' ? '+2 giây' : '+2 seconds');
    this.notifyHUD();
    return true;
  }

  public stop() {
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    this.unbindInputs();
  }

  public startGame() {
    if(this.campaign.pendingRuneChoices.length){this.goToLobby();return;}
    this.campaign.reset();
    this.lootSnapshot = undefined;
    this.newLoot = { items:false, runes:false };
    this.currentLevelIdx = 0;
    this.screen = 'playing';
    document.body.dataset.state = 'playing';
    this.restartLevel();
  }

  public continueGame() {
    if (this.canSelectLevel(6)) {
      const nextFrostId = [7, 8, 9, 10, 11, 12, 13].find(id => !this.campaign.completed.includes(id)) ?? 7;
      const idx = Math.min(LEVELS.length - 1, Math.max(0, nextFrostId - 1));
      this.currentLevelIdx = idx;
      this.currentLevel = this.cloneLevel(levelAt(idx));
    } else {
      const nextId = this.campaign.unlockedLevel;
      this.currentLevelIdx = nextId;
      this.currentLevel = this.cloneLevel(levelAt(nextId));
    }
    this.openLobby(false);
  }

  public pauseGame() {
    if (this.screen === 'playing' && !this.bossDeathPending) {
      this.screen = 'paused';
      document.body.dataset.state = 'paused';
      this.notifyHUD();
    }
  }

  public resumeGame() {
    if(this.missionBriefing)return;
    if (this.screen === 'paused') {
      this.screen = 'playing';
      document.body.dataset.state = 'playing';
      this.notifyHUD();
    }
  }

  /** Restarts the current level at once (restart, retry after defeat: already loaded). */
  public restartLevel() {
    if(this.campaign.pendingRuneChoices.length){this.goToLobby();return;}
    this.buildLevel();
    this.beginLevel();
  }

  public get battlePreparationUnlocked() { return this.campaign.completed.includes(2); }

  public requestBattleStart(start: () => void, prepare = false) {
    if (this.pendingBattleStart || this.orientationBlocked || this.bossIntroduction) return;
    if (this.screen === 'playing' && !this.canOpenCombatInventory()) return;
    if (!prepare || !this.battlePreparationUnlocked) { start(); this.notifyHUD(); return; }
    this.pendingBattleStart = start;
    this.heldKeys.clear();
    this.notifyHUD();
  }
  public requestBattleRetry(prepare = false) {
    if (this.campaign.pendingRuneChoices.length) { this.goToLobby(); return; }
    this.requestBattleStart(() => this.restartLevel(), prepare);
  }
  public requestNextBattle() {
    if(this.isChristmasTrail){this.goToLobby();return;}
    if (this.campaign.pendingRuneChoices.length) return;
    if (!this.canSelectLevel(this.currentLevelIdx + 1)) { this.nextLevel(); return; }
    this.requestBattleStart(() => this.nextLevel());
  }
  public canConfirmBattleStart() {
    return !!this.pendingBattleStart;
  }
  public confirmBattleStart() {
    const start = this.pendingBattleStart;
    if (!start) return;
    this.pendingBattleStart = null;
    start();
    this.notifyHUD();
  }
  public cancelBattleStart() {
    this.pendingBattleStart = null;
    this.notifyHUD();
  }

  /** Fresh state for the current level, without starting play. */
  private buildLevel() {
    this.explorationFog = new ExplorationFog();
    this.missionBriefing=false;
    this.targetMarkArmed=0;
    this.heldKeys.clear();
    this.renderer.reset();
    this.currentLevel = this.cloneLevel(levelAt(this.currentLevelIdx));
    this.initPlayer();
    this.hiddenChest = this.usesExplorationFog ? placeHiddenChest(this.currentLevel, this.player) : null;
    this.echoes = [];
    this.selectedEcho=0;
    this.echoCharges = 3;
    this.limitRingActive = false;
    this.echoFreeSummon = true;
    this.dissonanceSeconds = 0;
    this.swapCooldown = 0;
    this.echoGrace = 0;
    this.pingTarget = null; this.targetMarkArmed = 0;
    this.recorder.clear();
    this.elapsedLevelTime = 0;
    this.legTimeRemaining = !this.isTraining && !this.isPracticeGround && (this.currentLevel.id <= 5 || this.currentLevel.id >= 7 && this.currentLevel.id<=12) ? puzzleBalance(this.currentLevel.id).legSeconds : null;
    this.training.reset();
    this.timePickup = null;
    this.pickupSpawnTimer = puzzleBalance(this.currentLevel.id).shardInterval * (.7 + .6 * Math.random());
    this.shardClaimedThisLeg = false;
    this.trappedTime = 0;
    this.checkpointIndex = 0;
    this.discoveredRunes.clear();
    this.guides.reset();
    this.slowed = false;
    this.defeatReason = 'damage';
    this.maxHealth=this.heroStats.maxHealth;this.usedSupplies.clear();this.supportAlly=null;
    this.health = this.maxHealth;
    this.hurtFlash=0;this.incomingHits=[];this.burn=newBurn();
    this.invulnerability = this.attackCooldown = this.attackFlash = this.dodgeCooldown = this.dodgeTime = 0;this.assassinDeathAge=-1;this.recoil.distance=0;this.droppedDarts=[];this.phantomAim=null;
    this.combatHits = [];
    this.summonEffects = []; this.vfx = []; this.exitTravelRemaining = 0; this.finalGateCrossed = false; this.exitOpenedAt = null;
    this.boss = null;   // level 6: the Guardian forms from the crystals (updateFrostPrelude); level 13: from the slimes
    this.pillarClocks = newPillarClocks(); this.frostSlimes = 0; this.frostPreludeWait = 0; this.pillarsSummoned = false;
    this.demonPreludeWait = 0;
    this.demonRevealed = false;
    if(this.currentLevel.id===13)loadDemonSprites();
    this.bossIntroduction = !!this.boss;
    this.enemies=createEnemies(this.currentLevel);
    // Snow Hunt: an empty arena with no clock; the run spawns the waves (logic/snowHunt.ts).
    this.hunt=this.isSnowHunt?new SnowHunt(this.characterClass as HuntHero):null;this.huntResult=null;
    this.huntShots=[];this.huntBells=[];this.huntOrbitHits.clear();this.huntTimers={candy:0,bell:2,whirl:3,orb:2,darts:2,attacks:0};
    if(this.hunt){this.huntBonusHp=0;this.huntBonusMp=0;this.mana.reset();this.enemies=[];this.legTimeRemaining=null;this.maxHealth=this.huntMaxHealth();this.health=this.maxHealth;this.huntLast={attack:0,skill:0,dodge:0};}
    if(this.currentLevel.id===13)this.enemies.push(...createCaveSlimes());
    this.magicShots = [];
    this.combo?.cancel(); this.comboShots = []; this.comboFx = []; this.damageTexts = []; this.runePulses = []; this.runeCueCooldown.clear(); this.lunge.time = 0; this.hitFeel.reset(); this.pfx = []; this.rage.reset(); this.delayedHits = []; this.ultBeam = null; this.timeStop = 0;
    preloadComboSprites(this.characterClass); preloadPfx(['hit-spark', 'crit-hit', 'shield-block', ...(this.characterClass === 'mage' ? ['icicle-fall', 'spell-charge', 'arcane-beam', 'time-stop'] as const : [])]);
    if(this.currentLevel.id===6){   // after this.pfx is cleared, so their snowflake bursts play as the level opens
      preloadPfx(['ice-crystal','snowflake-burst','ice-shatter']);
      for(const pillar of createBoss().pillars)this.enemies.push(this.newFrostCrystal(pillar,false));
    }
    this.frostZones=[];this.frostSlow=0;this.cursorTarget=null; this.lightCircle = null; this.overdrive = 0;
    this.skillDrop = null; this.skillDropTimer = 5;
    this.stoneShield = this.armorShield = this.hasteTime = this.fireBurnTime = this.fireBurnTick = 0;
    this.combatFlash = null;
    this.skillCooldown = 0;this.mana.reset();
    this.lastRating = null;
    this.bossDeathElapsed = 0;
    this.bossStepDistance = 0;
    this.bossDeathPending = false;
    this.lastReward = null;this.lastRuneReward=null;this.activeEchoRunes.clear();
    this.spentRuneSlots.clear();
  }

  private beginLevel() {
    this.carriedItems = Array.from({length: ITEM_LOADOUT_LIMIT}, (_, slot) => this.campaign.itemLoadout[slot] ?? null);
    this.screen = 'playing';
    document.body.dataset.state = 'playing';
    this.showBanner(`Bắt đầu lại ${this.currentLevel.name}`);
    if(this.isTraining){this.showBanner(this.language==='vi'?'Bãi tập (dev) · Hình nộm không chết, không đánh trả · Cổng ra để về trại':'Training ground (dev) · Dummies never die or fight back · Exit portal returns to camp',6);this.voiceLevelStart();this.notifyHUD();return;}
    if(this.hunt)this.showBanner(this.language==='vi'?'Săn quái đêm Noel · Trụ càng lâu, thưởng càng nhiều':'Snow Hunt · The longer you last, the more you earn',5);
    else if(this.currentLevel.id===13)this.showBanner(this.language==='vi'?'Hang Tâm Hỏa':'Ember Cave',3);
    else if(this.currentLevel.id===6)this.showBanner(this.language==='vi'?`Pha Lê Băng thấy bạn khắp bản đồ · Đập vỡ ${FROST_PRELUDE_KILLS} con!`:`Frost Crystals see you anywhere · Shatter ${FROST_PRELUDE_KILLS} of them!`,5);
    else if(this.currentLevel.id>=7)this.showBanner(translate(this.currentLevel.description,this.language),8);
    else if(this.isPracticeGround)this.showBanner(this.language==='vi'?'Bãi tập · Đi qua từng trạm, làm theo gợi ý trên đầu nhân vật':'Practice ground · Walk through each station and follow the hint over your hero',6);
    else if(this.currentLevel.id<=5)this.showBanner(this.language==='vi'?PUZZLE_HINTS[this.currentLevel.id-1]:this.currentLevel.description,6);
    if(this.missionBriefingEnabled){
      this.missionBriefing=true;this.screen='paused';document.body.dataset.state='paused';this.heldKeys.clear();
    }else this.voiceLevelStart();
    // "New here": queue a card for each mechanic this level brings that the player has not met yet.
    if(this.tutorialEnabled&&!this.isPracticeGround&&!this.isTraining)
      for(const topic of levelMechanicTopics(this.currentLevel,this.enemies.some(e=>e.kind!=='dummy')))this.guides.offer(topic);
    this.practiceLast={x:this.player.x,y:this.player.y,attack:this.attackCooldown,skill:this.skillCooldown,dodge:this.dodgeTime};
    this.notifyHUD();
  }

  /** Opening line for a level: the boss taunts in the arena; heroes speak on first entry only. */
  private voiceLevelStart() {
    voice.stopAll();
    void voice.preload(this.voiceRole);
    if(this.currentLevel.id===13){voice.say(this.voiceRole,'combatStart',{delay:1});return;}
    if (this.boss) {
      // The Guardian laughs at the intruders, then the hero answers with a battle cry.
      void voice.preload('guardian');
      voice.say('guardian', 'intro', { delay: 0.6 });
      voice.say(this.voiceRole, 'combatStart', { delay: 4.4 });
    } else if (this.lastVoicedLevel !== this.currentLevel.id) voice.say(this.voiceRole, 'dialogue', { delay: 0.5 });
    this.lastVoicedLevel = this.currentLevel.id;
    this.idleTime = 0; this.lastBossPhase = 1; this.lastBossMode = ''; this.bossLowVoiced = false; this.pendingUltimate = null;
  }

  public nextLevel() {
    if(this.campaign.pendingRuneChoices.length)return;
    const next = this.currentLevelIdx + 1;
    if (this.canSelectLevel(next)) {
      this.enterLevel(next, () => {
        this.showBanner(`${this.currentLevel.name}: ${translate(this.currentLevel.subtitle,this.language)}`);
        this.notifyHUD();
      });
    } else {
      // Return to the map without erasing progress at the end of the local chapter.
      this.goToLobby();
    }
  }

  public canSelectLevel(idx: number) {
    if (!Number.isInteger(idx) || idx < 0 || idx >= LEVELS.length) return false;
    if (this.devUnlocked) return true;
    if (idx < 6) return this.campaign.bossDefeated || idx <= this.campaign.unlockedLevel;
    return this.campaign.bossDefeated && (idx === 6 || this.campaign.completed.includes(idx));
  }

  public selectLevel(idx: number) {
    if(this.campaign.pendingRuneChoices.length){this.goToLobby();return;}
    if (this.canSelectLevel(idx)) this.enterLevel(idx);
  }

  /** The dev-only training ground (logic/training.ts). Does nothing outside dev mode. */
  public enterTraining() {
    if (!this.devUnlocked || this.campaign.pendingRuneChoices.length) return;
    this.enterLevel(TRAINING_IDX);
  }

  public goToTitle() { this.goToLobby(); }

  private devAudioPresses = 0;
  public toggleAudio() {
    sounds.toggleMute();
    if (!this.devUnlocked && ++this.devAudioPresses >= 5) {
      this.devAudioPresses = 0;
      this.unlockDevMode();
    }
    this.saveSettings(); this.notifyHUD();
  }
  public setVolume(value: number) { sounds.setVolume(value); this.saveSettings(); this.notifyHUD(); }
  public setVoiceVolume(value: number) { sounds.setVoiceVolume(value); this.saveSettings(); this.notifyHUD(); }
  public setEffectsVolume(value: number) { sounds.setEffectsVolume(value); this.saveSettings(); this.notifyHUD(); }
  public setMusicVolume(value: number) { sounds.setMusicVolume(value); this.saveSettings(); this.notifyHUD(); }
  public setReducedMotion(value: boolean) {
    this.reducedMotion = value;
    if (typeof document !== 'undefined') document.body.classList.toggle('reduced-motion', value);
    this.saveSettings(); this.notifyHUD();
  }
  public setShowHints(value: boolean) { this.showHints = value; this.saveSettings(); this.notifyHUD(); }
  public setLanguage(value: Language) { this.language = value; setCurrentLanguage(value); voice.lang = value; if (typeof document !== 'undefined') document.title = 'SECOND ME — Vọng Ảnh'; this.saveSettings(); this.notifyHUD(); }

  public unlockDevMode() {
    this.devUnlocked = true;
    this.saveSettings();
    this.showBanner(this.language==='vi'?'DEV · Đã bật công cụ test trong Cài đặt':'DEV · Test tools enabled in Settings');
    this.notifyHUD();
  }

  public grantDevResources() {
    if(!this.devUnlocked)return false;
    this.campaign.mechanicalOwned = true;
    this.campaign.coins = 99999;
    this.campaign.chestKeys = 99999;
    this.campaign.whiteCrystals = 99999;
    this.campaign.mysticCrystals = 99999;
    this.campaign.devShopStockMigrated = true;
    for(const item of SHOP_ITEMS){
      if(item.id==='time')this.campaign.timeItems=item.cap;
      else if(item.id==='ring')this.campaign.limitRings=item.cap;
      else this.campaign.supplies[item.id]=item.cap;
    }
    this.campaign.aidUnlocked=true;
    this.campaign.ownedOutfits=SHOP_OUTFITS.map(outfit=>outfit.id);
    this.campaign.ownedWeapons=cleanOwnedWeapons(WEAPONS.map(w=>w.id));
    for(const rune of ECHO_RUNES)this.campaign.echoRunes[rune.id]=RUNE_STOCK_MAX;
    // Keep the developer's selected build, filling only unused slots.
    for(const rune of ECHO_RUNES){
      if(this.campaign.runeLoadout.length>=4)break;
      if(!this.campaign.runeLoadout.includes(rune.id))this.campaign.runeLoadout.push(rune.id);
    }
    this.campaign.save();
    this.showBanner(this.language==='vi'?'DEV · Đã nạp tài nguyên và mở toàn bộ trang bị':'DEV · Resources refilled and all gear unlocked');
    this.notifyHUD();
    return true;
  }

  public buyOutfit(id:ShopOutfitId){
    if(this.screen!=='shop')return false;
    const bought=this.campaign.buyOutfit(id);if(bought){sounds.playFeedback('purchase');this.notifyHUD();}return bought;
  }
  public buySupply(id:SupplyId){return this.buyShopItem(id);}
  public buyShopItem(id:ShopItemId,quantity=1){
    if(this.screen!=='shop')return false;
    const bought=this.campaign.buyShopItem(id,quantity);if(bought){sounds.playFeedback('purchase');this.notifyHUD();}return bought;
  }
  public canUseSupply(id:SupplyId){
    if(this.orientationBlocked||this.runeEditing||this.carriedSlot(id)<0)return false;
    if(id==='revive')return this.screen==='defeat'&&this.defeatReason==='damage'&&!this.usedSupplies.has(id)&&this.campaign.supplies.revive>0;
    if(!this.canUseCombatItems())return false;
    if(id==='chances')return false; // passive, consumed only when an automatic revival starts
    if(this.campaign.supplies[id]<=0)return false;
    if(id==='manaSmall'||id==='manaLarge')return this.mana.value<this.mana.max;
    if(id==='aid')return this.campaign.aidUnlocked&&!this.usedSupplies.has(id)&&!this.supportAlly;
    return this.health<this.maxHealth;
  }
  public useSupply(id: SupplyId, slot = this.carriedSlot(id)) {
    if(this.carriedItems[slot]?.id !== id || !this.canUseSupply(id))return false;
    this.spendCarriedItem(slot);
    this.campaign.supplies[id]--;
    if(id==='healSmall'||id==='healLarge'){
      this.health=Math.min(this.maxHealth,this.health+(id==='healSmall'?10:50));
      this.renderer.emitMagic('sparkle',this.player.x,this.player.y,40);
    }else if(id==='manaSmall'||id==='manaLarge'){
      this.mana.value=Math.min(this.mana.max,this.mana.value+(id==='manaSmall'?15:55));
      this.renderer.emitMagic('sparkle',this.player.x,this.player.y,40);
    }else if(id==='revive'){
      this.usedSupplies.add(id);this.reviveAt(this.currentLevel.playerSpawn.x,this.currentLevel.playerSpawn.y);
    }else if(id==='aid'){
      this.usedSupplies.add(id);
      this.supportAlly={x:this.player.x,y:this.player.y,hp:15,hero:this.characterClass==='mage'?'swordsman':'mage',direction:this.player.direction,isMoving:false,cooldown:.3,attackFlash:0};
      this.renderer.emitMagic('sparkle',this.player.x,this.player.y,60);
    }
    sounds.playFeedback('item');this.campaign.save();this.notifyHUD();return true;
  }
  private reviveAt(x:number,y:number){
    this.player.x=x;this.player.y=y;this.player.isMoving=false;this.health=this.maxHealth;
    this.screen='playing';this.heldKeys.clear();this.invulnerability=2;this.hurtFlash=0;
    if(typeof document!=='undefined')document.body.dataset.state='playing';
    this.renderer.emitMagic('sparkle',x,y,70);
  }
  private autoRevive(){
    const slot = this.carriedSlot('chances');
    if(slot<0||this.usedSupplies.has('chances'))return false;
    if(this.campaign.chanceCharges===0){if(this.campaign.supplies.chances<=0)return false;this.campaign.supplies.chances--;this.campaign.chanceCharges=3;}
    this.maxHealth=this.heroStats.maxHealth-(3-this.campaign.chanceCharges)*10;
    this.campaign.chanceCharges--;this.usedSupplies.add('chances');
    this.spendCarriedItem(slot);
    this.reviveAt(this.player.x,this.player.y);this.campaign.save();
    this.showBanner(this.language==='vi'?`3 cơ hội · Đã hồi sinh · ${this.campaign.chanceCharges} lượt còn lại`:`Three chances · Revived · ${this.campaign.chanceCharges} charges left`);
    return true;
  }
  private hitSupport(damage:number){if(!this.supportAlly)return;this.supportAlly.hp=Math.max(0,this.supportAlly.hp-damage);if(this.supportAlly.hp===0)this.supportAlly=null;this.notifyHUD();}
  private updateSupport(dt:number){
    const ally=this.supportAlly;if(!ally)return;
    ally.cooldown=Math.max(0,ally.cooldown-dt);ally.attackFlash=Math.max(0,ally.attackFlash-dt);
    const targets=[...this.enemies.filter(e=>e.hp>0),...(this.boss&&this.boss.hp>0?[...this.boss.pillars.filter(p=>p.hp>0),...(this.boss.armor===0?[this.boss]:[])]:[])];
    const target=targets.sort((a,b)=>Math.hypot(a.x-ally.x,a.y-ally.y)-Math.hypot(b.x-ally.x,b.y-ally.y))[0];
    const destination=target??this.player,walls=getActiveObstacles(this.currentLevel.walls,this.currentLevel.doors);
    const distance=Math.hypot(destination.x-ally.x,destination.y-ally.y),reach=ally.hero==='mage'?140:55;
    if(target&&distance<=reach&&!walls.some(w=>segmentWall(ally,target,w)!==null)){
      ally.isMoving=false;
      if(ally.cooldown<=0){ally.cooldown=.9;ally.attackFlash=.25;ally.target={x:target.x,y:target.y};this.damageCombatTarget(target.x,target.y,10,32,ally);}
    }else if(distance>(target?35:75)){
      const point=enemyWaypoint(ally,destination,walls,dt),dx=point.x-ally.x,dy=point.y-ally.y,len=Math.hypot(dx,dy),step=Math.min(len,115*dt);
      if(len>0){const next=resolveMovement(ally.x,ally.y,ally.x+dx/len*step,ally.y+dy/len*step,24,24,walls);ally.isMoving=Math.hypot(next.x-ally.x,next.y-ally.y)>.01;ally.x=next.x;ally.y=next.y;ally.direction=Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up';}
    }else ally.isMoving=false;
  }

  private finishBossHit() {
    if (!this.boss || this.bossDeathPending) return;
    this.renderer.emitMagic('sparkle', this.boss.x, this.boss.y, 80);
    if (this.boss.hp <= 0) {
      this.campaign.recordHeroClear(this.characterClass,this.currentLevel.id);
      this.lastRating = this.campaign.completeLevel(this.currentLevel.id, this.elapsedLevelTime);
      if(this.boss.kind==='demon') {
        this.campaign.award(13);
        try {
          const key = 'secondme.demonDefeatedForms';
          const forms: string[] = JSON.parse(localStorage.getItem(key) ?? '[]');
          const elem = this.boss.demon?.activeElement ?? 'magma';
          if (!forms.includes(elem)) {
            forms.push(elem);
            localStorage.setItem(key, JSON.stringify(forms));
          }
        } catch {}
      } else this.campaign.bossDefeated = true;
      this.campaign.save();
      this.bossDeathPending = true;
      if (this.boss.demon) this.boss.demon.zones=[];
      this.boss.iceRays=[];this.boss.projectiles=[];this.frostSlow=0;this.frostZones=[];
      this.bossDeathElapsed = 0;
      this.heldKeys.clear();
      sounds.playGuardianDefeat();
      if(this.boss.kind!=='demon')voice.say('guardian', 'defeat');
      voice.say(this.voiceRole, 'victory', { delay: 2.4 });
    } else if(this.boss.kind!=='demon')voice.say('guardian', 'damage', { chance: 0.25, cooldown: 7 });
    this.notifyHUD();
  }

  private combatAim() {
    const enemy=this.enemies.filter(e=>e.hp>0&&Math.hypot(e.x-this.player.x,e.y-this.player.y)<450&&!getActiveObstacles(this.currentLevel.walls,this.currentLevel.doors).some(w=>segmentWall(this.player,e,w,0)!==null)).sort((a,b)=>Math.hypot(a.x-this.player.x,a.y-this.player.y)-Math.hypot(b.x-this.player.x,b.y-this.player.y))[0];
    if(enemy)return {x:enemy.x,y:enemy.y};
    const pillar = this.boss?.pillars.filter(p=>p.hp>0).sort((a,b)=>Math.hypot(a.x-this.player.x,a.y-this.player.y)-Math.hypot(b.x-this.player.x,b.y-this.player.y))[0];
    return pillar ? {x:pillar.x,y:pillar.y} : this.boss ? {x:this.boss.x,y:this.boss.y} : null;
  }

  private damageCombatTarget(x:number,y:number,amount:number,radius=65,source:{x:number;y:number}=this.player) {
    const enemy=this.enemies.filter(e=>e.hp>0&&Math.hypot(e.x-x,e.y-y)<=radius).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
    if(enemy) return this.strike(enemy, amount, false, source);
    if (!this.boss || this.bossDeathPending || this.boss.hp<=0) return false;
    const pillar=this.boss.pillars.find(p=>p.hp>0 && Math.hypot(p.x-x,p.y-y)<=radius);
    if(pillar) return this.strike(pillar, amount, false, source);
    if(Math.hypot(this.boss.x-x,this.boss.y-y) > (this.boss.kind === 'demon' ? radius + 38 : radius)) return false;
    return this.strike(this.boss, amount, false, source);
  }

  /**
   * The game's one damage rule, for every hit: Light Sanctuary adds 20%; an enemy or a pillar
   * takes the damage, the boss takes it only once every pillar is down. Shows the damage number.
   */
  private strike(target: CombatTarget, amount: number, heavy = false, source:{x:number;y:number}=this.player): boolean {
    if (source === this.player) amount *= 1 + this.heroStats.attackBonus / 100;
    // The swordsman is fire-aligned: double damage to the Frost Guardian, its pillars and ice enemies (Frost Crystals, ice slimes).
    const sourceClass = source === this.player ? this.characterClass : (source as {characterClass?: CharacterClass}).characterClass;
    if (sourceClass === 'swordsman' && ((target as Enemy).slimeHue === PILLAR_SUMMON.HUE || (this.boss && this.boss.kind !== 'demon' && (target === this.boss || this.boss.pillars.includes(target as BossState['pillars'][number]))))) amount *= 2;
    if (this.enemies.includes(target as Enemy)) {
      const enemy = target as Enemy;
      if (enemy.hp <= 0) return false;
      if(this.lightCircle&&Math.hypot(source.x-this.lightCircle.x,source.y-this.lightCircle.y)<=58)amount*=1.2;
      if (enemy.kind === 'dummy') {
        // Training dummy: shows the full hit, refills instead of dying, no rewards.
        amount = damagePoints(amount);
        enemy.hp -= amount; if (enemy.hp <= 0) enemy.hp = enemy.maxHp;
        enemy.hitFlash = .18; enemy.timer = 0;
        this.training.record(this.elapsedLevelTime, amount);
        this.combatHits.push({x:enemy.x,y:enemy.y-46,damage:Math.round(amount*10)/10,life:.7,broken:heavy});this.combatHits=this.combatHits.slice(-24);
        this.renderer.emitMagic('sparkle',enemy.x,enemy.y-20,heavy?48:24);sounds.playIceHit(false);
        return true;
      }
      const huntHero=this.hunt&&source===this.player;
      if(huntHero){
        const run=this.hunt!;
        amount*=run.damageMul*(1+.05*run.stack('echoResonance')*this.echoes.length);
        if(run.has('fury')&&this.health<this.maxHealth*.3)amount*=1.4;
        if(run.stack('finisher')&&enemy.hp<=enemy.maxHp*.3)amount*=1+.3*run.stack('finisher');
        if(Math.random()<run.critChance){amount*=2;this.addDamageText(enemy.x,enemy.y-50,0,true,this.language==='vi'?'CHÍ MẠNG':'CRIT');}
      }
      const result=applyDamage(enemy.hp,amount);const dealt=result.dealt;enemy.hp=result.hp;enemy.hitFlash=.18;
      if(huntHero&&dealt>0){
        const run=this.hunt!;
        if(run.lifesteal)this.health=Math.min(this.maxHealth,this.health+run.lifesteal);
        if(run.has('splash'))for(const other of this.enemies.filter(o=>o!==enemy&&o.hp>0&&o.kind!=='dummy'&&Math.hypot(o.x-enemy.x,o.y-enemy.y)<=70).slice(0,2))this.strike(other,dealt*.4*run.stack('splash'),false,{x:enemy.x,y:enemy.y});
      }
      this.combatHits.push({x:enemy.x,y:enemy.y-30,damage:Math.round(dealt*10)/10,life:.7,broken:enemy.hp===0});this.combatHits=this.combatHits.slice(-24);
      this.renderer.emitMagic('sparkle',enemy.x,enemy.y,heavy?48:24);sounds.playIceHit(false);
      if(enemy.hp===0){
        enemy.deathAge=0;
        if(enemy.id.startsWith('frost-crystal-'))this.spawnPfx('ice-shatter',enemy.x-20,enemy.y+4,{scale:.5,mirror:this.player.x>enemy.x});
        const budget=puzzleBalance(this.currentLevel.id).legSeconds;
        const timeBonus=this.legTimeRemaining===null?0:Math.min(ENEMY_TIME_BONUS,Math.max(0,budget-this.legTimeRemaining));
        if(this.legTimeRemaining!==null)this.legTimeRemaining+=timeBonus;
        this.echoCharges=Math.min(this.echoLimit-(this.echoFreeSummon?1:0),this.echoCharges+1);
        const label=this.language==='vi'?'Hạ quái · +1 lượt Echo':'Enemy defeated · +1 Echo charge';
        if(this.hunt)this.hunt.onKill(enemy.x,enemy.y,enemy.id.startsWith('hunt-boss-')?'boss':enemy.id.startsWith('hunt-elite-')?'elite':'normal');
        else this.showBanner(timeBonus>0?`${label} · +${Number(timeBonus.toFixed(1))}s`:label);
      }
      this.notifyHUD();return true;
    }
    if (!this.boss || this.bossDeathPending || this.boss.hp<=0) return false;
    if(this.lightCircle&&Math.hypot(source.x-this.lightCircle.x,source.y-this.lightCircle.y)<=58) amount *= 1.2;
    if(target !== this.boss) {
      const pillar = target as BossState['pillars'][number];
      const result=applyDamage(pillar.hp,amount);const dealt=result.dealt;
      pillar.hp=result.hp;
      pillar.hitFlash = .2;
      this.combatHits.push({ x: pillar.x, y: pillar.y - 20, damage: dealt, life: .7, broken: pillar.hp === 0 });
      this.combatHits = this.combatHits.slice(-24);
      sounds.playIceHit(pillar.hp === 0);
      this.boss.armor=this.boss.pillars.filter(p=>p.hp>0).length*25;
      this.renderer.emitMagic('sparkle',pillar.x,pillar.y,65);
      if(pillar.hp===0) {
        pillar.destroyedAge = 0;
        if (this.boss.armor === 0) {
          sounds.playGuardianShield(false);
          this.boss.shieldBreak = 1;
          this.boss.mode = 'recover'; this.boss.timer = 1.8;
          this.boss.burstCooldown = Math.max(2, this.boss.burstCooldown);
          this.boss.burstRemaining = 0; this.boss.iceRays = []; this.boss.projectiles = [];
        }
        this.echoCharges=Math.min(this.echoLimit-(this.echoFreeSummon?1:0),this.echoCharges+1);
        voice.say(this.voiceRole, 'kill');
        if(this.boss.armor===0) voice.say('guardian', 'event', { id: 'armor', delay: 1.2 });
      }
      if(pillar.hp===0)this.showBanner(this.boss.armor===0
        ? (this.language==='vi'?'Bốn trụ đã bị phá · Boss mất giáp!':'All four pillars destroyed · Boss armor broken!')
        : (this.language==='vi'?`Đã phá trụ · Còn ${this.boss.armor/25} trụ`:`Pillar destroyed · ${this.boss.armor/25} remaining`));
      this.notifyHUD(); return true;
    }
    if(this.boss.pillars.some(p=>p.hp>0)) {
      this.renderer.emitMagic('sparkle',this.boss.x,this.boss.y,35);
      this.addDamageText(this.boss.x, this.boss.y - 60, 0, false, this.language==='vi'?'MIỄN':'IMMUNE');
      if (!this.pfx.some(f => f.name === 'shield-block' && f.age < .3)) {
        sounds.playGuardianShieldBlock();
        this.spawnPfx('shield-block',this.boss.x,this.boss.y+47,{mirror:source.x<this.boss.x,scale:1.5});
      }
      return false;
    }
    amount*=source===this.player?(this.boss.mode==='recover'?1.35:1):.5;
    if (this.boss.kind === 'demon' && this.boss.demon) {
      if (this.boss.demon.stunned > 0) {
        amount *= 2.5;
      } else if (this.boss.demon.heatShield > 0) {
        amount *= 0.5;
        this.addDamageText(this.boss.x, this.boss.y - 60, Math.max(1, Math.round(amount)), false, this.language === 'vi' ? 'KHÁNG HỎA' : 'HEAT SHIELD');
      }
    }
    // Its health comes in quarters: a hit can take it down to the bottom of this one at most,
    // where the shield comes back up and the four pillars rise again (except in the last).
    const floor=this.boss.kind==='demon'?0:bossShieldFloor(this.boss);
    const result=applyDamage(this.boss.hp,amount);
    const shielded=floor>0&&result.hp<=floor;
    const dealt=shielded?damagePoints(this.boss.hp-floor):result.dealt;
    this.boss.hp=shielded?floor:result.hp;
    this.combatHits.push({ x: this.boss.x, y: this.boss.y - 35, damage: dealt, life: .7, broken: shielded });
    this.combatHits = this.combatHits.slice(-24);
    if (!shielded && this.boss.hp > 0 && this.boss.hitFlash <= .06) sounds.playGuardianBodyHit();
    this.boss.hitFlash=.18;if(this.boss.demon)this.boss.demon.hurtTime=.2;
    if(shielded) {
      raiseBossShield(this.boss);
      sounds.playGuardianShield(true);
      this.fireBurnTime=0;
      this.renderer.emitMagic('sparkle',this.boss.x,this.boss.y,90);
      for(const pillar of this.boss.pillars)this.renderer.emitMagic('sparkle',pillar.x,pillar.y,50);
      const left=BOSS_SEGMENTS-bossSegment(this.boss)+1;
      this.showBanner(this.language==='vi'?`Boss mất 25% máu · Khiên bật lại, bốn trụ hồi sinh · Boss ra chiêu dồn dập hơn · Còn ${left} đoạn máu`:`Guardian lost 25% health · Shield restored, four pillars rise again · It attacks faster · ${left} bars left`);
      this.notifyHUD(); return true;
    }
    this.finishBossHit(); return true;
  }

  private addDamageText(x: number, y: number, amount: number, heavy: boolean, label?: string, color?: string) {
    const max = heavy ? 1.1 : color ? 1.2 : 0.8;
    // Hits that land together (Aeris's orbs, a combo) would print their numbers on top of each other:
    // each new number starts one line above any fresh number still sitting at the same spot.
    if (!color) {
      const fresh = this.damageTexts.filter(t => !t.color && t.max - t.life < 0.45 && Math.abs(t.x - x) < 30 && t.y <= y + 4 && t.y > y - 80);
      y -= fresh.length * 17;
    }
    this.damageTexts.push({ x: x + (Math.random() - 0.5) * 14, y, text: label ?? String(Math.round(amount)), life: max, max, heavy, blocked: !!label && !color, color });
    if (this.damageTexts.length > 24) this.damageTexts.shift();
  }

  /** A rune taking effect on one Echo: a coloured callout above it, at most once per `every` seconds per Echo and rune. */
  private runeCue(id: EchoRuneId, echo: { x: number; y: number; colorSlot?: number }, text?: string, every = 1.2) {
    const key = `${id}:${echo.colorSlot ?? 0}`;
    if ((this.runeCueCooldown.get(key) ?? 0) > 0) return;
    this.runeCueCooldown.set(key, every);
    const rune = ECHO_RUNES.find(r => r.id === id)!;
    this.addRuneText(echo.x, echo.y - 58, `${rune.glyph} ${text ?? RUNE_CUE[id][this.language === 'vi' ? 'vi' : 'en']}`, rune.color);
  }

  /** Coloured rune text, stacked above any rune text still showing at the same spot so several callouts never overlap. */
  private addRuneText(x: number, y: number, text: string, color: string) {
    const stacked = this.damageTexts.filter(t => t.color && Math.abs(t.x - x) < 40 && t.y <= y + 2 && t.y > y - 120).length;
    this.addDamageText(x, y - stacked * 20, 0, false, text, color);
    this.damageTexts[this.damageTexts.length - 1].x = x;
  }

  /** Living targets with their hit radius: enemies, then the boss's pillars and the boss. */
  private combatTargets(): { t: CombatTarget; r: number }[] {
    const list: { t: CombatTarget; r: number }[] = this.enemies.filter(e => e.hp > 0).map(t => ({ t, r: ENEMY_R }));
    if (this.boss && !this.bossDeathPending && this.boss.hp > 0) {
      for (const p of this.boss.pillars) if (p.hp > 0) list.push({ t: p, r: PILLAR_R });
      list.push({ t: this.boss, r: this.boss.kind === 'demon' ? 82 : BOSS_R });
    }
    return list;
  }

  /**
   * Strikes every target whose hit circle overlaps (x, y, radius) and that no wall hides from
   * the hero, nearest first, at most `max` of them, each at most once per hit (`group` holds
   * those already struck).
   */
  /** A combo hit that landed: hold the fight a moment, push a living enemy back (not the dummy, not the boss). */
  private landHit(t: CombatTarget, from: { x: number; y: number }, heavy: boolean) {
    this.hitFeel.land(heavy);
    if(this.characterClass==='assassin')this.hitFeel.stop=heavy?.055:.02;
    this.rage.gain(heavy ? RAGE.HEAVY : RAGE.HIT);
    // The spark flies along the blow from the near side of the target; the critical burst stands on its ground.
    const a = Math.atan2(t.y - from.y, t.x - from.x);
    if (heavy) this.spawnPfx('crit-hit', t.x, t.y + 22, { mirror: from.x > t.x, scale: .8 });
    else this.spawnPfx('hit-spark', t.x - Math.cos(a) * 14, t.y - 14 - Math.sin(a) * 10, { angle: a, scale: .75 });
    const enemy = this.enemies.find(e => e === t);
    if (enemy && enemy.hp > 0 && enemy.kind !== 'dummy') knockBack(enemy, from, heavy);
  }

  public spawnPfx(name: PfxName, x: number, y: number, o: Partial<Omit<PfxShot, 'name' | 'x' | 'y'>> = {}) {
    this.pfx.push({ name, x, y, age: 0, ...o });
    if (this.pfx.length > 40) this.pfx.shift();
  }

  private damageArea(x: number, y: number, radius: number, amount: number, group: Set<object>, max: number, heavy = false) {
    const walls = getActiveObstacles(this.currentLevel.walls, this.currentLevel.doors);
    const near = this.combatTargets()
      .map(({ t, r }) => ({ t, r, d: Math.hypot(t.x - x, t.y - y) }))
      .filter(({ t, r, d }) => d <= radius + r && !walls.some(w => segmentWall(this.player, t, w) !== null));
    near.sort((a, b) => a.d - b.d);
    let hits = 0;
    for (const { t } of near) {
      if (hits >= max) break;
      if (group.has(t)) continue;
      group.add(t);
      if (this.strike(t, amount, heavy)) this.landHit(t, this.player, heavy);
      this.renderer.emitMagic('sparkle', t.x, t.y, heavy ? 70 : 40);
      hits++;
    }
    return hits;
  }

  private updateMagicShots(dt:number) {
    const walls=getActiveObstacles(this.currentLevel.walls,this.currentLevel.doors);
    this.magicShots=this.magicShots.filter(shot=>{
      const duration=shot.duration??.3, before=Math.min(1,shot.age/duration);
      shot.age+=dt;const after=Math.min(1,shot.age/duration);
      const point=(t:number)=>({x:shot.x+(shot.targetX-shot.x)*t,y:shot.y+(shot.targetY-shot.y)*t});
      const a=point(before),b=point(after);
      let first=Infinity;
      for(const wall of walls){const t=segmentWall(a,b,wall);if(t!==null)first=Math.min(first,t);}
      let hit:{x:number;y:number}|undefined;
      for(const target of [...this.enemies.filter(e=>e.hp>0),...(this.boss?[...this.boss.pillars.filter(p=>p.hp>0),this.boss]:[])]) {
        const t=segmentCircle(a,b,target,target===this.boss?40:26);
        if(t!==null&&t<first){first=t;hit=target;}
      }
      if(hit)this.damageCombatTarget(hit.x,hit.y,shot.skill?40:15,10);
      return first===Infinity&&shot.age<duration;
    });
  }

  private spawnCombatSkill() {
    if((!this.boss&&!this.isTraining)||this.skillDrop)return;
    const skills=CLASS_SKILLS[this.characterClass];
    const kind=skills[Math.floor(Math.random()*skills.length)];
    const angle=Math.random()*Math.PI*2;
    const x=Math.max(80,Math.min(1200,this.player.x+Math.cos(angle)*105));
    const y=Math.max(85,Math.min(630,this.player.y+Math.sin(angle)*105));
    this.skillDrop={kind,x,y,fall:0};
    const info=SKILL_PICKUPS[kind];
    this.showBanner(this.language==='vi'?`${info.vi} · ${info.effectVi} · Đến gần để nhặt`:`${info.en} · ${info.effectEn} · Walk over to collect`);
  }

  private collectCombatSkill(kind:CombatSkill) {
    const aim=this.combatAim();
    const names:Record<CombatSkill,[string,string]>={
      fire:['Fire bolt: 35 damage + burn','Đạn lửa: 35 sát thương + đốt'],
      lightning:['Lightning: 50 damage','Tia sét: 50 sát thương'],
      stone:['Stone shield: absorb 40 damage','Khiên đá: hấp thụ 40 sát thương'],
      haste:['Haste: attack twice as fast for 6s','Tăng tốc chém gấp đôi trong 6 giây'],
      armor:['Armor: absorb 20 damage','Giáp: hấp thụ 20 sát thương'],
      wave:['Close-range sword burst: 55 damage','Kiếm quang cận chiến: 55 sát thương'],
    };
    this.showBanner(names[kind][this.language==='vi'?1:0],3);
    this.combatFlash={x:this.player.x,y:this.player.y,kind,time:.65};
    if(kind==='stone'||kind==='armor')this.startVfx('shieldPickup',true);
    else if(kind!=='haste')this.startVfx('sparkle');
    if(kind==='stone')this.stoneShield=SHIELD.stone;
    else if(kind==='armor')this.armorShield=SHIELD.armor;
    else if(kind==='haste')this.hasteTime=6;
    else if(aim || kind==='wave') {
      if(kind==='lightning' || kind==='wave') {
        // Ultimate: shout the build-up, and release the hit on the skill name.
        const length = voice.lengthOf(this.voiceRole, kind);
        const said = voice.say(this.voiceRole, 'ultimate', { id: kind });
        const hold = said && length ? Math.min(1.6, Math.max(0, length - 0.45)) : 0;
        if(hold > 0) { this.pendingUltimate = { kind, time: hold }; this.combatFlash={x:this.player.x,y:this.player.y,kind,time:hold+.2}; this.notifyHUD(); return; }
      } else voice.say(this.voiceRole, 'skill', { id: kind });
      this.releaseCombatSkill(kind);
      return;
    }
    if(kind==='stone' || kind==='armor' || kind==='haste') voice.say(this.voiceRole, 'skill', { id: kind });
    this.notifyHUD();
  }

  private releaseCombatSkill(kind:CombatSkill) {
    const aim=this.combatAim();
    if(!aim && kind!=='wave') return;
    if(kind==='wave'){
      const facing=this.player.direction;
      const direction=aim??this.cursorTarget??{
        x:this.player.x+(facing==='left'?-1:facing==='right'?1:0),
        y:this.player.y+(facing==='up'?-1:facing==='down'?1:0),
      };
      const angle=Math.atan2(direction.y-this.player.y,direction.x-this.player.x);
      const x=this.player.x+Math.cos(angle)*40,y=this.player.y+Math.sin(angle)*40;
      this.damageArea(x,y,SWORD_WAVE_RANGE-40,55,new Set(),3,true);
      this.combatFlash={x,y,kind,time:.65};
      this.notifyHUD();
      return;
    }
    if(!aim)return;
    const damage=kind==='fire'?35:50;
    if(this.damageCombatTarget(aim.x,aim.y,damage,65) && kind==='fire' && this.boss?.armor===0) { this.fireBurnTime=3; this.fireBurnTick=1; }
    this.combatFlash={x:aim.x,y:aim.y,kind,time:.65};
    this.notifyHUD();
  }

  private comboHero(): ComboHero | null {
    return this.characterClass === 'swordsman' || this.characterClass === 'mage' || this.characterClass === 'assassin' ? this.characterClass : null;
  }

  /** The combo for the current hero (a new one when the hero changes). */
  private comboFor(): Combo | null {
    const hero = this.comboHero();
    if (!hero) { this.combo = null; return null; }
    if (!this.combo || this.combo.hits !== COMBO_HITS[hero]) this.combo = new Combo(COMBO_HITS[hero]);
    return this.combo;
  }

  /** Haste (Kael's pickup) and Overdrive play the combo twice as fast, as they did the old swing. */
  private get comboSpeed() { return this.hasteTime > 0 || this.overdrive > 0 ? 2 : 1; }

  public attack(target?: { x: number; y: number }) {
    if(this.assassinDeathAge>=0)return;
    if(this.orientationBlocked||this.bossIntroduction||this.inventoryOpen||this.runeEditing||this.guides.blocking)return;
    if (this.screen !== 'playing' || (this.bossDeathPending && this.boss?.kind !== 'demon') || this.exitTravelRemaining > 0) return;
    const combo = this.comboFor();
    if (combo) {
      if (this.dodgeTime > 0) return;                   // mid-dodge: no attack
      this.comboAim = target ?? this.combatAim() ?? {
        x: this.player.x + (this.player.direction === 'left' ? -180 : this.player.direction === 'right' ? 180 : 0),
        y: this.player.y + (this.player.direction === 'up' ? -180 : this.player.direction === 'down' ? 180 : 0) };
      const step = combo.press();
      if (step >= 0) this.startComboHit(step);
      this.notifyHUD();
      return;
    }
    if (this.attackCooldown > 0) return;
    this.attackCooldown = this.hasteTime>0 || this.overdrive>0 ? .27 : .55;
    const recordedAim = target ?? this.combatAim() ?? { x: this.player.x + (this.player.direction === 'left' ? -180 : this.player.direction === 'right' ? 180 : 0), y: this.player.y + (this.player.direction === 'up' ? -180 : this.player.direction === 'down' ? 180 : 0) };
    this.attackAngle = Math.atan2(recordedAim.y - this.player.y, recordedAim.x - this.player.x);
    const dx=recordedAim.x-this.player.x,dy=recordedAim.y-this.player.y;
    if(Math.hypot(dx,dy)>1)this.player.direction=Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down');
    this.recorder.recordEvent({kind:'attack',x:this.player.x,y:this.player.y,targetX:recordedAim.x,targetY:recordedAim.y});
    voice.say(this.voiceRole, 'attack');
    if (this.characterClass === 'mage') {
      const origin={x:this.player.x+(this.player.direction==='left'?-20:20),y:this.player.y-24};
      const dx=recordedAim.x-origin.x,dy=recordedAim.y-origin.y,reach=Math.hypot(dx,dy),scale=Math.min(1,450/Math.max(1,reach));
      const targetX=origin.x+dx*scale,targetY=origin.y+dy*scale;
      this.magicShots.push({...origin,targetX,targetY,age:0,skill:false,duration:Math.max(.08,Math.hypot(targetX-origin.x,targetY-origin.y)/900)});
      this.attackFlash=.16;
    } else {
      this.attackFlash = 0.22;
      const candidates=[...this.enemies.filter(e=>e.hp>0),...(this.boss?[...this.boss.pillars.filter(p=>p.hp>0),this.boss]:[])];
      const hit=candidates.filter(p=>{
        const dx=p.x-this.player.x,dy=p.y-this.player.y,distance=Math.hypot(dx,dy);
        const angle=Math.atan2(dy,dx)-this.attackAngle;
        return distance<=112&&Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)))<=Math.PI/2.5;
      }).sort((a,b)=>Math.hypot(a.x-this.player.x,a.y-this.player.y)-Math.hypot(b.x-this.player.x,b.y-this.player.y))[0];
      if(hit&&!getActiveObstacles(this.currentLevel.walls,this.currentLevel.doors).some(w=>segmentWall(this.player,hit,w)!==null))
        this.damageCombatTarget(hit.x,hit.y,this.currentLevel.plates.some(p=>p.isPressed)?24:15,10);
    }
    this.notifyHUD();
  }

  /** A combo hit begins: record it for the Echo, voice it, start Kael's finisher dash. */
  private startComboHit(step: number) {
    const hero = this.comboHero();
    if (!hero) return;
    // Snow Hunt: basic attacks fire on their own. The opening hit is free; each later combo hit costs
    // HUNT_COMBO_MP of its usual MP, taken without pausing regen. Short of MP, the combo quietly starts
    // over from the free hit, so the hero keeps swinging but loses the strong finishers until MP refills.
    if(this.hunt){
      const cost=comboManaCost(hero,step)*HUNT_COMBO_MP;
      if(step>0&&this.mana.value+1e-6<cost){
        this.combo?.cancel();
        const first=this.combo?.press();
        if(first===0)this.startComboHit(0);
        return;
      }
      this.mana.value=Math.max(0,this.mana.value-cost);
    }else{
      if(hero==='assassin' && step===2 && this.mana.value<comboManaCost(hero,2)){
        this.combo?.cancel();
        const first=this.combo?.press();
        if(first===0)this.startComboHit(0);
        return;
      }
      if(!this.spendMana(comboManaCost(hero, step))){this.combo?.cancel();this.attackCooldown=0;return;}
    }
    const hit = COMBO_HITS[hero][step];
    if (hero === 'assassin') {
      this.attackFlash = hitDuration(hit);
      const dx = this.comboAim.x-this.player.x, dy = this.comboAim.y-this.player.y;
      if (Math.hypot(dx,dy)>1) this.player.direction = Math.abs(dx)>Math.abs(dy) ? (dx<0?'left':'right') : (dy<0?'up':'down');
    }
    this.recorder.recordEvent({kind:'attack',x:this.player.x,y:this.player.y,targetX:this.comboAim.x,targetY:this.comboAim.y});
    voice.say(this.voiceRole, 'attack');
    if (hero === 'swordsman' || hero === 'assassin') sounds.playSlash(); else sounds.playSpell();
    this.attackCooldown = hitDuration(hit) / this.comboSpeed;      // the HUD's "recovering" hint
    const dx = this.comboAim.x - this.player.x, dy = this.comboAim.y - this.player.y, d = Math.hypot(dx, dy) || 1;
    if (hero === 'swordsman' && hit.heavy) {
      // Dash over the finisher's dash frames (1-2), toward the target but not into it.
      const reach = Math.min(FINISHER_DASH, Math.max(0, d - 60));
      const t = hit.frameTime * 2;
      this.lunge = { time: t, vx: dx / d * reach / t, vy: dy / d * reach / t };
    }
    if (hero === 'mage' && hit.heavy) this.comboFx.push({ kind: 'charge', x: this.player.x, y: this.player.y + 6, angle: 0, radius: 70, life: hitDuration(hit) * 0.6, max: hitDuration(hit) * 0.6 });
  }

  /** A combo hit's hit frame: the one moment it deals damage. */
  private landComboHit(step: number) {
    const hero = this.comboHero();
    if (!hero) return;
    const hit = COMBO_HITS[hero][step];
    const empowered = hero === 'swordsman' && this.currentLevel.plates.some(p => p.isPressed);
    const baseDamage = comboDamage(hero, step, empowered);
    const stats = this.heroStats;
    // Mastery clears the early trails in one hit. Later encounters use the ordinary damage bonus.
    const earlyTrail = this.currentLevel.id === 1 || this.currentLevel.id === 2;
    const amount = stats.defeatsEarlyEnemies && earlyTrail
      ? Math.max(baseDamage, Math.max(0, ...this.enemies.map(enemy => enemy.maxHp)) / (1 + stats.attackBonus / 100))
      : baseDamage;
    const px = this.player.x, py = this.player.y - 18;             // body centre
    const angle = Math.atan2(this.comboAim.y - py, this.comboAim.x - px);
    const ux = Math.cos(angle), uy = Math.sin(angle);
    const group = new Set<object>();                               // targets this hit has struck
    if (hero === 'swordsman') {
      const sw = KAEL_SWINGS[step];
      const cx = px + ux * sw.reach, cy = py + uy * sw.reach;
      this.damageArea(cx, cy, sw.radius, amount, group, sw.max, !!hit.heavy);
      if (step === 2) this.comboFx.push({ kind: 'spin', x: px, y: py + 8, angle, radius: sw.radius, life: 0.3, max: 0.3 });
      else this.comboFx.push({ kind: 'arc', x: px + ux * 18, y: py + uy * 18, angle, radius: sw.radius * 0.75, life: 0.3, max: 0.3, heavy: hit.heavy, flip: step === 1 });
      if (hit.heavy) { this.comboFx.push({ kind: 'impact', x: cx, y: cy, angle, radius: 46, life: 0.35, max: 0.35 }); sounds.playFinisher(); }
    } else if (hero === 'assassin') {
      // Rank 10 specialty: the finisher throws two darts.
      const count = step === 1 ? 3 : step === 2 && this.heroStats.assassinTwinFinisher ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const off = (i - (count - 1) / 2) * .07;
        const a = angle + off;
        this.comboShots.push({ x: px + ux * 15, y: py + uy * 15, vx: Math.cos(a) * 780, vy: Math.sin(a) * 780,
          life: .52, radius: 5, amount, heavy: step === 2, pierce: false, group: new Set<object>() });
      }
      this.comboFx.push({ kind: 'impact', x: px + ux * 26, y: py + uy * 26, angle, radius: 13, life: .16, max: .16 });
      if (step === 2) {
        const reach = 15 + 780 * .52;
        const aimDistance = Math.hypot(this.comboAim.x - px, this.comboAim.y - py);
        this.recoil = { distance: Math.max(0, Math.min(144, reach - aimDistance - 8)), x: -ux, y: -uy };
        this.assassinVelocity = { x: 0, y: 0 };
        sounds.playFinisher();
      }
    } else {
      const shot = (a: number, speed: number, radius: number, pierce: boolean, fromX = px + Math.cos(a) * 18, fromY = py - 4 + Math.sin(a) * 18) =>
        this.comboShots.push({ x: fromX, y: fromY, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: 460 / speed, radius, amount, heavy: false, pierce, group });
      if (step === 0) shot(angle, 560, 8, false);
      else if (step === 1) for (const off of [-0.24, 0, 0.24]) shot(angle + off, 600, 7, false);
      else if (step === 2) {
        // Three orbs set off from their places on the orbit, each through whatever it meets.
        for (let i = 0; i < 3; i++) {
          const oa = angle + i * Math.PI * 2 / 3;
          const ox = px + Math.cos(oa) * 34, oy = py + Math.sin(oa) * 24;
          const tx = this.comboAim.x + Math.cos(oa) * 22, ty = this.comboAim.y + Math.sin(oa) * 22;
          shot(Math.atan2(ty - oy, tx - ox), 470, 9, true, ox, oy);
        }
      } else {
        this.damageArea(px, py + 8, 150, amount, group, Infinity, true);
        this.comboFx.push({ kind: 'nova', x: px, y: py + 8, angle: 0, radius: 150, life: 0.45, max: 0.45 });
        sounds.playFinisher();
      }
    }
    this.notifyHUD();
  }

  /** Moves spells, Kael's dash, effects and numbers; runs the combo's clock. */
  private updateCombo(dt: number) {
    for(const dart of this.droppedDarts){
      dart.life-=dt;
      if(this.characterClass==='assassin' && Math.hypot(dart.x-this.player.x,dart.y-this.player.y)<19){
        dart.life=0;
        this.mana.value=Math.min(this.mana.max,this.mana.value+this.heroStats.assassinDartMana);
        this.skillCooldown=Math.max(0,this.skillCooldown-.4);
        this.notifyHUD();
      }
    }
    this.droppedDarts=this.droppedDarts.filter(d=>d.life>0);
    for (const ghost of this.phantomTrail) ghost.life -= dt;
    this.phantomTrail = this.phantomTrail.filter(ghost=>ghost.life>0);
    this.combo?.update(dt * this.comboSpeed, s => this.startComboHit(s), s => this.landComboHit(s));
    if (this.lunge.time > 0) {
      const step = Math.min(dt, this.lunge.time);
      this.lunge.time -= step;
      const obstacles = getActiveObstacles(this.currentLevel.walls, this.currentLevel.doors);
      const segments=Math.max(1,Math.ceil(Math.hypot(this.lunge.vx,this.lunge.vy)*step/6));
      for(let i=0;i<segments;i++){
        const tx=this.player.x+this.lunge.vx*step/segments,ty=this.player.y+this.lunge.vy*step/segments;
        const r=resolveMovement(this.player.x,this.player.y,tx,ty,24,24,obstacles);
        this.player.x=r.x;this.player.y=r.y;
        if(Math.abs(r.x-tx)+Math.abs(r.y-ty)>.01){this.lunge.time=0;break;}
      }
      if (this.phantomAim) {
        this.phantomTrail.push({x:this.player.x,y:this.player.y,life:.22});
        if(this.phantomTrail.length>8)this.phantomTrail.shift();
        this.comboFx.push({kind:'impact',x:this.player.x,y:this.player.y-18,angle:0,radius:8,life:.12,max:.12});
        if (this.lunge.time <= 0) {
          const aim = this.phantomAim;
          this.phantomAim = null;
          const target = aim;
          const angle = Math.atan2(target.y-this.player.y+18,target.x-this.player.x);
          for(let i=0;i<5;i++){
            const a=angle+(i-2)*.30;
            this.comboShots.push({x:this.player.x,y:this.player.y-18,vx:Math.cos(a)*850,vy:Math.sin(a)*850,life:.24+i*.025,radius:5,amount:11,heavy:true,pierce:true,group:new Set<object>()});
            this.recoverableDarts.add(this.comboShots[this.comboShots.length-1]);
          }
          this.recoil={distance:144,x:-Math.cos(angle),y:-Math.sin(angle)};
          this.comboFx.push({kind:'impact',x:this.player.x,y:this.player.y-18,angle,radius:28,life:.3,max:.3});
          sounds.playFinisher();
        }
      }
    }
    // Spells sweep their path each frame, so they cannot skip a target or pass through a wall.
    const walls = this.comboShots.length ? getActiveObstacles(this.currentLevel.walls, this.currentLevel.doors) : [];
    for (const shot of this.comboShots) {
      const a = { x: shot.x, y: shot.y }, b = { x: shot.x + shot.vx * dt, y: shot.y + shot.vy * dt };
      shot.x = b.x; shot.y = b.y; shot.life -= dt;
      let wallAt = Infinity;
      for (const w of walls) { const t = segmentWall(a, b, w); if (t !== null) wallAt = Math.min(wallAt, t); }
      const hits = this.combatTargets()
        .filter(({ t }) => !shot.group.has(t))
        .map(({ t, r }) => ({ t, at: segmentCircle(a, b, t, r + shot.radius) }))
        .filter((h): h is { t: CombatTarget; at: number } => h.at !== null && h.at < wallAt)
        .sort((p, q) => p.at - q.at);
      for (const { t, at } of hits) {
        shot.group.add(t);
        const crit = this.characterClass === 'assassin' && Math.random() < (shot.heavy ? .4 : .25) + this.heroStats.assassinCritBonus;
        if (this.strike(t, shot.amount * (crit ? 1.8 : 1), shot.heavy || crit)) this.landHit(t, a, shot.heavy || crit);
        this.renderer.emitMagic('sparkle', a.x + (b.x - a.x) * at, a.y + (b.y - a.y) * at, 36);
        if (!shot.pierce) { shot.life = 0; break; }
      }
      if (wallAt < Infinity && shot.life > 0) {
        shot.x=a.x+(b.x-a.x)*Math.max(0,wallAt-.04);
        shot.y=a.y+(b.y-a.y)*Math.max(0,wallAt-.04);
        shot.life = 0;
        this.renderer.emitMagic('sparkle', a.x + (b.x - a.x) * wallAt, a.y + (b.y - a.y) * wallAt, 14);
      }
    }
    for(const shot of this.comboShots){
      if(shot.life<=0 && this.recoverableDarts.has(shot)){
        this.droppedDarts.push({x:shot.x,y:shot.y,life:10,angle:Math.atan2(shot.vy,shot.vx)});
        this.recoverableDarts.delete(shot);
      }
    }
    this.comboShots = this.comboShots.filter(s => s.life > 0);
    for (const fx of this.comboFx) fx.life -= dt;
    this.comboFx = this.comboFx.filter(f => f.life > 0);
    for (const t of this.damageTexts) t.life -= dt;
    this.damageTexts = this.damageTexts.filter(t => t.life > 0);
    for (const p of this.runePulses) p.life -= dt;
    this.runePulses = this.runePulses.filter(p => p.life > 0);
    for (const [key, left] of this.runeCueCooldown) this.runeCueCooldown.set(key, left - dt);
  }

  private spendMana(cost:number){
    if(this.mana.spend(cost))return true;
    this.showBanner(this.language==='vi'?`Không đủ MP · Cần ${cost} MP`:`Not enough MP · Requires ${cost} MP`);this.notifyHUD();return false;
  }
  /** Heroes with Ultimates so far (UPGRADE_PLAN.md §7). */
  public get hasUltimate() { return this.characterClass === 'mage'; }

  /** V / middle button / touch: spends a full rage bar on the hero's Ultimate, picked by how she is moving. */
  public useUltimate(target?: { x: number; y: number }) {
    if (this.orientationBlocked || this.screen !== 'playing' || (this.bossDeathPending && this.boss?.kind !== 'demon') || this.exitTravelRemaining > 0) return;
    if (this.bossIntroduction || this.inventoryOpen || this.runeEditing || this.guides.blocking || !this.hasUltimate) return;
    if (this.ultBeam || this.timeStop > 0 || !this.rage.full) return;
    const aim = target ?? this.combatAim() ?? this.cursorTarget ?? { x: this.player.x + (this.player.direction === 'left' ? -200 : 200), y: this.player.y };
    const variant = ultimateVariant(this.moveInput(), this.player, aim);
    this.rage.spend();
    this.combo?.cancel();
    const vi = this.language === 'vi';
    if (variant === 'forward') {
      sounds.playBeamCharge();
      this.ultBeam = { x: this.player.x, y: this.player.y - 22, angle: Math.atan2(aim.y - this.player.y + 22, aim.x - this.player.x), t: 0, ticks: 0 };
      this.spawnPfx('spell-charge', this.player.x + 14, this.player.y + 4, { life: AERIS_ULT.BEAM.CHARGE, mirror: aim.x < this.player.x });
      this.showBanner(vi ? 'Tia bí thuật' : 'Arcane Beam', 2);
    } else if (variant === 'back') {
      sounds.playTimeStop();
      this.timeStop = AERIS_ULT.STOP.TIME;
      this.spawnPfx('time-stop', this.player.x, this.player.y + 20, { scale: 1.4 });
      this.showBanner(vi ? 'Ngưng đọng thời gian' : 'Time Stop', 2);
    } else {
      sounds.playIcicleRain();
      for (const p of icicleRain(aim)) {
        this.spawnPfx('icicle-fall', p.x, p.y, { age: -p.delay });
        this.delayedHits.push({ in: p.delay + AERIS_ULT.RAIN.ICICLE_IMPACT, x: p.x, y: p.y, radius: AERIS_ULT.RAIN.HIT_RADIUS, damage: AERIS_ULT.RAIN.DAMAGE, heavy: false });
      }
      this.showBanner(vi ? 'Mưa băng' : 'Icicle Rain', 2);
    }
    voice.say(this.voiceRole, 'ultimate', { id: variant === 'forward' ? 'beam' : variant === 'back' ? 'timeStop' : 'icicleRain' });
    this.notifyHUD();
  }

  private updateUltimate(dt: number) {
    const timeWasStopped = this.timeStop > 0;
    this.timeStop = Math.max(0, this.timeStop - dt);
    if (timeWasStopped && this.timeStop === 0) sounds.playTimeResume();
    for (const h of this.delayedHits) {
      h.in -= dt;
      if (h.in > 0) continue;
      for (const { t, r } of this.combatTargets()) if (Math.hypot(t.x - h.x, t.y - h.y) <= h.radius + r && this.strike(t, h.damage, h.heavy)) this.landHit(t, h, h.heavy);
      sounds.playIceHit(false);
    }
    this.delayedHits = this.delayedHits.filter(h => h.in > 0);
    const b = this.ultBeam, B = AERIS_ULT.BEAM;
    if (!b) return;
    const was = b.t; b.t += dt;
    if (was < B.CHARGE && b.t >= B.CHARGE) {
      sounds.playBeamRelease();
      this.spawnPfx('arcane-beam', b.x, b.y, { angle: b.angle, scale: B.LENGTH / B.BEAM_REACH, life: B.TIME });
    }
    // Ticks land evenly through the firing, the first as it starts; the last one is heavy.
    while (b.ticks < B.TICKS && b.t >= B.CHARGE + b.ticks * B.TIME / B.TICKS) {
      b.ticks++;
      const last = b.ticks === B.TICKS;
      for (const { t, r } of this.combatTargets()) if (insideBeam(b, b.angle, t, r) && this.strike(t, B.DAMAGE, last)) this.landHit(t, b, last);
    }
    if (b.t >= B.CHARGE + B.TIME) this.ultBeam = null;
  }

  /** The movement the player is asking for (keys, else the touch stick), unit length or zero. */
  private moveInput() {
    let x = 0, y = 0;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) y -= 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) y += 1;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) x -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) x += 1;
    if (!x && !y) { x = this.touchMove.x; y = this.touchMove.y; }
    const d = Math.hypot(x, y);
    return d ? { x: x / d, y: y / d } : { x: 0, y: 0 };
  }

  public useSkill(_target?: { x: number; y: number }) {
    if(this.assassinDeathAge>=0)return;
    if(this.orientationBlocked)return;
    if (this.screen !== 'playing' || (this.bossDeathPending && this.boss?.kind !== 'demon') || this.exitTravelRemaining > 0 || this.skillCooldown > 0) return;
    if(this.bossIntroduction||this.inventoryOpen||this.runeEditing||this.guides.blocking)return;
    if(!this.spendMana(this.personalSkillManaCost))return;
    if (this.characterClass === 'assassin') {
      this.combo?.cancel();
      this.recoil.distance=0;
      this.assassinVelocity={x:0,y:0};
      const aim = _target ?? this.combatAim() ?? this.cursorTarget ?? { x: this.player.x + 150, y: this.player.y };
      const dx = aim.x - this.player.x, dy = aim.y - this.player.y, d = Math.hypot(dx, dy) || 1;
      const travel = Math.max(0, d-42);
      this.lunge = { time: .15, vx: dx / d * travel / .15, vy: dy / d * travel / .15 };
      this.invulnerability = Math.max(this.invulnerability, .2);
      this.skillCooldown = Math.max(3.5,4.5-this.heroStats.assassinSkillCooldownDiscount);
      this.attackFlash = .15;
      this.recorder.recordEvent({kind:'skill',x:this.player.x,y:this.player.y,targetX:aim.x,targetY:aim.y});
      sounds.playDodge();
      this.phantomAim = aim;
      this.phantomTrail = [];
    } else if (this.characterClass === 'mage') {
      const enemy=this.enemies.filter(e=>e.hp>0).sort((a,b)=>Math.hypot(a.x-this.player.x,a.y-this.player.y)-Math.hypot(b.x-this.player.x,b.y-this.player.y))[0];
      const aim=this.boss&&this.boss.hp>0?this.boss:enemy??_target??this.cursorTarget??this.player;
      this.recorder.recordEvent({kind:'skill',x:this.player.x,y:this.player.y,targetX:aim.x,targetY:aim.y});
      this.frostZones.push({x:aim.x,y:aim.y,radius:ICE_MAGIC.RADIUS+this.heroStats.iceRadiusBonus,timer:ICE_MAGIC.WARNING,struck:false});
      sounds.playFrostCharge();
      this.skillCooldown=ICE_MAGIC.COOLDOWN;
    } else if(this.characterClass === 'swordsman') {
      this.recorder.recordEvent({kind:'skill',x:this.player.x,y:this.player.y,targetX:this.player.x,targetY:this.player.y});
      this.lightCircle = {x:this.player.x,y:this.player.y,life:5+this.heroStats.sanctuaryBonus,heal:0};
      this.startVfx('healRing');
      sounds.playSanctuary();
      voice.say('kael', 'skill', { id: 'sanctuary' });
      this.skillCooldown = 9;
    } else {
      this.overdrive = 5;
      sounds.playOverdrive();
      voice.say('rivet', 'ultimate', { id: 'overdrive' });
      this.recorder.recordEvent({kind:'skill',x:this.player.x,y:this.player.y,targetX:this.player.x,targetY:this.player.y});
      this.skillCooldown = 10;
    }
    this.notifyHUD();
  }

  private updatePersonalSkill(dt:number) {
    this.overdrive = Math.max(0,this.overdrive-dt);
    this.frostSlow=Math.max(0,this.frostSlow-dt);
    for(const zone of this.frostZones){
      zone.timer-=dt;
      if(zone.timer<=0&&!zone.struck){
        zone.struck=true;
        sounds.playFrostBurst();
        for (const {t: target} of this.combatTargets()) {
          if (Math.hypot(target.x - zone.x, target.y - zone.y) > zone.radius) continue;
          this.strike(target, ICE_MAGIC.DAMAGE);
          if ('kind' in target && 'homeX' in target && target.hp > 0 && target.kind !== 'dummy') {
            target.chillTime = ENEMY_CHILL.SECONDS;
          }
        }
      }
    }
    this.frostZones=this.frostZones.filter(z=>z.timer>-ICE_MAGIC.IMPACT);
    if(this.lightCircle) {
      this.lightCircle.life-=dt;
      if(this.lightCircle.life<=0) this.lightCircle=null;
      else if(this.insideLightCircle) {
        this.lightCircle.heal+=dt;
        if(this.lightCircle.heal>=2) {this.lightCircle.heal-=2;this.health=Math.min(this.maxHealth,this.health+20);this.notifyHUD();}
      }
    }
  }

  public dodge() {
    if(this.orientationBlocked)return;
    if (this.screen !== 'playing' || (!this.boss&&!this.enemies.some(e=>e.hp>0)) || this.dodgeCooldown > 0) return;
    this.combo?.cancel(); this.lunge.time = 0;           // a dodge breaks the combo
    this.dodgeTime = 0.16;
    this.dodgeCooldown = 1.2;
    this.invulnerability = Math.max(this.invulnerability, 0.4);
    sounds.playDodge();
    voice.say(this.voiceRole, 'dodge');
  }

  private takeDamage(amount:number = DAMAGE.trap) {
    if (this.invulnerability > 0 || damagePoints(amount)<=0 || this.health<=0) return;
    const result=applyDamage(this.health,amount*(1-this.heroStats.damageReduction/100),this.stoneShield+this.armorShield);
    const stoneAbsorbed=Math.min(this.stoneShield,result.absorbed);
    this.stoneShield=damagePoints(this.stoneShield-stoneAbsorbed);
    this.armorShield=damagePoints(this.armorShield-(result.absorbed-stoneAbsorbed));
    this.incomingHits.push({x:this.player.x,y:this.player.y-45,damage:Math.round(result.dealt*10)/10,absorbed:Math.round(result.absorbed*10)/10,life:.85});
    this.incomingHits=this.incomingHits.slice(-12);
    sounds.playImpact(result.dealt===0);
    if(result.dealt===0){this.invulnerability=.3;this.notifyHUD();return;}
    this.health=result.hp;this.hurtFlash=.28;this.rage.gain(RAGE.HURT);
    if(this.isPracticeGround)this.health=Math.max(1,this.health);   // practice ground: hits still show, but never kill
    this.invulnerability = this.characterClass === 'assassin' ? .55 : 1.3;
    this.combo?.cancel(); this.lunge.time = 0;           // staggered: the combo is lost
    this.renderer.particles.emit(this.player.x, this.player.y, 18, '#fb7185', 75, 4, 0.6);
    if (this.boss?.kind === 'demon' && this.health > 0 && ignite(this.burn)) this.showBanner(this.language === 'vi' ? 'Đang cháy!' : 'You are burning!', 1.4);
    if (this.health === 0) this.onHealthZero();
    else if (this.health <= 40) voice.say(this.voiceRole, 'lowHealth'); // breathless, not just another grunt
    else voice.say(this.voiceRole, 'damage');
    this.notifyHUD();
  }

  private onHealthZero() {
    this.burn = newBurn();
    // Snow Hunt: the Noel Revival card stands the hero up once; otherwise the run ends and keeps its loot.
    if (this.hunt && this.hunt.state === 'fighting') {
      if (this.hunt.has('revive') && !this.hunt.reviveUsed) { this.hunt.reviveUsed = true; this.health = Math.round(this.maxHealth * .5); this.invulnerability = 2; this.showBanner(this.language === 'vi' ? 'Hồi sinh Noel!' : 'Noel Revival!', 2); this.huntBurst(this.player.x, this.player.y, 150, 30, '#ffd76a'); this.notifyHUD(); return; }
      this.endSnowHunt(); return;
    }
    if (this.autoRevive()) return;
    this.defeatReason = 'damage';
    if(this.characterClass==='assassin'){
      this.assassinDeathAge=0;
      this.heldKeys.clear();
      voice.say(this.voiceRole,'defeat');
      return;
    }
    this.screen = 'defeat'; this.heldKeys.clear(); document.body.dataset.state = 'gameover';
    voice.say(this.voiceRole, 'defeat');
    if (this.boss) voice.say('guardian', 'victory', { delay: 2.2 });
  }

  /**
   * The fire's damage over time. It ignores the dodge's and the hit's invulnerability and the shields (flames
   * don't care about armour), but never flinches the player: no stagger, no new invulnerability.
   */
  private updateBurn(dt: number) {
    if (this.burn.remaining <= 0) return;
    if (this.screen !== 'playing' || this.health <= 0 || this.bossDeathPending || (this.boss && this.boss.hp <= 0)) { this.burn = newBurn(); return; }
    if (Math.random() < dt * 16) this.renderer.particles.emit(this.player.x + (Math.random() - .5) * 16, this.player.y - 18, 1, Math.random() < .5 ? '#ffb347' : '#ff6a1a', 38, 3, .5);
    const damage = stepBurn(this.burn, dt);
    if (damage <= 0) return;
    this.health = Math.max(0, this.health - damage);
    this.incomingHits.push({ x: this.player.x, y: this.player.y - 45, damage, absorbed: 0, life: .7 });
    this.incomingHits = this.incomingHits.slice(-12);
    this.renderer.particles.emit(this.player.x, this.player.y - 10, 6, '#ff8a2a', 55, 3, .45);
    if (this.health === 0) this.onHealthZero();
    this.notifyHUD();
  }

  private spawnTimePickup() {
    const obstacles = getActiveObstacles(this.currentLevel.walls, this.currentLevel.doors);
    for (let attempt = 0; attempt < 30; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const distance = 45 + Math.random() * 65;
      const x = Math.max(55, Math.min(1225, this.player.x + Math.cos(angle) * distance));
      const y = Math.max(55, Math.min(665, this.player.y + Math.sin(angle) * distance));
      const box = getCharacterBoundingBox(x, y, 24, 24);
      if (obstacles.some(obstacle => rectIntersects(box, obstacle) || segmentWall(this.player, {x,y}, obstacle, 12) !== null)) continue;
      if ((this.currentLevel.traps ?? []).some(trap => rectIntersects(box, trap))) continue;
      if (Math.hypot(x-this.player.x,y-this.player.y)<40) continue;
      if (this.currentLevel.plates.some(plate => rectIntersects(box, plate))) continue;
      this.timePickup = { x, y };
      return;
    }
  }

  // --- Core Gameplay Actions ---

  public toggleRecording() {
    if(this.orientationBlocked)return;
    if (this.screen !== 'playing') return;

    if (this.recorder.getStatus() === 'recording') {
      this.recorder.stopRecording(
        this.player.x,
        this.player.y,
        this.player.direction,
        this.player.isMoving
      );
      sounds.playRecordStop();
      this.showBanner('Đã lưu đường đi! Nhấn Q để gọi Echo.');
    } else {
      // Start recording
      this.recorder.startRecording(
        this.player.x,
        this.player.y,
        this.player.direction
      );
      sounds.playRecordStart();
      this.renderer.particles.emit(
        this.player.x,
        this.player.y,
        15,
        '#ef4444',
        50,
        3,
        0.5
      );
      this.showBanner(this.language==='vi'?'ĐANG GHI… Đi tới mục tiêu, rồi nhấn E lần nữa.':'RECORDING… Reach the target, then press E again.');
    }
    this.notifyHUD();
  }

  public spawnEcho() {
    if(this.orientationBlocked)return;
    if (this.screen !== 'playing') return;
    if(this.echoes.length>=this.echoLimit){this.showBanner(this.language==='vi'?`Tối đa ${this.echoLimit} Echo. Thu hồi một Echo trước khi gọi thêm.`:`Maximum ${this.echoLimit} Echoes. Recall one before summoning another.`);return;}

    // Summoning commits the endpoint before any subsequent player movement.
    if (this.recorder.stopRecording(
      this.player.x,
      this.player.y,
      this.player.direction,
      false
    )) {
      sounds.playRecordStop();
    }
    // An Echo owns its recording; a later recording cannot move its destination.
    const samples = this.recorder.getSamples().map(sample => ({ ...sample }));
    if (samples.length === 0) {
      this.showBanner(this.language==='vi'?'Chưa có bản ghi. Nhấn E để ghi đường đi trước.':'No recording yet. Press E to record a path.');
      return;
    }
    if (this.availableEchoCharges <= 0) {
      this.showBanner(this.language==='vi'?'Hết lượt triệu hồi. Chạm ấn thạch để hồi.':'No Echo charges. Reach a rune to restore one.');
      return;
    }

    // Spawn or reset Echo
    const first = samples[0];
    const obstacles = getActiveObstacles(this.currentLevel.walls, this.currentLevel.doors);
    const safeEchoSpawn = resolveSpawnPosition(first.x, first.y, 24, 24, obstacles);
    if (this.echoFreeSummon) this.echoFreeSummon=false;
    else this.echoCharges--;

    this.selectedEcho=this.echoes.length;
    this.echo = {
      colorSlot:[0,1,2,3,4,5].find(slot=>!this.echoes.some(e=>e.colorSlot===slot))??0,
      x: safeEchoSpawn.x,
      y: safeEchoSpawn.y,
      direction: first.direction,
      isMoving: true,
      elapsedMs: 0,
      status: 'replaying',
      samples,
      events: this.recorder.getEvents().map(event=>({...event})),
      nextEvent: 0,
      stability: 100,
      aggroTime: this.currentLevel.id>=2 ? 3 : undefined,
      attackTimer: 0,
      characterClass: this.characterClass,
    };

    sounds.playEchoSpawn();
    this.summonEffects.push({x:safeEchoSpawn.x,y:safeEchoSpawn.y,life:1});
    this.renderer.particles.emit(first.x, first.y, 25, '#22d3ee', 80, 4, 0.7);
    this.showBanner('Echo đã xuất hiện và đang phát lại đường đi.');
    this.notifyHUD();
  }

  public dismissEcho() {
    if (this.screen !== 'playing') return;
    const oldest = this.echoes[0];
    if (oldest) {
      const selected = this.echo;
      this.renderer.particles.emit(
        oldest.x,
        oldest.y,
        20,
        '#a855f7',
        60,
        3,
        0.5
      );
      sounds.playEchoDismiss();
      this.echoes.shift();
      this.selectedEcho = selected && selected !== oldest ? this.echoes.indexOf(selected) : 0;
      this.showBanner('Đã xóa Echo.');
      this.notifyHUD();
    }
  }

  public orientationBlocked=false;
  public setOrientationBlocked(blocked:boolean){this.orientationBlocked=blocked;this.heldKeys.clear();if(blocked)this.player.isMoving=false;}
  public inventoryOpen=false;
  public canOpenCombatInventory() {
    return !this.inventoryOpen && this.canUseCombatItems();
  }
  private canUseCombatItems() {
    return this.screen === 'playing' && !this.pendingBattleStart && !this.runeEditing &&
      !this.orientationBlocked && !this.bossIntroduction && !this.guides.blocking &&
      !this.bossDeathPending && this.exitTravelRemaining <= 0 && this.health > 0;
  }
  public setInventoryOpen(open:boolean){this.inventoryOpen=open;this.heldKeys.clear();}
  public canPackItem(id: ShopItemId) {
    return (this.screen === 'lobby' || !!this.pendingBattleStart) && this.campaign.canPackItem(id);
  }
  public packItem(id: ShopItemId) {
    if (!this.canPackItem(id) || !this.campaign.packItem(id)) return false;
    this.notifyHUD();
    return true;
  }
  public setPackedCount(index: number, count: number) {
    if ((this.screen !== 'lobby' && !this.pendingBattleStart) || !this.campaign.setPackedCount(index, count)) return false;
    this.notifyHUD();
    return true;
  }
  public unpackItem(index: number) {
    if ((this.screen !== 'lobby' && !this.pendingBattleStart) || !this.campaign.unpackItem(index)) return false;
    this.notifyHUD();
    return true;
  }
  public canUseCarriedItem(slot: number) {
    const id = this.carriedItems[slot]?.id;
    return !!id && (id === 'time' ? this.canUseTimeItem() : id === 'ring' ? this.canUseLimitRing() : this.canUseSupply(id));
  }
  public useCarriedItem(slot: number) {
    if (!this.canUseCarriedItem(slot)) return false;
    const id = this.carriedItems[slot]?.id;
    if (id === 'time') return this.useTimeItem(slot);
    if (id === 'ring') return this.useLimitRing(slot);
    return id ? this.useSupply(id, slot) : false;
  }
  private carriedSlot(id: ShopItemId) {
    return this.carriedItems.findIndex(item => item?.id === id);
  }
  private spendCarriedItem(slot: number) {
    const item = this.carriedItems[slot];
    if (item) this.carriedItems[slot] = item.count > 1 ? { id: item.id, count: item.count - 1 } : null;
  }
  public runeEditing=false;
  public setRuneEditing(open:boolean){this.runeEditing=open;this.heldKeys.clear();}
  public setRuneSlot(slot:number,id:EchoRuneId|null):boolean{
    if(this.screen!=='lobby')return false;
    if(!this.campaign.setRuneSlot(slot,id))return false;
    sounds.playFeedback('rune');
    for (const active of this.activeEchoRunes) {
      if (!this.campaign.runeLoadout.includes(active)) this.activeEchoRunes.delete(active);
    }
    this.notifyHUD();return true;
  }
  public chooseRune(id:EchoRuneId):boolean {
    if(!['victory','lobby'].includes(this.screen)||!this.campaign.chooseRune(id))return false;
    sounds.playFeedback('rune');this.lastRuneReward=id;this.notifyHUD();return true;
  }
  private nextRuneSlot(id:EchoRuneId):number {
    return this.campaign.runeLoadout.findIndex((rune,slot)=>rune===id&&!this.spentRuneSlots.has(slot));
  }
  public canUseEchoRune(id:EchoRuneId,slot=this.nextRuneSlot(id)):boolean {
    if(slot<0||slot>=4||this.campaign.runeLoadout[slot]!==id||this.spentRuneSlots.has(slot))return false;
    if(this.orientationBlocked||this.runeEditing||this.screen!=='playing'||this.currentLevel.id<2||(this.boss&&this.boss.hp<=0)||this.bossDeathPending||this.exitTravelRemaining>0||this.guides.blocking||!((this.campaign.echoRunes[id]??0)>0))return false;
    if(id==='call')return this.echoCharges+(this.echoFreeSummon?1:0)<this.echoLimit;
    if(id==='restore')return this.echoes.some(e=>(e.stability??100)<100);
    return !this.activeEchoRunes.has(id);
  }
  public useEchoRune(id:EchoRuneId,slot=this.nextRuneSlot(id)):boolean {
    if(!ECHO_RUNES.some(r=>r.id===id)||!this.canUseEchoRune(id,slot)||!this.campaign.spendRune(id))return false;
    this.spentRuneSlots.add(slot);
    if(id==='call')this.echoCharges=Math.min(this.echoLimit-(this.echoFreeSummon?1:0),this.echoCharges+1);
    else if(id==='restore')for(const echo of this.echoes){
      const before = echo.stability ?? 100;
      echo.stability = Math.min(100, before + 50);
      if (echo.stability > before) this.renderer.emitMagic('sparkle', echo.x, echo.y, 28);
    }
    else this.activeEchoRunes.add(id);
    const rune=ECHO_RUNES.find(r=>r.id===id)!;
    this.renderer.emitMagic('sparkle', this.player.x, this.player.y, 22);
    // Make the activation readable: a ring in the rune's colour from the hero and from every Echo it affects, plus its effect over each Echo.
    this.runePulses.push({x:this.player.x,y:this.player.y,color:rune.color,life:.7,max:.7});
    for(const echo of this.echoes){
      this.runePulses.push({x:echo.x,y:echo.y,color:rune.color,life:.9,max:.9});
      this.renderer.emitMagic('sparkle', echo.x, echo.y, 26);
      this.runeCueCooldown.delete(`${id}:${echo.colorSlot??0}`);this.runeCue(id,echo);
    }
    if(!this.echoes.length)this.addRuneText(this.player.x,this.player.y-58,`${rune.glyph} ${RUNE_CUE[id][this.language==='vi'?'vi':'en']}`,rune.color);
    sounds.playFeedback('rune');
    this.showBanner(`${rune.glyph} ${this.language==='vi'?rune.vi:rune.en} · ${this.language==='vi'?'Đã dùng 1 ấn':'1 rune consumed'}`);
    this.notifyHUD();return true;
  }

  /** Incoming damage consumes stability; Endurance reduces the actual amount lost. */
  private hitEcho(echo: NonNullable<GameEngine['echoShape']>, stabilityLoss: number, applyGuard = true) {
    if (!this.echoes.includes(echo)) return;
    const guarded=applyGuard && this.activeEchoRunes.has('guard');
    const result=applyDamage(echo.stability??100,stabilityLoss*(guarded?.65:1));
    echo.stability=result.hp;
    if(guarded&&stabilityLoss>0)this.runeCue('guard',echo,this.language==='vi'?'Chặn 35%':'Blocked 35%');
    if (echo.stability <= 0) {
      const selected = this.echo;
      this.echoes = this.echoes.filter(e => e !== echo);
      this.selectedEcho = Math.max(0, selected === echo ? Math.min(this.selectedEcho, this.echoes.length - 1) : this.echoes.indexOf(selected!));
      this.echoGrace = 2;
      if (this.hunt?.has('echoNova')) this.huntBurst(echo.x, echo.y, 110, 28);
    }
  }

  /** One Echo hit: rune multipliers, bounded wall-aware splash, and on-hit sustain. */
  private strikeWithEcho(echo:NonNullable<GameEngine['echoShape']>,target:CombatTarget,base:number){
    let amount=base*(this.activeEchoRunes.has('power')?1.3:1);
    const executing=this.activeEchoRunes.has('execute')&&target.hp<=target.maxHp*.3;
    if(executing)amount*=1.25;
    if(!this.strike(target,amount,false,echo))return false;
    // Callouts show each rune actually working, throttled per Echo so steady combat stays readable.
    const vi=this.language==='vi';
    if(executing)this.runeCue('execute',echo,vi?'Kết liễu +25%':'Execute +25%',.8);
    else if(this.activeEchoRunes.has('power'))this.runeCue('power',echo,`+${Math.round(amount-base)} (+30%)`,1.5);
    if(this.activeEchoRunes.has('vamp')&&(echo.stability??100)<100){echo.stability=Math.min(100,(echo.stability??100)+4);this.runeCue('vamp',echo,vi?'+4 ổn định':'+4 stability',1);}
    if(this.activeEchoRunes.has('cleave')){
      const walls=getActiveObstacles(this.currentLevel.walls,this.currentLevel.doors);
      const nearby=this.combatTargets().filter(({t})=>t!==target&&Math.hypot(t.x-target.x,t.y-target.y)<=55&&!walls.some(w=>segmentWall(echo,t,w,0)!==null))
        .sort((a,b)=>Math.hypot(a.t.x-target.x,a.t.y-target.y)-Math.hypot(b.t.x-target.x,b.t.y-target.y)).slice(0,2);
      for(const {t} of nearby){const splash=base*.4*(this.activeEchoRunes.has('power')?1.3:1)*(this.activeEchoRunes.has('execute')&&t.hp<=t.maxHp*.3?1.25:1);this.strike(t,splash,false,echo);}
      if(nearby.length){
        const color=ECHO_RUNES.find(r=>r.id==='cleave')!.color;
        for(const {t} of nearby)this.runePulses.push({x:t.x,y:t.y,color,life:.35,max:.35});
        this.runeCue('cleave',echo,vi?`Lan ×${nearby.length}`:`Splash ×${nearby.length}`,.8);
      }
    }
    return true;
  }

  /** Interrupt the recording while enemies are inside a fixed, invisible 3m combat leash. */
  private updateEchoCombat(echo: NonNullable<GameEngine['echoShape']>, dt: number): boolean {
    echo.attackFlash = Math.max(0, (echo.attackFlash ?? 0) - dt);
    echo.attackTimer = Math.max(0, (echo.attackTimer ?? 0) - dt);
    const anchor = echo.combatAnchor ?? {x: echo.x, y: echo.y};
    const walls = getActiveObstacles(this.currentLevel.walls, this.currentLevel.doors);
    // Boss arenas: the Echo sees the whole map (walls still block sight) and works in order: small enemies, then the pillars, then the boss.
    const arena = this.currentLevel.id === 6 || this.currentLevel.id === 13;
    const range = arena ? Infinity : ECHO_COMBAT_RADIUS;
    const visible = (list: CombatTarget[]) => list.filter(t => Math.hypot(t.x-anchor.x, t.y-anchor.y) <= range && !walls.some(w => segmentWall(echo, t, w, 0) !== null))
      .sort((a,b) => Math.hypot(a.x-echo.x, a.y-echo.y) - Math.hypot(b.x-echo.x, b.y-echo.y));
    const live = this.boss && this.boss.hp > 0 && !this.bossDeathPending ? this.boss : null;
    const pillars = live ? live.pillars.filter(p => p.hp > 0) : [];
    const target = visible(this.enemies.filter(e => e.hp > 0))[0] ?? (live ? visible(pillars.length ? pillars : [live])[0] : undefined);
    if (!target && !echo.combatAnchor) return false;
    if (target && !echo.combatAnchor) echo.combatAnchor = anchor;
    const destination = target ?? anchor;
    const dx = destination.x-echo.x, dy = destination.y-echo.y, distance = Math.hypot(dx,dy);
    // Aeris can cast from range, which also helps her defend a rune without abandoning it.
    const reach = target ? (echo.characterClass === 'mage' ? 100 : target === this.boss ? 70 : 42) : 2;
    if (!target && distance <= reach) {
      echo.x = anchor.x; echo.y = anchor.y; echo.combatAnchor = undefined; echo.returnBlockedFor = 0;
      echo.isMoving = false;
      return false;
    }
    if(target&&distance>reach&&this.activeEchoRunes.has('anchor')&&this.currentLevel.plates.some(p=>rectIntersects(getCharacterBoundingBox(echo.x,echo.y,24,24),p))){echo.isMoving=false;return true;}
    if (distance > reach) {
      const amount = Math.min(distance-reach, ECHO_COMBAT_SPEED * (target && this.activeEchoRunes.has('lure') ? 1.25 : 1) * dt);
      const x = echo.x + dx / distance * amount, y = echo.y + dy / distance * amount;
      const resolved = resolveMovement(echo.x, echo.y, x, y, 24, 24, walls);
      // Reject corner-assist nudges outside the original 3m circle.
      const inBounds = Math.hypot(resolved.x-anchor.x, resolved.y-anchor.y) <= range + .001;
      const moved = inBounds && Math.hypot(resolved.x-echo.x, resolved.y-echo.y) > .01;
      if (moved) { echo.x=resolved.x; echo.y=resolved.y; echo.direction=Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down'); }
      echo.isMoving = moved;
      echo.returnBlockedFor = !target && !moved ? (echo.returnBlockedFor ?? 0) + dt : 0;
      // A closing door can make the old anchor unreachable. Resume instead of freezing forever.
      if ((echo.returnBlockedFor ?? 0) >= 1) { echo.combatAnchor=undefined; echo.returnBlockedFor=0; }
    } else {
      echo.isMoving = false;
      if (target && echo.attackTimer <= 0) {
        echo.direction = Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down');
        echo.attackFlash = .22; echo.attackTarget = {x: target.x, y: target.y};
        this.strikeWithEcho(echo,target,15);
        this.renderer.emitMagic('sparkle', target.x, target.y, 40);
        echo.attackTimer = .65*(this.activeEchoRunes.has('rapid')?.8:1);
      }
    }
    return true;
  }

  private replayEchoEvent(event: EchoEvent) {
    if (!this.echo || (!this.boss&&!this.enemies.some(e=>e.hp>0))) return;
    const originX=this.echo.x, originY=this.echo.y;
    const angle=Math.atan2(event.targetY-event.y,event.targetX-event.x);
    const walls=getActiveObstacles(this.currentLevel.walls,this.currentLevel.doors);
    const targets=[...this.enemies.filter(e=>e.hp>0),...(this.boss?[...this.boss.pillars.filter(p=>p.hp>0),...(this.boss.armor===0?[this.boss]:[])]:[])];
    const target=targets.filter(p=>Math.hypot(p.x-originX,p.y-originY)<(event.kind==='skill'?180:150)&&!walls.some(w=>segmentWall(this.echo!,p,w,0)!==null))
      .map(p=>({p,offset:Math.abs(Math.atan2(Math.sin(Math.atan2(p.y-originY,p.x-originX)-angle),Math.cos(Math.atan2(p.y-originY,p.x-originX)-angle)))}))
      .filter(item=>item.offset<=(this.pingTarget&&Math.hypot(item.p.x-this.pingTarget.x,item.p.y-this.pingTarget.y)<45?Math.PI/6:Math.PI/9))
      .sort((a,b)=>(this.pingTarget?Math.hypot(a.p.x-this.pingTarget.x,a.p.y-this.pingTarget.y)-Math.hypot(b.p.x-this.pingTarget.x,b.p.y-this.pingTarget.y):a.offset-b.offset))[0]?.p;
    const x=target?.x??originX+Math.cos(angle)*120, y=target?.y??originY+Math.sin(angle)*120;
    if(target)this.strikeWithEcho(this.echo,target,event.kind==='skill'?15:10);
    this.renderer.emitMagic('sparkle',x,y,event.kind==='skill'?65:36);
  }

  public swapEcho() {
    if(this.orientationBlocked)return;
    const cost=this.activeEchoRunes.has('swap')?15:30;
    if(this.screen!=='playing'||!this.echo||this.swapCooldown>0||(this.echo.stability??100)<cost)return;
    const obstacles=getActiveObstacles(this.currentLevel.walls,this.currentLevel.doors);
    const dx=this.echo.x-this.player.x,dy=this.echo.y-this.player.y;
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/6));
    for(let i=0;i<=steps;i++) {
      const box=getCharacterBoundingBox(this.player.x+dx*i/steps,this.player.y+dy*i/steps,24,24);
      if(obstacles.some(obstacle=>rectIntersects(box,obstacle))) {
        this.showBanner(this.language==='vi'?'Không thể hoán đổi xuyên tường hoặc cổng.':'Swap path is blocked.');return;
      }
    }
    const x=this.player.x,y=this.player.y;
    this.player.x=this.echo.x;this.player.y=this.echo.y;
    const finalGate = this.currentLevel.doors.at(-1);
    if (finalGate && crossedGateTowardExit(finalGate, this.currentLevel.exit, { x, y }, this.player)) this.finalGateCrossed = true;
    this.echo.x=x;this.echo.y=y;
    this.echo.samples=this.echo.samples.map(sample=>({...sample,x:sample.x-dx,y:sample.y-dy}));
    this.echo.combatAnchor=undefined; this.echo.returnBlockedFor=0;
    this.hitEcho(this.echo, cost, false);
    this.swapCooldown=this.activeEchoRunes.has('swap')?4:7;this.invulnerability=Math.max(.2,this.invulnerability);
    sounds.playFeedback('swap');
    this.notifyHUD();
  }

  // --- Input Handling ---

  private handleKeyDown = (e: KeyboardEvent) => {
    if(controls.capturing)return;
    const editing=typeof HTMLElement!=='undefined'&&e.target instanceof HTMLElement&&!!e.target.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"])');
    // Four consecutive presses; holding Y or typing into a field is not the command.
    if(editing||e.ctrlKey||e.metaKey||e.altKey||this.orientationBlocked){this.devKeyCount=0;return;}
    if(gameDevToolsEnabled && (e.code==='KeyY'||e.key.toLowerCase()==='y')) {
      if(e.repeat)return;
      const now=performance.now();
      this.devKeyCount=now-this.lastDevKeyAt<=2500?this.devKeyCount+1:1;
      this.lastDevKeyAt=now;
      if(this.devKeyCount>=4){this.devKeyCount=0;this.unlockDevMode();}
      return;
    }
    this.devKeyCount=0;
    if(this.missionBriefing)return;
    if(this.bossIntroduction&&this.screen==='playing')return;
    if(typeof HTMLElement!=='undefined'&&e.target instanceof HTMLElement){
      if(e.target.closest('input,textarea,select'))return;
      if(['Enter','Space'].includes(e.code)&&e.target.closest('button'))return;
    }
    if(['playing','paused','defeat'].includes(this.screen)){
      const action=actionForInput(e.code,e.shiftKey);
      if(action){
        if(['attack','mark','guide'].includes(action)){if(!e.repeat)this.performControl(action);return;}
        const canonical:Partial<Record<ControlAction,string>>={up:'KeyW',down:'KeyS',left:'KeyA',right:'KeyD',skill:'Space',ultimate:'KeyV',dodge:'ShiftLeft',record:'KeyE',summon:'KeyQ',recall:'KeyX',echoPause:'KeyC',swap:'KeyQ',item1:'Digit1',item2:'Digit2',item3:'Digit3',time:'KeyR',pause:'Escape',retry:'KeyT',mute:'KeyM'};
        const code=canonical[action];
        if(!code)return;
        const original=e;const key=code.startsWith('Key')?code.slice(3).toLowerCase():code==='Escape'?'Escape':code==='Space'?' ':code;
        e={...e,code,key,shiftKey:action==='swap',target:original.target,repeat:original.repeat,ctrlKey:original.ctrlKey,metaKey:original.metaKey,altKey:original.altKey,preventDefault:()=>original.preventDefault()} as KeyboardEvent;
      }else if(!['Enter','Escape'].includes(e.code)&&!(this.isTraining&&e.code==='KeyG'))return;
    }
    if(this.orientationBlocked||this.runeEditing||this.inventoryOpen||this.pendingBattleStart)return;
    // Prevent default browser scroll on arrow keys / space
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }

    // Movement is held in heldKeys; one-shot actions must run once per press.
    if (e.repeat) return;
    if(this.guides.blocking){
      if(e.code==='Escape')this.closeGuide();
      return;
    }
    if (this.bossDeathPending && this.boss?.kind !== 'demon') return;

    const key = e.key.toLowerCase();
    const code = e.code;



    if (this.screen === 'ending') {
      if (code === 'Enter') this.startGame();
      return;
    }
    if (this.screen === 'defeat') {
      if (code === 'Enter' || code === 'KeyT') this.requestBattleRetry();
      return;
    }

    // Title screen start
    if (this.screen === 'intro') {
      if (e.target instanceof HTMLElement && e.target.closest('button, input, select')) return;
      if (code === 'Enter' || code === 'Space') {
        this.openLobby(true);
      }
      return;
    }
    if (this.screen === 'loading') return;
    // The Echo lesson owns the keyboard while it is up: Enter, Space or Esc closes it, nothing reaches play.
    if (this.echoLessonOpen) { if (code === 'Enter' || code === 'Space' || code === 'Escape') { e.preventDefault(); this.closeEchoLesson(); } return; }
    if (this.screen === 'shop' || this.screen === 'characters') { if (code === 'Escape') this.goToLobby(); return; }
    if (this.screen === 'lobby') return;

    // Victory screen start next
    if (this.screen === 'victory') {
      if (code === 'Enter' || code === 'Space') {
        this.requestNextBattle();
      }
      return;
    }

    // Pause toggle
    if (code === 'Escape' || key === 'p') {
      if (this.screen === 'playing') {
        this.pauseGame();
      } else if (this.screen === 'paused') {
        this.resumeGame();
      }
      return;
    }

    // Mute toggle
    if (key === 'm') {
      this.toggleAudio();
      return;
    }

    // Restart key [T]
    if (key === 't') {
      this.requestBattleRetry();
      return;
    }

    // In playing state
    if (this.screen === 'playing') {
      if (/^(Digit|Numpad)[1-6]$/.test(code)) {
        const slot = Number(code.slice(-1)) - 1;
        if (!e.shiftKey && slot < ITEM_LOADOUT_LIMIT) this.useCarriedItem(slot);
        return;
      }
      if (key === 'c') { this.pauseEcho(); return; }
      if (code === 'Space') { this.useSkill(); return; }
      if (key === 'v') { this.useUltimate(); return; }
      if (key === 'g' && this.isTraining) { this.rage.fill(); this.mana.reset(); this.notifyHUD(); return; }   // training: refill
      if (code === 'ShiftLeft' || code === 'ShiftRight') { this.dodge(); return; }
      if (key === 'r') { this.useTimeItem(); return; }  // F is full screen (FullscreenButton.tsx)
      if (key === 'e') {
        this.toggleRecording();
      } else if (key === 'q') {
        if(e.shiftKey)this.swapEcho();else this.spawnEcho();
      } else if (key === 'x') {
        this.dismissEcho();
      }
    }

    this.heldKeys.add(code);
    this.heldKeys.add(key);
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    const action=actionForInput(e.code,e.shiftKey);const movement:Record<string,string>={up:'KeyW',down:'KeyS',left:'KeyA',right:'KeyD'};if(action&&movement[action])this.heldKeys.delete(movement[action]);
    this.heldKeys.delete(e.code);
    this.heldKeys.delete(e.key.toLowerCase());
  };

  private handleWindowBlur = () => {
    this.targetMarkArmed=0;
    this.mouseOverArena = false;
    this.clearControlInput();
    this.touchMove = { x: 0, y: 0 };
    this.pauseGame();
  };

  private handleCanvasPointerMove = (e: PointerEvent) => {
    this.mouseOverArena = e.pointerType === 'mouse';
    if (!this.canvas || e.pointerType === 'touch') return;
    const bounds=this.canvas.getBoundingClientRect();
    if(bounds.width&&bounds.height)this.cursorTarget={x:(e.clientX-bounds.left)*this.canvas.width/bounds.width,y:(e.clientY-bounds.top)*this.canvas.height/bounds.height};
  };
  private handleCanvasPointerLeave = () => { this.mouseOverArena = false; };
  private handleCanvasMouseDown = (e: MouseEvent) => {
    if ((e.button !== 0 && e.button !== 1 && e.button !== 2) || !this.canvas || this.screen !== 'playing') return;
    const bounds = this.canvas.getBoundingClientRect();
    const target = { x: (e.clientX - bounds.left) * this.canvas.width / bounds.width,
      y: (e.clientY - bounds.top) * this.canvas.height / bounds.height };
    if ((actionForInput('Mouse'+e.button,e.shiftKey)==='mark' || this.targetMarkArmed > 0) && this.markTarget(target)) return;
    if(controls.capturing)return;
    const action=actionForInput('Mouse'+e.button,e.shiftKey);
    if(action==='mark'){this.markTarget(target);return;}
    if(action==='attack')this.attack(target);else if(action==='skill'){e.preventDefault();this.useSkill(target);}else if(action==='ultimate'){e.preventDefault();this.useUltimate(target);}else if(action)this.performControl(action);
  };
  private handleCanvasContextMenu = (e: MouseEvent) => { if (this.screen === 'playing') e.preventDefault(); };

  private bindInputs() {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    this.canvas?.addEventListener('pointermove', this.handleCanvasPointerMove);
    this.canvas?.addEventListener('pointerleave', this.handleCanvasPointerLeave);
    this.canvas?.addEventListener('mousedown', this.handleCanvasMouseDown);
    this.canvas?.addEventListener('contextmenu', this.handleCanvasContextMenu);
  }

  private unbindInputs() {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    this.canvas?.removeEventListener('pointermove', this.handleCanvasPointerMove);
    this.canvas?.removeEventListener('pointerleave', this.handleCanvasPointerLeave);
    this.canvas?.removeEventListener('mousedown', this.handleCanvasMouseDown);
    this.canvas?.removeEventListener('contextmenu', this.handleCanvasContextMenu);
  }

  /**
   * Which background track fits right now (files and naming: src/game/logic/music.ts). The
   * loading screen is silent, so the theme starts again from its beginning on the screen after it.
   */
  private musicScene(): MusicScene | null {
    if (this.suspendVisuals) return 'intro';
    switch (this.screen) {
      case 'intro': case 'lobby': case 'characters': return this.menuMusicScene();
      case 'loading': return null;
      case 'shop': return 'shop';
      case 'victory': return 'victory';
      case 'playing': case 'paused':
        return this.boss && this.boss.hp > 0 && (this.boss.kind !== 'demon' || this.demonRevealed) ? 'boss' : 'level';
      case 'defeat': return 'defeat';
      case 'ending': return 'ending';
      default: return 'menu';
    }
  }

  // --- Game Loop ---

  private loop = (timestamp: number) => {
    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;

    // Clamp dt to max 0.05s as required by game guidelines
    const dt = Math.max(0, Math.min(rawDt, 0.05));

    if (this.screen === 'playing') {
      this.update(dt);
    }

    // While a full-screen cinematic covers the stage, skip the hidden canvas and HUD churn.
    // The loading screen covers the stage: skip the hidden canvas until a level is set up behind
    // it. Blank it once, so the fade-out never uncovers the previous level's last frame.
    if (this.screen === 'intro') {
      // The main menu has its own opaque artwork and publishes state when an action changes it.
      this.stageBlank = false;
      this.backdropFor = null;
    } else if (this.screen === 'loading' && !this.pendingLevel?.built) {
      if (!this.stageBlank && this.ctx && this.canvas) {
        this.ctx.setTransform(1, 0, 0, 1, 0, 0);
        this.ctx.fillStyle = '#071510';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        this.stageBlank = true;
      }
    } else if (this.screen === 'victory' || this.screen === 'defeat' || this.screen === 'ending' ||
               this.screen === 'lobby' || this.screen === 'shop' || this.screen === 'characters') {
      // These menus cover the stage almost entirely (91-96% opaque): draw it once as their
      // backdrop and leave it, instead of redrawing a hidden level every frame.
      this.stageBlank = false;
      if (this.backdropFor !== this.screen && !this.suspendVisuals) { this.render(); this.backdropFor = this.screen; }
    } else {
      this.stageBlank = false;
      this.backdropFor = null;
      if (!this.suspendVisuals) this.render();
    }
    // Heavy-hit shake moves the canvas element, so nothing drawn on it needs to know.
    if (this.canvas) {
      const o = this.screen === 'playing' ? this.hitFeel.offset(this.elapsedLevelTime, this.reducedMotion) : { x: 0, y: 0 };
      const shake = o.x || o.y ? `translate(${o.x}px,${o.y}px)` : '';
      if (this.canvas.style.transform !== shake) this.canvas.style.transform = shake;
      // Time stop: the world loses its colour until it runs again.
      const tint = this.screen === 'playing' && this.timeStop > 0 ? 'grayscale(.65) brightness(.92)' : '';
      if (this.canvas.style.filter !== tint) this.canvas.style.filter = tint;
    }
    music.set(this.musicScene(), this.screen === 'paused' || (this.bossIntroduction && this.boss?.kind === 'demon' && !this.demonRevealed));

    // Menus publish HUD changes through their actions; polling is only needed for live state.
    if ((this.screen === 'playing' || this.screen === 'loading') && !this.suspendVisuals && timestamp - this.lastHUDNotify >= 80) {
      this.lastHUDNotify = timestamp;
      this.notifyHUD();
    }

    this.animFrameId = requestAnimationFrame(this.loop);
  };

  private discoverMechanics() {
    if(this.enemies.some(e=>e.hp>0&&Math.hypot(e.x-this.player.x,e.y-this.player.y)<230))this.guides.offer('enemies');
    if(this.currentLevel.id>=2&&Object.values(this.campaign.echoRunes).some(n=>n>0))this.guides.offer('upgradeRunes');
    const offer=(id:GuideTopic)=>this.guides.offer(id);
    if(this.boss?.kind==='demon'){if(this.skillDrop)offer('skillPickups');return;}
    if(this.boss){
      if(this.skillDrop)offer('skillPickups');
      if (this.boss.mode === 'warning') offer('bossPatterns');
      if(this.echoes.length)offer('decoy');
      if(this.boss.armor===0)offer('vulnerable');
      if(bossSegment(this.boss)>1)offer('shieldRestored');
      return;
    }
    if(this.currentLevel.id>=7){
      const action=trailObjective(this)?.action;
      if(action==='ward'||action==='release'||action==='rhythm')offer(action);
    }
    if(this.timePickup)offer('time');
    for(const trap of this.currentLevel.traps??[])if(Math.hypot(this.player.x-trap.x-trap.width/2,this.player.y-trap.y-trap.height/2)<150)offer(trap.kind);
  }

  private update(dt: number) {
    if(this.assassinDeathAge>=0){
      this.assassinDeathAge+=dt;
      if(this.assassinDeathAge>=.65){this.assassinDeathAge=-1;this.recoil.distance=0;this.droppedDarts=[];this.phantomAim=null;this.screen='defeat';document.body.dataset.state='gameover';this.notifyHUD();}
      return;
    }
    if (this.screen !== 'playing' || this.bossIntroduction || this.orientationBlocked || this.runeEditing || this.inventoryOpen || this.pendingBattleStart) return;
    if (this.echoLessonOpen) return;
    if (this.isPracticeGround) {
      this.trackPractice();
      if (this.showHints && this.echoLessonEnabled && practiceTask(this.player.x, this.practice) === null && !this.echoLessonSeen) { this.openEchoLesson(); return; }
    }
    // Snow Hunt: play freezes while a level-up card offer or the result panel is up.
    if (this.hunt) { if (this.hunt.choices || this.hunt.state === 'over') return; this.updateHunt(dt); }
    if(this.tutorialEnabled){
      const previousTopic=this.guides.active;
      if (this.guides.blocking) return;
      if (this.showHints) {
        this.guides.advance(dt);
        this.discoverMechanics();
        if (previousTopic !== this.guides.active) this.notifyHUD();
      }
    }
    if (this.exitTravelRemaining > 0) {
      this.exitTravelRemaining = Math.max(0,this.exitTravelRemaining-dt);
      this.elapsedLevelTime += dt;
      if (this.exitTravelRemaining === 0) this.handleVictory();
      return;
    }
    const beforeMove = { x: this.player.x, y: this.player.y };
    for (const effect of this.summonEffects) effect.life -= dt;
    this.summonEffects = this.summonEffects.filter(effect=>effect.life>0);
    for (const fx of this.vfx) fx.age += dt;
    this.vfx = this.vfx.filter(fx => fx.age < vfxSeconds(fx.kind));
    if (this.bossDeathPending) {
      this.bossDeathElapsed += dt;
      const demon = this.boss?.kind === 'demon';
      if (this.bossDeathElapsed >= (demon ? 2.3 : 1.05) && (!demon || this.enemies.every(enemy => enemy.hp <= 0))) {
        sounds.playGuardianLanding();
        sounds.playVictory();
        this.bossDeathPending = false;
        this.screen = this.boss?.kind==='demon'?'victory':'ending';
        document.body.dataset.state = 'gameover';
        this.notifyHUD();
      }
      if (!demon || !this.bossDeathPending) return;
    }
    if (this.hitFeel.hold(dt)) return;   // hit-stop: the whole fight holds, timers included
    for (const fx of this.pfx) fx.age += dt;
    this.pfx = this.pfx.filter(fx => fx.age < (fx.life ?? pfxSeconds(fx.name)));
    this.updateUltimate(dt);
    this.mana.update(dt);
    // Expire before accepting a checkpoint: arriving after zero cannot rescue a run.
    if (this.legTimeRemaining !== null && !this.tutorialClockPaused) {
      const before = this.legTimeRemaining;
      this.legTimeRemaining = Math.max(0, this.legTimeRemaining - dt);
      // Count the last seconds out loud: one blip at 10 s, a double blip on each of the final five.
      const second = Math.ceil(this.legTimeRemaining);
      if (second !== Math.ceil(before) && this.legTimeRemaining > 0 && (second <= 5 || second === 10)) sounds.playTimerTick(second <= 5);
      if ((!this.devUnlocked || this.currentLevel.id>=7) && this.legTimeRemaining <= 0.000001) {
        this.legTimeRemaining = 0;
        this.defeatReason = 'timeout';
        voice.say(this.voiceRole, 'defeat');
        this.screen = 'defeat';
        this.heldKeys.clear();
        document.body.dataset.state = 'gameover';
        this.notifyHUD();
        return;
      }
    }
    this.gameTime += dt;
    this.swapCooldown=Math.max(0,this.swapCooldown-dt);
    this.elapsedLevelTime += dt;
    // Idle bark after standing still for a while (voice director enforces a long cooldown).
    this.idleTime = this.player.isMoving ? 0 : this.idleTime + dt;
    if (this.idleTime > 14) { this.idleTime = 0; voice.say(this.voiceRole, 'idle'); }
    if(this.pingTarget) {this.pingTarget.life-=dt;if(this.pingTarget.life<=0)this.pingTarget=null;}
    if(this.targetMarkArmed>0){this.targetMarkArmed=Math.max(0,this.targetMarkArmed-dt);if(!this.targetMarkArmed||!this.echo){this.targetMarkArmed=0;this.notifyHUD();}}
    const altar=this.currentLevel.playerSpawn;
    const outsideAltar=Math.hypot(this.player.x-altar.x,this.player.y-altar.y)>85;
    this.echoGrace=Math.max(0,this.echoGrace-dt);
    if(!this.boss || !outsideAltar || this.echoes.length>0) this.dissonanceSeconds=0;
    else if(this.echoGrace<=0) {
      this.dissonanceSeconds+=dt;
      if(this.dissonanceSeconds>=5) {
        this.dissonanceSeconds-=5;
        this.takeDamage(DAMAGE.dissonance);
        if(this.screen!=='playing')return;
        this.showBanner(this.language==='vi'?'Rạn vỡ ký ức: cần Echo để bảo hộ.':'Dissonance: summon Echo for protection.');
      }
    }
    const chest = this.hiddenChest;
    if (chest && chest.openedAt === null && Math.hypot(this.player.x-chest.x,this.player.y-chest.y) < 32 &&
        !getActiveObstacles(this.currentLevel.walls,this.currentLevel.doors).some(w => segmentWall(this.player,chest,w) !== null)) {
      chest.openedAt = this.elapsedLevelTime;
      const reward = chestReward(this.campaign.openHiddenChest());
      this.showBanner(this.language === 'vi' ? 'Rương bí mật · ' + reward.vi : 'Hidden chest · ' + reward.en, 4);
      this.notifyHUD();
    }
    this.trappedTime = Math.max(0, this.trappedTime - dt);
    if (this.legTimeRemaining !== null) {
      this.pickupSpawnTimer -= dt;
      if (this.pickupSpawnTimer <= 0 && !this.shardClaimedThisLeg && !this.timePickup) {
        this.pickupSpawnTimer = 1;
        this.spawnTimePickup();
      }
      if (this.timePickup && Math.hypot(this.player.x - this.timePickup.x, this.player.y - this.timePickup.y) < 30) {
        this.legTimeRemaining += SHARD_BONUS;
        this.shardClaimedThisLeg = true;
        this.timePickup = null;
        this.showBanner(this.language==='vi'?`+${SHARD_BONUS}s · Mỗi chặng chỉ có một mảnh thời gian`:`+${SHARD_BONUS}s · One time shard per leg`);
      }
    }
    this.invulnerability = Math.max(0, this.invulnerability - dt);
    this.hurtFlash=Math.max(0,this.hurtFlash-dt);
    this.updateBurn(dt);
    for(const hit of this.incomingHits)hit.life-=dt;
    this.incomingHits=this.incomingHits.filter(hit=>hit.life>0);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.skillCooldown = Math.max(0, this.skillCooldown - dt);
    this.updatePersonalSkill(dt);
    this.hasteTime=Math.max(0,this.hasteTime-dt);
    if(this.combatFlash) { this.combatFlash.time-=dt; if(this.combatFlash.time<=0)this.combatFlash=null; }
    if(this.pendingUltimate) { this.pendingUltimate.time-=dt; if(this.pendingUltimate.time<=0) { const k=this.pendingUltimate.kind; this.pendingUltimate=null; this.releaseCombatSkill(k); } }
    if(this.boss || this.isTraining) {
      this.skillDropTimer-=dt;
      if(this.skillDropTimer<=0) { this.skillDropTimer+=5; this.spawnCombatSkill(); }
      if(this.skillDrop) {
        this.skillDrop.fall=Math.min(1,this.skillDrop.fall+dt/.7);
        if(this.skillDrop.fall>=1 && Math.hypot(this.player.x-this.skillDrop.x,this.player.y-this.skillDrop.y)<34) {
          const kind=this.skillDrop.kind;this.skillDrop=null;this.collectCombatSkill(kind);
        }
      }
      if(this.fireBurnTime>0 && this.boss) { this.fireBurnTime=Math.max(0,this.fireBurnTime-dt);this.fireBurnTick-=dt;
        if(this.fireBurnTick<=0) { this.fireBurnTick+=1; this.damageCombatTarget(this.boss.x,this.boss.y,5,70); }
      }
    }
    this.updateCombo(dt);
    this.updateMagicShots(dt);
    this.updateSupport(dt);
    const enemyEchoes=[...this.echoes];
    if(this.enemies.some(e=>e.push)){const walls=getActiveObstacles(this.currentLevel.walls,this.currentLevel.doors);slidePushed(this.enemies,dt,(e,x,y)=>{const r=resolveMovement(e.x,e.y,x,y,30,30,walls);e.x=r.x;e.y=r.y;});}
    if(this.timeStop<=0)updateEnemies(this.enemies,this.currentLevel,this.player,[...enemyEchoes,...(this.supportAlly?[this.supportAlly]:[])],dt,(target,damage)=>{
      if(target.echoIndex===null)this.takeDamage(damage);
      else if(target.echoIndex>=enemyEchoes.length)this.hitSupport(damage);
      else {const echo=enemyEchoes[target.echoIndex];if(echo)this.hitEcho(echo,damage);}
    },(enemy,stage)=>{
      const distance = Math.hypot(enemy.x - this.player.x, enemy.y - this.player.y);
      sounds.playEnemyAttack(enemy.kind, stage === 'release', distance);
    });
    if(this.screen!=='playing')return;
    this.attackFlash = Math.max(0, this.attackFlash - dt);
    for (const hit of this.combatHits) hit.life -= dt;
    this.combatHits = this.combatHits.filter(hit => hit.life > 0);
    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    this.dodgeTime = Math.max(0, this.dodgeTime - dt);

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerMessage = '';
      }
    }

    // 1. Process player movement
    const effects = trapEffects(this.currentLevel.traps ?? [], this.player, this.elapsedLevelTime);
    if(this.boss?.hp&&this.boss.iceRays.some(ray=>insideIceRay(ray,this.player)))this.frostSlow=FROST_STRIKE.SLOW_TIME;
    this.slowed = effects.slowed||this.frostSlow>0;
    let moveX = 0;
    let moveY = 0;

    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) moveY -= 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) moveY += 1;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) moveX -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) moveX += 1;

    // Normalize diagonal movement
    if (moveX !== 0 && moveY !== 0) {
      const invLen = 1 / Math.SQRT2;
      moveX *= invLen;
      moveY *= invLen;
    }
    if(!moveX&&!moveY){moveX=this.gamepadMove.x;moveY=this.gamepadMove.y;}
    if (!moveX && !moveY) {
      const length = Math.hypot(this.touchMove.x, this.touchMove.y);
      if (length > 0) { moveX = this.touchMove.x / length; moveY = this.touchMove.y / length; }
    }
    if (this.ultBeam) { moveX = 0; moveY = 0; }   // planted while she fires the beam
    if (this.dodgeTime > 0) {
      if (!moveX && !moveY) {
        moveX = this.player.direction === 'right' ? 1 : this.player.direction === 'left' ? -1 : 0;
        moveY = this.player.direction === 'down' ? 1 : this.player.direction === 'up' ? -1 : 0;
      }
      moveX *= 3.6; moveY *= 3.6;
    }

    if(this.phantomDashing){moveX=0;moveY=0;}
    if (this.trappedTime > 0) { moveX = 0; moveY = 0; }
    if (this.characterClass === 'assassin' && this.dodgeTime <= 0) {
      const rate = (moveX || moveY) ? .06 : .08;
      const blend = 1 - Math.exp(-dt / rate);
      this.assassinVelocity.x += (moveX - this.assassinVelocity.x) * blend;
      this.assassinVelocity.y += (moveY - this.assassinVelocity.y) * blend;
      moveX = Math.abs(this.assassinVelocity.x) < .01 ? 0 : this.assassinVelocity.x;
      moveY = Math.abs(this.assassinVelocity.y) < .01 ? 0 : this.assassinVelocity.y;
    }
    if (this.recoil.distance > 0) {
      moveX = moveY = 0;
      const obstacles = getActiveObstacles(this.currentLevel.walls, this.currentLevel.doors);
      let travel = Math.min(this.recoil.distance, 900 * dt);
      this.recoil.distance -= travel;
      while (travel > 0) {
        const step = Math.min(6, travel);
        const tx = this.player.x + this.recoil.x * step, ty = this.player.y + this.recoil.y * step;
        const next = resolveMovement(this.player.x, this.player.y, tx, ty, 24, 24, obstacles);
        if (Math.abs(next.x-tx) + Math.abs(next.y-ty) > .01) { this.recoil.distance = 0; break; }
        this.player.x = tx;
        this.player.y = ty;
        travel -= step;
      }
    }
    const isMoving = moveX !== 0 || moveY !== 0;
    this.player.isMoving = isMoving;

    if (isMoving) {
      // Determine facing direction
      if (Math.abs(moveX) > Math.abs(moveY)) {
        this.player.direction = moveX > 0 ? 'right' : 'left';
      } else {
        this.player.direction = moveY > 0 ? 'down' : 'up';
      }

      // Footstep sound tick
      if (Math.random() < 0.08) {
        sounds.playFootstep();
      }

      // Calculate target position
      const targetX = this.player.x + moveX * this.player.speed * Math.min(effects.speedMultiplier,this.frostSlow>0?FROST_STRIKE.SLOW:1) * dt;
      const targetY = this.player.y + moveY * this.player.speed * Math.min(effects.speedMultiplier,this.frostSlow>0?FROST_STRIKE.SLOW:1) * dt;

      // Obstacle collision resolution (walls and closed doors)
      const obstacles = getActiveObstacles(
        this.currentLevel.walls,
        this.currentLevel.doors
      );
      const resolved = resolveMovement(
        this.player.x,
        this.player.y,
        targetX,
        targetY,
        24,
        24,
        obstacles
      );
      this.player.x = resolved.x;
      this.player.y = resolved.y;
    }
    // 2. Update Recording if active
    if (this.recorder.getStatus() === 'recording') {
      const recResult = this.recorder.updateRecording(
        dt * 1000,
        this.player.x,
        this.player.y,
        this.player.direction,
        this.player.isMoving
      );
      if (recResult.autoStopped) {
        sounds.playRecordStop();
        this.showBanner('Đã ghi đủ 8 giây. Nhấn E để gọi Echo.');
      }
    }

    // 3. Update Echo if active
    const selected=this.echo;
    for(const active of [...this.echoes]) {
    this.selectedEcho=this.echoes.indexOf(active);
    const fighting = this.echo ? this.updateEchoCombat(this.echo, dt) : false;
    if(this.echo&&!fighting&&this.activeEchoRunes.has('regen'))this.echo.stability=Math.min(100,(this.echo.stability??100)+2*dt);
    if (this.echo && !fighting && this.echo.status === 'replaying') {
      this.echo.elapsedMs += dt * 1000;
      while(this.echo && (this.echo.events?.[this.echo.nextEvent??0]?.time??Infinity)<=this.echo.elapsedMs) {
        const event=this.echo.events![this.echo.nextEvent??0];
        this.echo.nextEvent=(this.echo.nextEvent??0)+1;
        this.replayEchoEvent(event);
      }
      const sample = interpolateSample(
        this.echo.samples,
        this.echo.elapsedMs
      );

      const obstacles = getActiveObstacles(
        this.currentLevel.walls,
        this.currentLevel.doors
      );
      const resolvedEcho = resolveMovement(
        this.echo.x,
        this.echo.y,
        sample.x,
        sample.y,
        24,
        24,
        obstacles
      );

      this.echo.x = resolvedEcho.x;
      this.echo.y = resolvedEcho.y;
      this.echo.direction = sample.direction;
      this.echo.isMoving = sample.isMoving;

      if (sample.isFinished && this.echo.status === 'replaying') {
        this.echo.status = 'finished';
        this.echo.isMoving = false;
        // Echo reached final position!
        this.renderer.particles.emit(
          this.echo.x,
          this.echo.y,
          10,
          '#22d3ee',
          30,
          2.5,
          0.4
        );
      }
    }
    if((this.boss||this.enemies.length) && this.echo) {
      this.echo.aggroTime=Math.max(0,(this.echo.aggroTime??0)-dt);
    }
    if(this.echo?.status==='paused' || this.echo?.status==='finished') {
      this.hitEcho(this.echo, dt*(this.echo.status==='paused'?(this.boss?8:1.5):0));
    }

    }
    this.selectedEcho=Math.max(0,selected?this.echoes.indexOf(selected):0);

    // 4. Update Renderer animations & particles
    this.renderer.update(dt, this.player.isMoving);

    // Rune wards must be cleared before they count as a checkpoint or a held switch.
    for(const plate of this.currentLevel.plates)plate.wardLocked=!!plate.wardEnemyIds?.some(id=>this.enemies.some(e=>e.id===id&&e.hp>0));
    // 5. Update Pressure Plates
    const plateUpdates = updatePressurePlates(
      this.currentLevel.plates,
      this.player,
      this.echoes,
      dt
    );
    if (plateUpdates.activatedIds.length > 0) {
      sounds.playPlateActivate();
      for (const id of plateUpdates.activatedIds) {
        this.discoveredRunes.add(id);
        const pl = this.currentLevel.plates.find((p) => p.id === id);
        if (pl) {
          this.renderer.particles.emit(
            pl.x + pl.width / 2,
            pl.y + pl.height / 2,
            12,
            '#22d3ee',
            50,
            3,
            0.5
          );
        }
      }
    }
    if (plateUpdates.deactivatedIds.length > 0) {
      sounds.playPlateDeactivate();
    }

    // Remember every valid activation, including Echoes and runes reached out
    // of order. Releasing a relay rune must not erase its completed checkpoint.
    const previousCheckpoint = this.checkpointIndex;
    while (this.checkpointIndex < this.currentLevel.plates.length &&
      this.discoveredRunes.has(this.currentLevel.plates[this.checkpointIndex].id)) this.checkpointIndex++;
    if (this.checkpointIndex > previousCheckpoint) {
      this.echoCharges = Math.min(this.echoLimit - (this.echoFreeSummon ? 1 : 0), this.echoCharges + this.checkpointIndex - previousCheckpoint);
      if (!this.isPracticeGround) this.legTimeRemaining = puzzleBalance(this.currentLevel.id).legSeconds;
      this.shardClaimedThisLeg = false; this.timePickup = null;
      this.pickupSpawnTimer = puzzleBalance(this.currentLevel.id).shardInterval * (.7 + .6 * Math.random());
      this.showBanner(this.checkpointIndex < this.currentLevel.plates.length
        ? (this.language==='vi'?`Chặng mới ${puzzleBalance(this.currentLevel.id).legSeconds}s · Đến rune ${this.checkpointIndex+1}!`:`New leg · ${puzzleBalance(this.currentLevel.id).legSeconds}s · Reach rune ${this.checkpointIndex + 1}!`)
        : (this.language==='vi'?'Kiểm tra các ấn ở cổng cuối rồi đi qua!':'Check the final gate’s runes, then cross!'));
    }

    // 6. Update Security Doors
    // Movement used the previous panel positions. Record the crossing before
    // releasing runes or a pulse can close the gate during this update.
    const finalGate = this.currentLevel.doors.at(-1);
    if (finalGate && crossedGateTowardExit(finalGate, this.currentLevel.exit, beforeMove, this.player)) this.finalGateCrossed = true;
    const doorUpdates = updateSecurityDoors(
      this.currentLevel.doors,
      this.currentLevel.plates,
      this.player,
      this.echoes,
      dt,
      3.5,
      this.elapsedLevelTime
    );
    if (doorUpdates.openedDoorIds.length > 0) {
      sounds.playDoorOpen();
    }
    if (doorUpdates.closedDoorIds.length > 0) {
      sounds.playDoorClose();
    }

    // 7. Check Exit Portal Victory Condition
    const afterMove = trapEffects(this.currentLevel.traps ?? [], this.player, this.elapsedLevelTime);
    this.slowed = afterMove.slowed||this.frostSlow>0;
    if (afterMove.damage && this.invulnerability <= 0) {
      this.trappedTime = Math.max(this.trappedTime, 0.25);
      this.takeDamage(DAMAGE.trap);
    }
    for (const hazard of this.currentLevel.hazards ?? []) {
      const active = (this.elapsedLevelTime + hazard.offset) % hazard.period < 0.9;
      if (active && Math.hypot(this.player.x - hazard.x, this.player.y - hazard.y) < hazard.radius + 10) this.takeDamage(DAMAGE.hazard);
    }
    if (this.screen !== 'playing') return;
    if (this.boss && this.boss.hp > 0) {
      const previousPhase=this.boss.phase;
      const boss = this.boss;
      const normalBossEchoes=[...this.echoes];
      const bossEchoes = [...normalBossEchoes,...(this.supportAlly?[this.supportAlly]:[])];
      const echoTarget = (Math.floor((boss.attackIndex??0)/2)%2===0?bossEchoes:[]).slice().sort((a,b)=>Math.hypot(a.x-boss.x,a.y-boss.y)-Math.hypot(b.x-boss.x,b.y-boss.y))[0]??null;
      const burstBefore = boss.burstRemaining;
      const bossX = boss.x, bossY = boss.y;
      let bossDamage=0;
      const bossHit = this.timeStop > 0 ? false : updateBoss(boss, echoTarget??this.player, dt, this.currentLevel.plates.some(p => p.isPressed), this.player, bossEchoes, (index,damage) => {
        if(index>=normalBossEchoes.length)this.hitSupport(damage);else{const echo=normalBossEchoes[index];if(echo)this.hitEcho(echo,damage);}
      }, damage=>{bossDamage=Math.max(bossDamage,damage);},()=>{this.frostSlow=FROST_STRIKE.SLOW_TIME;},this.dodgeTime>0);
      if (boss.kind !== 'demon' && this.timeStop <= 0) this.summonFromPillars(dt);
      if (boss.kind!=='demon'&&this.boss.phase > this.lastBossPhase) voice.say('guardian', 'event', { id: `phase${this.boss.phase}` });
      this.lastBossPhase = this.boss.phase;
      this.bossStepDistance += Math.hypot(boss.x - bossX, boss.y - bossY);
      if (this.bossStepDistance >= 42) {
        this.bossStepDistance %= 42;
        sounds.playGuardianStep();
      }
      // Play cues on the attack transitions, even if the strike misses the player.
      if (boss.mode === 'warning' && this.lastBossMode !== 'warning') {
        sounds.playGuardianAttack(boss.attack, false, boss.phase);
        if(boss.kind!=='demon')voice.say('guardian', 'attack', { chance: 0.45, cooldown: 5, priority: 3, alignEnd: Math.max(0.3, this.boss.timer) });
      }
      if (boss.mode === 'strike' && this.lastBossMode === 'warning') sounds.playGuardianAttack(boss.attack, true, boss.phase);
      if (boss.mode === 'strike' && boss.attack === 'volley' && boss.burstRemaining < burstBefore) sounds.playGuardianVolley();
      this.lastBossMode = this.boss.mode;
      if (burstBefore <= 0 && this.boss.burstRemaining > 0) voice.say('guardian', 'skill', { chance: 0.6, cooldown: 9 });
      if (boss.kind === 'demon' && boss.demon) {
        if (boss.mode === 'ritual' && boss.demon.leapDuration && boss.demon.modeAge >= boss.demon.leapDuration && !boss.demon.leapLanded) {
          boss.demon.leapLanded = true;
          sounds.playGuardianLanding();
          this.hitFeel.shake = HIT_FEEL.SHAKE_TIME * 1.5;
        }
        if (boss.demon.slamShake) {
          boss.demon.slamShake = false;
          sounds.playGuardianLanding();
          this.hitFeel.shake = HIT_FEEL.SHAKE_TIME * 1.25;
        }
        if (boss.demon.summonPending && boss.demon.summonPending > 0) {
          const spawnCount = boss.demon.summonPending;
          boss.demon.summonPending = 0;
          this.spawnMagmaMinions(spawnCount);
        }
      }
      if (boss.kind!=='demon'&&!this.bossLowVoiced && this.boss.hp > 0 && this.boss.hp < this.boss.maxHp * 0.15) { this.bossLowVoiced = true; voice.say('guardian', 'lowHealth'); }
      if (bossHit) {
        // A decoy redirects attacks; it never makes the player immune to stray projectiles.
        this.takeDamage(Math.round(bossDamage * BOSS_PLAYER_DAMAGE[boss.kind==='demon'?'demon':'guardian']));
      }
      if(this.boss.phase!==previousPhase)this.echoCharges=Math.max(1,this.echoCharges);
    } else if (this.currentLevel.id === 6 && !this.boss) {
      this.updateFrostPrelude(dt);
    } else if (this.currentLevel.id === 13) {
      if (!this.boss) this.updateDemonPrelude(dt);
    } else if (this.exitOpen && checkExitReached(this.player.x, this.player.y, this.currentLevel.exit)) {
      this.exitTravelRemaining = .7;
    }
  }

  private updateDemonPrelude(dt: number) {
    const slime = this.enemies.find(enemy => enemy.id === EMBER_SLIME_ID);
    if (!slime || slime.hp > 0) return;
    this.demonPreludeWait += dt;
    if (this.demonPreludeWait < .48) return;

    this.boss = createDemonBoss();
    this.boss.x = slime.x;
    this.boss.y = slime.y;
    this.echoCharges = Math.max(this.echoCharges, 1);
    this.bossIntroduction = true;
    this.heldKeys.clear();
    this.notifyHUD();
  }

  /** Standing ice pillars summon Frost Crystals (logic/pillarSummon.ts, rendering/frostCrystal.ts): they see the hero anywhere on the map. */
  private summonFromPillars(dt: number) {
    if (!this.boss) return;
    const alive = this.enemies.filter(e => e.hp > 0 && e.id.startsWith('frost-crystal-')).length;
    const batch = stepPillarSummons(this.pillarClocks, this.boss.pillars, bossSegment(this.boss), alive, dt);
    batch.forEach((i, at) => {
      const pillar = this.boss!.pillars[i];
      const n = batch.filter(j => j === i).length, k = batch.slice(0, at).filter(j => j === i).length;   // this crystal is the k-th of n from its pillar
      this.enemies.push(this.newFrostCrystal(pillar, k === 0, k, n));
      pillar.hitFlash = .3;
      if (k === 0) this.renderer.emitMagic('sparkle', pillar.x, pillar.y - 20, 55);
      if (!this.pillarsSummoned) {
        this.pillarsSummoned = true;
        this.showBanner(this.language === 'vi' ? 'Trụ băng triệu hồi Pha Lê Băng · Phá trụ để chặn lại!' : 'The ice pillars summon Frost Crystals · Break the pillars!', 2.6);
      }
    });
  }

  /** A Frost Crystal stepping out of a pillar toward the middle of the arena, in a burst of snowflakes (pixelfx ice/snowflake-burst). */
  private newFrostCrystal(pillar: { x: number; y: number }, audible = true, k = 0, n = 1): Enemy {
    const a = Math.atan2(360 - pillar.y, 640 - pillar.x) + (k - (n - 1) / 2) * .5;   // several from one pillar fan out
    const x = Math.max(50, Math.min(1230, pillar.x + Math.cos(a) * 62)), y = Math.max(50, Math.min(670, pillar.y + Math.sin(a) * 48));
    this.spawnPfx('snowflake-burst', x, y + 6, { scale: .6 });
    if (audible) sounds.playFrostBurst();
    const hp = Math.round(PILLAR_SUMMON.HP * encounterBalance(6).health);
    return {
      id: `frost-crystal-${++this.frostSlimes}`, kind: 'skull', seesAll: true, x, y, homeX: x, homeY: y, hp, maxHp: hp,
      mode: 'chase', timer: .6, targetX: this.player.x, targetY: this.player.y, facingLeft: this.player.x < x, hitFlash: .35,
      deathAge: 0, targetId: null, slimeHue: PILLAR_SUMMON.HUE,
    };
  }

  /** Level 6 opens with Frost Crystals only. Once FROST_PRELUDE_KILLS are shattered (and have finished breaking), the two left fuse
   *  into the Guardian: BossIntro plays the fusion (FrostCrystalFusion), then the Guardian's own entrance. */
  private updateFrostPrelude(dt: number) {
    const shattered = this.enemies.filter(e => e.id.startsWith('frost-crystal-') && e.hp <= 0).length;
    if (shattered < FROST_PRELUDE_KILLS) return;
    this.frostPreludeWait += dt;
    if (this.frostPreludeWait >= .7) this.awakenGuardian();
  }

  private awakenGuardian() {
    this.boss = createBoss();
    this.enemies = this.enemies.filter(e => !e.id.startsWith('frost-crystal-'));   // the survivors became the Guardian
    this.pillarClocks = newPillarClocks();
    this.bossIntroduction = true;
    this.heldKeys.clear();
    this.notifyHUD();
  }

  public spawnMagmaMinions(count: number) {
    const liveMinions = this.enemies.filter(e => e.hp > 0 && e.id.startsWith('magma-skull-')).length;
    const toSpawn = Math.min(count, Math.max(0, 6 - liveMinions));
    if (toSpawn <= 0) return;

    const fissures = [
      { x: 280, y: 220 },
      { x: 1000, y: 220 },
      { x: 320, y: 520 },
      { x: 960, y: 520 },
      { x: 640, y: 160 },
      { x: 640, y: 560 },
    ];

    const maxHp = Math.round(ENEMY_STATS.skull.hp * encounterBalance(this.currentLevel.id).health);
    sounds.playGuardianVolley();
    for (let i = 0; i < toSpawn; i++) {
      const fissure = fissures[(Math.floor(Math.random() * fissures.length) + i) % fissures.length];
      const offsetX = (Math.random() - 0.5) * 50;
      const offsetY = (Math.random() - 0.5) * 50;
      const spawnX = Math.max(160, Math.min(1120, fissure.x + offsetX));
      const spawnY = Math.max(160, Math.min(580, fissure.y + offsetY));

      const minion: Enemy = {
        id: `magma-skull-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        kind: 'skull',
        x: spawnX,
        y: spawnY,
        homeX: spawnX,
        homeY: spawnY,
        hp: maxHp,
        maxHp,
        mode: 'chase',
        timer: 0.15 + i * 0.1,
        targetX: this.player.x,
        targetY: this.player.y,
        facingLeft: this.player.x < spawnX,
        hitFlash: 0.35,
        deathAge: 0,
        targetId: null,
      };
      this.enemies.push(minion);
    }
    this.showBanner(this.language === 'vi' ? 'QUỶ TÂM HỎA TRIỆU HỒI ĐÀN QUỶ LỬA!' : 'MAGMA DEMON SUMMONS FIERY SKULLS!', 2.2);
  }

  private handleVictory() {
    if(this.screen!=='playing')return;
    if(this.isTraining){this.goToLobby();return;}   // no rating, reward or progress
    if(!this.isChristmasTrail){
      this.campaign.recordHeroClear(this.characterClass,this.currentLevel.id);
      this.lastRating = this.campaign.completeLevel(this.currentLevel.id, this.elapsedLevelTime);
      this.lastRuneReward=this.campaign.lastRuneDrop;
      this.lastReward = this.campaign.award(this.currentLevel.id) ? this.currentLevel.id : null;
    }
    this.screen = 'victory';
    document.body.dataset.state = 'gameover';
    sounds.playVictory();
    voice.say(this.voiceRole, 'victory', { delay: 0.3 });
    this.renderer.particles.emit(
      this.currentLevel.exit.x + this.currentLevel.exit.width / 2,
      this.currentLevel.exit.y + this.currentLevel.exit.height / 2,
      40,
      '#10b981',
      100,
      4,
      1.0
    );
    this.notifyHUD();
  }

  private render() {
    if (!this.ctx || !this.canvas) return;

    this.renderer.stage.levelTime = this.elapsedLevelTime;
    this.renderer.stage.reducedMotion = this.reducedMotion;
    this.renderer.stage.exitOpen = this.exitOpen;
    this.renderer.render(
      this.ctx,
      this.canvas.width,
      this.canvas.height,
      this.boss || this.currentLevel.id === 13 ? { ...this.currentLevel, exit: { ...this.currentLevel.exit, x: -300, y: -300 } } : this.currentLevel,
      // All heroes are drawn by renderAdventure after the stage walls, including idle Aeris.
      {...this.player,x:-1000,y:-1000},
      null,
      this.recorder.getStatus() === 'recording',
      this.recorder.getDuration(),
      this.recorder.getSamples(),
      this.gameTime
    );
    renderAdventure(this.ctx, this, this.elapsedLevelTime);
    const t = this.elapsedLevelTime;
    if(t<1.3) drawPortalEnergy(this.ctx,this.currentLevel.playerSpawn.x,this.currentLevel.playerSpawn.y,t,Math.max(0,1-t/1.3),this.reducedMotion);
    for(const effect of this.summonEffects) drawPortalEnergy(this.ctx,effect.x,effect.y,1-effect.life,effect.life,this.reducedMotion);
    const exit = this.currentLevel.exit, open = this.renderer.stage.exitOpen && !this.boss;
    if(open && this.exitOpenedAt===null) this.exitOpenedAt=t;
    if(!open) this.exitOpenedAt=null;
    if(open) drawPortalEnergy(this.ctx,exit.x+exit.width/2,exit.y+exit.height/2,t-this.exitOpenedAt!,this.exitTravelRemaining>0?1:.6,this.reducedMotion,true);
    if (this.usesExplorationFog) this.explorationFog.draw(this.ctx, this.player, this.reducedMotion ? 0 : t);
    drawTutorialObjective(this.ctx, this);
    if(this.hurtFlash>0){
      this.ctx.save();const g=this.ctx.createRadialGradient(this.canvas.width/2,this.canvas.height/2,this.canvas.height*.25,this.canvas.width/2,this.canvas.height/2,this.canvas.width*.65);
      g.addColorStop(0,'#b8321800');g.addColorStop(1,`rgba(196,48,24,${this.hurtFlash/.28*.45})`);
      this.ctx.fillStyle=g;this.ctx.fillRect(0,0,this.canvas.width,this.canvas.height);this.ctx.restore();
    }
    finishPixelFrame(this.ctx,this.canvas);
  }

  private lootSnapshot: { items:number[]; runes:number[] } | undefined;
  private newLoot = { items:false, runes:false };

  public markLootSeen(group: 'items' | 'runes') {
    if (!this.newLoot[group]) return;
    this.newLoot[group] = false;
    this.notifyHUD();
  }

  private notifyHUD() {
    if (this.onHUDChange) {
      const loot = {
        items: [...SHOP_ITEMS.map(({id})=>this.campaign.shopStock(id)),this.campaign.chestKeys,this.campaign.whiteCrystals,this.campaign.mysticCrystals],
        runes: ECHO_RUNES.map(({id})=>this.campaign.echoRunes[id]??0),
      };
      const previousLoot = this.lootSnapshot;
      if (previousLoot) {
        for (const group of ['items','runes'] as const) {
          if (loot[group].some((count,index)=>count>previousLoot[group][index])) this.newLoot[group]=true;
        }
      }
      this.lootSnapshot = loot;
      const finalGate = this.currentLevel.doors.at(-1);
      const echoState: EchoStatus = this.echo?.status??'none';

      this.onHUDChange({
        trailAction: trailObjective(this)?.action,
        echoLessonOpen: this.echoLessonOpen,
        guideTopic:this.tutorialEnabled && (this.showHints || this.guides.libraryOpen) ? this.guides.active : null,
        guideLibrary:this.tutorialEnabled&&this.guides.libraryOpen,
        screen: this.screen,
        missionBriefing:this.missionBriefing,
        levelName: this.currentLevel.name,
        levelSubtitle: this.currentLevel.subtitle,
        recordingStatus: this.recorder.getStatus(),
        recordingTimeRemaining: this.recorder.getRemainingTimeMs(),
        echoStatus: echoState,
        echoCount: this.echoes.length,
        echoList: this.echoes.map(e => ({ stability: e.stability ?? 100, status: e.status })),
        selectedEcho: this.selectedEcho,
        swapCooldown: this.swapCooldown,
        targetMarkArmed: this.targetMarkArmed > 0,
        echoCharges: this.availableEchoCharges,
        echoStability: this.echo?.stability??0,
        echoElapsedMs: this.echo?.elapsedMs??0,
        echoDurationMs: this.echo?.samples.at(-1)?.time??this.recorder.getDuration(),
        echoEvents: this.echo?.events??this.recorder.getEvents(),
        dissonanceSeconds: this.dissonanceSeconds,
        isMuted: sounds.getMuted(),
        bannerMessage: this.bannerMessage,
        elapsedLevelTime: this.elapsedLevelTime,
        completed: [...this.campaign.completed],
        lastReward: this.lastReward,
        newItems:this.newLoot.items,newRunes:this.newLoot.runes,
        hunt:this.hunt?{wave:this.hunt.wave,waveTime:this.hunt.waveTime,waveBanner:this.hunt.waveBanner,level:this.hunt.level,xp:this.hunt.xp,tickets:this.hunt.tickets,coins:this.hunt.coins,kills:this.hunt.kills,choices:this.hunt.choices?[...this.hunt.choices]:null,offerKind:this.hunt.offerKind,stacks:{...this.hunt.stacks},over:this.hunt.state==='over',rerolls:this.hunt.rerolls,xpPulse:this.huntXpPulse,hero:this.hunt.hero}:undefined,huntResult:this.huntResult??undefined,noelTickets:this.campaign.noelTickets,
        lastRuneReward:this.lastRuneReward,echoRunes:{...this.campaign.echoRunes},runeLoadout:[...this.campaign.runeLoadout],activeEchoRunes:[...this.activeEchoRunes],spentRuneSlots:[...this.spentRuneSlots],pendingRuneChoices:[...this.campaign.pendingRuneChoices],enemiesRemaining:this.enemies.filter(e=>e.hp>0&&e.kind!=='dummy').length,training:this.isTraining,
        health: this.health,maxHealth:this.maxHealth,supplies:{...this.campaign.supplies},chanceCharges:this.campaign.chanceCharges,aidUnlocked:this.campaign.aidUnlocked,usedSupplies:[...this.usedSupplies],
        itemLoadout: [...this.campaign.itemLoadout], carriedItems: [...this.carriedItems], preparingBattle: !!this.pendingBattleStart,
        bossHp: this.boss?.hp ?? 0,bossMaxHp:this.boss?.maxHp??GUARDIAN_HP,bossKind:this.boss?.kind,
        bossPhase: this.boss?.phase ?? 0,
        bossIntroduction:this.bossIntroduction,bossAction:this.boss?.attack,
        bossVulnerable: this.boss ? (this.boss.kind === 'demon' ? ((this.boss.demon?.stunned ?? 0) > 0 || (this.boss.mode === 'recover' && (this.boss.demon?.heatShield ?? 0) === 0)) : (this.boss.mode === 'recover' && this.boss.armor === 0)) : false,
        demonHeatShield: this.boss?.kind === 'demon' && (this.boss.demon?.heatShield ?? 0) > 0,
        demonStunned: this.boss?.kind === 'demon' && (this.boss.demon?.stunned ?? 0) > 0,
        demonRitual: this.boss?.kind === 'demon' && this.boss.mode === 'ritual',
        attackCooldown: this.attackCooldown,
        dodgeCooldown: this.dodgeCooldown,
        legTimeRemaining: this.legTimeRemaining,
        checkpointIndex: this.checkpointIndex,
        checkpointCount: this.currentLevel.plates.length,
        legTimeBudget: puzzleBalance(this.currentLevel.id).legSeconds,
        runesHeld: this.currentLevel.plates.filter(p => p.isPressed && finalGate?.requiredPlates.includes(p.id)).length,
        runesRequired: finalGate?.requiredPlates.length ?? 0,
        finalGateCrossed: this.finalGateCrossed,
        exitOpen: this.exitOpen,
        exitBlockingEnemiesRemaining: this.exitBlockingEnemies.length,
        finalGateNeedsRelease: this.checkpointIndex >= this.currentLevel.plates.length && this.currentLevel.plates.some(p => p.id === finalGate?.releasedPlate && p.isPressed),
        slowed: this.slowed,frostSlow:this.frostSlow,
        defeatReason: this.defeatReason,
        volume: sounds.getVolume(),
        reducedMotion: this.reducedMotion,
        voiceVolume: sounds.getVoiceVolume(),
        effectsVolume: sounds.getEffectsVolume(),
        musicVolume: sounds.getMusicVolume(),
        showHints: this.showHints,
        devUnlocked: this.devUnlocked,
        language: this.language,
        characterClass: this.characterClass,outfits:getOutfits(),ownedNoelSkins:[...this.campaign.ownedNoelSkins],ownedOutfits:[...this.campaign.ownedOutfits],weapons:getWeapons(),ownedWeapons:[...this.campaign.ownedWeapons],
        weapon: this.weapon,
        coins: this.campaign.coins,
        heroRanks: {...this.campaign.heroRanks},
        heroUpgradeSpent: {...this.campaign.heroUpgradeSpent},
        timeItems: this.campaign.timeItems,
        limitRings: this.campaign.limitRings,
        chestKeys: this.campaign.chestKeys,whiteCrystals:this.campaign.whiteCrystals,mysticCrystals:this.campaign.mysticCrystals,
        echoLimit: this.echoLimit,
        limitRingActive: this.limitRingActive,
        bestStars: { ...this.campaign.bestStars },
        lastRating: this.lastRating,
        skillCooldown: this.skillCooldown,mana:this.mana.value,maxMana:this.mana.max,skillManaCost:this.personalSkillManaCost,rage:this.rage.value,maxRage:RAGE.MAX,hasUltimate:this.hasUltimate,
        mechanicalOwned: this.campaign.mechanicalOwned,
        loadingLevel: this.pendingLevel ? levelAt(this.pendingLevel.idx).id : null,
        loadingFromMenu: this.loadingFromMenu,
        bossArmor: this.boss?.armor??0,
        pillarsRemaining: this.boss?.pillars.filter(p=>p.hp>0).length??0,
        crystalsShattered: this.currentLevel.id===6&&!this.boss?this.enemies.filter(e=>e.id.startsWith('frost-crystal-')&&e.hp<=0).length:undefined,
        bossShieldAt: this.boss&&this.boss.kind!=='demon'?bossShieldFloor(this.boss):0,
        activeBuff: this.hasteTime>0?`${this.language==='vi'?'Tốc chém':'Haste'} ${this.hasteTime.toFixed(1)}s`:this.stoneShield>0?`${this.language==='vi'?'Khiên đá':'Stone shield'} ${this.stoneShield} HP`:this.armorShield>0?`${this.language==='vi'?'Giáp':'Armor'} ${this.armorShield} HP`:'',
        skillDrop: this.skillDrop?.kind??null,
      });
    }
  }
}
