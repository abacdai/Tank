import type { PowerUpType, TankPalette, TankSkinId } from '../shared/gameTypes.ts';

const WEAPON_TINT: Record<PowerUpType, string> = {
  LASER: '#D93829',
  TRIPLE: '#D97706',
  MISSILE: '#2563EB',
  GATLING: '#374151',
  SHIELD: '#059669',
  MINE: '#B45309',
  PHASE_BOMB: '#7C3AED',
  SPEED: '#0891B2',
  EMP: '#00E5FF',
  TELEPORT: '#D946EF',
  OVERDRIVE: '#FACC15',
};

export type CustomBarrelStyle =
  | 'classic_cannon'
  | 'royal_gold'
  | 'camo_sniper'
  | 'stealth_rail'
  | 'bat_launcher'
  | 'arc_repulsor'
  | 'web_shooter'
  | 'star_cannon'
  | 'lightning_fork'
  | 'hulk_mortar'
  | 'heat_emitter'
  | 'claw_twin'
  | 'katana_twin'
  | 'symbiote_maw'
  | 'twin_exhaust'
  | 'beam_rifle'
  | 'turbo_split'
  | 'siren_baton'
  | 'candy_cane'
  | 'ufo_abductor'
  | 'time_bell'
  | 'banana_peeler'
  | 'flame_95'
  | 'green_pipe'
  | 'ecto_nozzle'
  | 'bubble_wand'
  | 'acorn_mortar'
  | 'flower_tube'
  | 'pizza_paddle'
  | 'steam_funnel'
  | 'bow_wand'
  | 'rainbow_prism'
  | 'dino_jaw'
  | 'dragon_flame'
  | 'shark_torpedo'
  | 'scorpion_stinger'
  | 'spider_laser'
  | 'phoenix_lance'
  | 'bee_stinger'
  | 'kraken_tentacle'
  | 'beetle_pincer'
  | 'tiger_fang'
  | 'rocket_nozzle'
  | 'rover_arm'
  | 'photon_wing'
  | 'saturn_dish'
  | 'void_funnel'
  | 'lunar_truss'
  | 'ice_shard'
  | 'superlaser'
  | 'plasma_coil'
  | 'solar_needle'
  | 'pirate_cannon'
  | 'viking_axe'
  | 'genie_lamp'
  | 'witch_wand'
  | 'cobra_staff'
  | 'katana_single'
  | 'jade_dragon'
  | 'kunai_barrel'
  | 'ankh_scepter'
  | 'wukong_staff'
  | 'cheese_peel'
  | 'burger_skewer'
  | 'boba_straw'
  | 'chopsticks'
  | 'frosting_tip'
  | 'chili_jet'
  | 'waffle_swirl'
  | 'melon_blaster'
  | 'ramen_sticks'
  | 'croissant_horn'
  | 'jackhammer'
  | 'sub_torpedo'
  | 'air_turbine'
  | 'burner_jets'
  | 'boiler_pipe'
  | 'water_cannon'
  | 'medic_blaster'
  | 'crane_boom'
  | 'hydro_jet'
  | 'brass_gondola';

interface BarrelSpec {
  style: CustomBarrelStyle;
  primary: string;
  accent: string;
  len?: number;
}

/**
 * Guaranteed exhaustive mapping covering ALL 100 TankSkinId entries.
 */
const SKIN_BARREL_MAP: Record<TankSkinId, BarrelSpec> = {
  // Classic (4)
  classic: { style: 'classic_cannon', primary: '#242830', accent: '#64748B', len: 23 },
  golden_tank: { style: 'royal_gold', primary: '#F59E0B', accent: '#FEF08A', len: 24 },
  camo_tank: { style: 'camo_sniper', primary: '#3F6212', accent: '#A3E635', len: 25 },
  stealth_tank: { style: 'stealth_rail', primary: '#0F172A', accent: '#2DD4BF', len: 24 },

  // Superhero (15)
  batmobile: { style: 'bat_launcher', primary: '#1E293B', accent: '#FACC15', len: 23 },
  iron_car: { style: 'arc_repulsor', primary: '#B91C1C', accent: '#38BDF8', len: 23 },
  spider_buggy: { style: 'web_shooter', primary: '#DC2626', accent: '#FFFFFF', len: 23 },
  cap_shield: { style: 'star_cannon', primary: '#1D4ED8', accent: '#EF4444', len: 23 },
  flash_bolt: { style: 'lightning_fork', primary: '#DC2626', accent: '#FACC15', len: 24 },
  hulk_smash: { style: 'hulk_mortar', primary: '#166534', accent: '#A855F7', len: 23 },
  thor_thunder: { style: 'lightning_fork', primary: '#64748B', accent: '#38BDF8', len: 24 },
  ranger_zord: { style: 'star_cannon', primary: '#EF4444', accent: '#FACC15', len: 24 },
  superman_jet: { style: 'heat_emitter', primary: '#2563EB', accent: '#EF4444', len: 24 },
  wonder_chariot: { style: 'royal_gold', primary: '#D97706', accent: '#DC2626', len: 24 },
  panther_claws: { style: 'claw_twin', primary: '#18181B', accent: '#C084FC', len: 24 },
  deadpool_taco: { style: 'katana_twin', primary: '#18181B', accent: '#EF4444', len: 24 },
  venom_jeep: { style: 'symbiote_maw', primary: '#09090B', accent: '#F8FAFC', len: 23 },
  optimus_rig: { style: 'twin_exhaust', primary: '#94A3B8', accent: '#2563EB', len: 23 },
  gundam_rx: { style: 'beam_rifle', primary: '#F8FAFC', accent: '#EC4899', len: 25 },

  // Supercar (15)
  f1: { style: 'turbo_split', primary: '#18181B', accent: '#EF4444', len: 23 },
  lamborghini: { style: 'turbo_split', primary: '#334155', accent: '#FACC15', len: 23 },
  ferrari: { style: 'turbo_split', primary: '#450A0A', accent: '#FACC15', len: 23 },
  bugatti: { style: 'turbo_split', primary: '#0F172A', accent: '#38BDF8', len: 23 },
  porsche: { style: 'turbo_split', primary: '#475569', accent: '#2563EB', len: 23 },
  cybertruck: { style: 'stealth_rail', primary: '#94A3B8', accent: '#2DD4BF', len: 24 },
  police_gt: { style: 'siren_baton', primary: '#18181B', accent: '#3B82F6', len: 23 },
  drift_jdm: { style: 'turbo_split', primary: '#3B0764', accent: '#EC4899', len: 23 },
  mclaren: { style: 'turbo_split', primary: '#18181B', accent: '#F97316', len: 23 },
  koenigsegg: { style: 'turbo_split', primary: '#334155', accent: '#0EA5E9', len: 23 },
  aston_gt: { style: 'camo_sniper', primary: '#475569', accent: '#E2E8F0', len: 24 },
  gtr_nismo: { style: 'twin_exhaust', primary: '#334155', accent: '#DC2626', len: 23 },
  mustang_gt: { style: 'twin_exhaust', primary: '#1E293B', accent: '#60A5FA', len: 23 },
  gold_royce: { style: 'royal_gold', primary: '#EAB308', accent: '#FEF08A', len: 24 },
  f1_neon: { style: 'stealth_rail', primary: '#0F172A', accent: '#22D3EE', len: 24 },

  // Cartoon (16)
  santa: { style: 'candy_cane', primary: '#FFFFFF', accent: '#DC2626', len: 23 },
  ufo: { style: 'ufo_abductor', primary: '#334155', accent: '#38BDF8', len: 22 },
  dora_time: { style: 'time_bell', primary: '#0284C7', accent: '#FACC15', len: 23 },
  pika_kart: { style: 'lightning_fork', primary: '#EAB308', accent: '#FEF08A', len: 23 },
  minion_car: { style: 'banana_peeler', primary: '#FACC15', accent: '#2563EB', len: 23 },
  mcqueen: { style: 'flame_95', primary: '#B91C1C', accent: '#FACC15', len: 23 },
  mario_kart: { style: 'green_pipe', primary: '#16A34A', accent: '#4ADE80', len: 23 },
  ghost_bus: { style: 'ecto_nozzle', primary: '#A855F7', accent: '#E9D5FF', len: 23 },
  sonic_car: { style: 'lightning_fork', primary: '#2563EB', accent: '#FACC15', len: 23 },
  spongebob: { style: 'bubble_wand', primary: '#2563EB', accent: '#BAE6FD', len: 23 },
  totoro_bus: { style: 'acorn_mortar', primary: '#92400E', accent: '#4ADE80', len: 22 },
  scooby_van: { style: 'flower_tube', primary: '#0D9488', accent: '#F97316', len: 23 },
  tmnt_van: { style: 'pizza_paddle', primary: '#15803D', accent: '#EF4444', len: 23 },
  thomas_train: { style: 'steam_funnel', primary: '#1E293B', accent: '#F59E0B', len: 23 },
  kitty_car: { style: 'bow_wand', primary: '#FFF1F2', accent: '#EC4899', len: 23 },
  nyan_car: { style: 'rainbow_prism', primary: '#EC4899', accent: '#38BDF8', len: 23 },

  // Creature (10)
  trex_dino: { style: 'dino_jaw', primary: '#4D7C0F', accent: '#FEF9C3', len: 23 },
  fire_dragon: { style: 'dragon_flame', primary: '#991B1B', accent: '#F97316', len: 24 },
  great_shark: { style: 'shark_torpedo', primary: '#475569', accent: '#38BDF8', len: 24 },
  king_scorpion: { style: 'scorpion_stinger', primary: '#B45309', accent: '#7C3AED', len: 24 },
  cyber_spider: { style: 'spider_laser', primary: '#1E293B', accent: '#EF4444', len: 23 },
  phoenix_bird: { style: 'phoenix_lance', primary: '#DC2626', accent: '#FDE047', len: 24 },
  bumble_bee: { style: 'bee_stinger', primary: '#FACC15', accent: '#18181B', len: 24 },
  kraken_octo: { style: 'kraken_tentacle', primary: '#6D28D9', accent: '#C084FC', len: 23 },
  stag_beetle: { style: 'beetle_pincer', primary: '#065F46', accent: '#34D399', len: 23 },
  tiger_mech: { style: 'tiger_fang', primary: '#F97316', accent: '#18181B', len: 23 },

  // Space (10)
  apollo_rocket: { style: 'rocket_nozzle', primary: '#F8FAFC', accent: '#DC2626', len: 24 },
  mars_rover: { style: 'rover_arm', primary: '#CBD5E1', accent: '#F59E0B', len: 23 },
  star_cruiser: { style: 'photon_wing', primary: '#E2E8F0', accent: '#0EA5E9', len: 24 },
  saturn_probe: { style: 'saturn_dish', primary: '#D97706', accent: '#FDE047', len: 23 },
  black_hole: { style: 'void_funnel', primary: '#09090B', accent: '#A855F7', len: 23 },
  lunar_lander: { style: 'lunar_truss', primary: '#94A3B8', accent: '#FACC15', len: 23 },
  comet_glider: { style: 'ice_shard', primary: '#38BDF8', accent: '#E0F2FE', len: 24 },
  death_orb: { style: 'superlaser', primary: '#334155', accent: '#22C55E', len: 23 },
  plasma_mech: { style: 'plasma_coil', primary: '#1E293B', accent: '#38BDF8', len: 23 },
  solar_sail: { style: 'solar_needle', primary: '#F59E0B', accent: '#FEF08A', len: 24 },

  // Mythic (10)
  pirate_ship: { style: 'pirate_cannon', primary: '#1F2937', accent: '#D97706', len: 23 },
  viking_drakkar: { style: 'viking_axe', primary: '#64748B', accent: '#DC2626', len: 24 },
  magic_carpet: { style: 'genie_lamp', primary: '#F59E0B', accent: '#C084FC', len: 23 },
  witch_broom: { style: 'witch_wand', primary: '#78350F', accent: '#A855F7', len: 24 },
  pharaoh_chariot: { style: 'cobra_staff', primary: '#EAB308', accent: '#1D4ED8', len: 24 },
  samurai_kabuto: { style: 'katana_single', primary: '#E2E8F0', accent: '#991B1B', len: 25 },
  jade_dragon_boat: { style: 'jade_dragon', primary: '#059669', accent: '#FACC15', len: 24 },
  ninja_shuriken: { style: 'kunai_barrel', primary: '#1E293B', accent: '#DC2626', len: 24 },
  anubis_jackal: { style: 'ankh_scepter', primary: '#0F172A', accent: '#FACC15', len: 24 },
  sun_wukong: { style: 'wukong_staff', primary: '#DC2626', accent: '#FACC15', len: 25 },

  // Food (10)
  pizza_slice: { style: 'cheese_peel', primary: '#D97706', accent: '#FACC15', len: 23 },
  giant_burger: { style: 'burger_skewer', primary: '#92400E', accent: '#22C55E', len: 23 },
  boba_tea: { style: 'boba_straw', primary: '#EC4899', accent: '#FBCFE8', len: 25 },
  sushi_roll: { style: 'chopsticks', primary: '#B45309', accent: '#FDE68A', len: 24 },
  glazed_donut: { style: 'frosting_tip', primary: '#F472B6', accent: '#FFFFFF', len: 22 },
  chili_pepper: { style: 'chili_jet', primary: '#DC2626', accent: '#FACC15', len: 23 },
  ice_cream: { style: 'waffle_swirl', primary: '#D97706', accent: '#F472B6', len: 23 },
  watermelon: { style: 'melon_blaster', primary: '#16A34A', accent: '#EF4444', len: 23 },
  ramen_bowl: { style: 'ramen_sticks', primary: '#92400E', accent: '#FDE047', len: 24 },
  golden_croissant: { style: 'croissant_horn', primary: '#D97706', accent: '#FEF3C7', len: 23 },

  // Machine (10)
  bulldozer: { style: 'jackhammer', primary: '#374151', accent: '#FACC15', len: 23 },
  yellow_submarine: { style: 'sub_torpedo', primary: '#0369A1', accent: '#FACC15', len: 23 },
  hovercraft: { style: 'air_turbine', primary: '#1E293B', accent: '#38BDF8', len: 23 },
  hot_balloon: { style: 'burner_jets', primary: '#78350F', accent: '#F97316', len: 22 },
  steam_roller: { style: 'boiler_pipe', primary: '#334155', accent: '#EA580C', len: 23 },
  fire_truck: { style: 'water_cannon', primary: '#E2E8F0', accent: '#38BDF8', len: 24 },
  ambulance_van: { style: 'medic_blaster', primary: '#FFFFFF', accent: '#DC2626', len: 23 },
  excavator_crane: { style: 'crane_boom', primary: '#F59E0B', accent: '#374151', len: 24 },
  jet_ski: { style: 'hydro_jet', primary: '#0284C7', accent: '#FACC15', len: 23 },
  zeppelin_air: { style: 'brass_gondola', primary: '#475569', accent: '#D97706', len: 23 },
};

export function drawThemedSkinBarrel(
  ctx: CanvasRenderingContext2D,
  skinId: TankSkinId,
  pal: TankPalette,
  recoil: number,
  activePowerUp: PowerUpType | null,
  timeSec = 0,
  drawMount = true
): void {
  const spec = SKIN_BARREL_MAP[skinId] ?? SKIN_BARREL_MAP.classic;
  const rx = -recoil * 3.8;
  const len = spec.len ?? 23;
  const tip = activePowerUp ? WEAPON_TINT[activePowerUp] : spec.accent;
  const body = spec.primary;

  ctx.save();
  // Optional turret pivot cap matching theme
  if (drawMount) {
    ctx.fillStyle = spec.style === 'royal_gold' ? '#92400E' : body;
    ctx.strokeStyle = activePowerUp ? WEAPON_TINT[activePowerUp] : pal.body;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(-0.5, 0, 5.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  switch (spec.style) {
    case 'royal_gold': {
      ctx.fillStyle = '#B45309';
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(1 + rx, -3.5, len - 4, 7, 2);
      ctx.fill();
      ctx.stroke();
      // Flared baroque muzzle bell
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(len - 8 + rx, -3.6);
      ctx.lineTo(len + rx, -5.2);
      ctx.lineTo(len + rx, 5.2);
      ctx.lineTo(len - 8 + rx, 3.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.fillRect(len - 13 + rx, -4, 3.2, 8);
      break;
    }

    case 'camo_sniper': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#1A2E05';
      ctx.lineWidth = 1.1;
      ctx.fillRect(2 + rx, -2.2, len - 2, 4.4);
      ctx.strokeRect(2 + rx, -2.2, len - 2, 4.4);
      // Ribbed suppressor tip
      ctx.fillStyle = '#1F2937';
      ctx.beginPath();
      ctx.roundRect(len - 9 + rx, -3.3, 9, 6.6, 1.4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.fillRect(9 + rx, -2.6, 2.5, 5.2);
      ctx.fillRect(14 + rx, -2.6, 2.5, 5.2);
      break;
    }

    case 'stealth_rail': {
      // Twin separated electromagnetic rail prongs
      ctx.fillStyle = body;
      ctx.strokeStyle = tip;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(1 + rx, -4.4);
      ctx.lineTo(len + rx, -2.6);
      ctx.lineTo(len + rx, -0.9);
      ctx.lineTo(1 + rx, -1.8);
      ctx.closePath();
      ctx.moveTo(1 + rx, 4.4);
      ctx.lineTo(len + rx, 2.6);
      ctx.lineTo(len + rx, 0.9);
      ctx.lineTo(1 + rx, 1.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.globalAlpha = 0.72 + Math.sin(timeSec * 16) * 0.25;
      ctx.fillRect(4 + rx, -0.9, len - 6, 1.8);
      break;
    }

    case 'bat_launcher': {
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(1 + rx, -4.8);
      ctx.lineTo(len - 2 + rx, -3.8);
      ctx.lineTo(len + rx, -1.6);
      ctx.lineTo(len - 4 + rx, 0);
      ctx.lineTo(len + rx, 1.6);
      ctx.lineTo(len - 2 + rx, 3.8);
      ctx.lineTo(1 + rx, 4.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.fillRect(6 + rx, -1.2, 10, 2.4);
      break;
    }

    case 'arc_repulsor': {
      ctx.fillStyle = '#7F1D1D';
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(1 + rx, -3.4, len - 7, 6.8, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E0F2FE';
      ctx.strokeStyle = tip;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(len - 5 + rx, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'web_shooter': {
      ctx.fillStyle = '#1E3A8A';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(1 + rx, -3.2, len - 2, 6.4, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.fillRect(6 + rx, -3, 3, 6);
      ctx.fillRect(12 + rx, -3, 3, 6);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(len - 1 + rx, 0, 3.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'star_cannon': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(1 + rx, -3.6, len - 1, 7.2, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(6 + rx, -3.2, 3.5, 6.4);
      ctx.fillStyle = tip;
      ctx.fillRect(len - 7 + rx, -4, 4.5, 8);
      break;
    }

    case 'lightning_fork': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#1C2026';
      ctx.lineWidth = 1.1;
      ctx.fillRect(1 + rx, -2.8, 12, 5.6);
      ctx.strokeRect(1 + rx, -2.8, 12, 5.6);
      // Forked jagged lightning tines
      ctx.strokeStyle = tip;
      ctx.lineWidth = 2.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(11 + rx, -2);
      ctx.lineTo(len - 6 + rx, -4.6);
      ctx.lineTo(len + rx, -2.2);
      ctx.moveTo(11 + rx, 2);
      ctx.lineTo(len - 6 + rx, 4.6);
      ctx.lineTo(len + rx, 2.2);
      ctx.stroke();
      if (Math.floor(timeSec * 18) % 2 === 0) {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(len - 2 + rx, 0, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'hulk_mortar': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#052E16';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(0 + rx, -4.8, len - 2, 9.6, 2.6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.fillRect(4 + rx, -4.8, 5, 9.6);
      ctx.fillStyle = '#052E16';
      ctx.fillRect(len - 4 + rx, -3.4, 3, 6.8);
      break;
    }

    case 'heat_emitter': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(1 + rx, -3.5);
      ctx.lineTo(len + rx, 0);
      ctx.lineTo(1 + rx, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.fillRect(5 + rx, -1.2, len - 10, 2.4);
      break;
    }

    case 'claw_twin': {
      ctx.fillStyle = '#18181B';
      ctx.fillRect(0 + rx, -4, 9, 8);
      // 3 razor silver-vibranium claws projecting forward
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.6;
      for (const cy of [-3.2, 0, 3.2]) {
        ctx.beginPath();
        ctx.moveTo(7 + rx, cy);
        ctx.lineTo(len + rx, cy * 0.75);
        ctx.stroke();
      }
      ctx.fillStyle = tip;
      ctx.fillRect(4 + rx, -4, 2.5, 8);
      break;
    }

    case 'katana_twin': {
      // Twin slender steel blades with red handle wraps
      ctx.fillStyle = '#E2E8F0';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(2 + rx, -3.6);
      ctx.lineTo(len + rx, -2.5);
      ctx.lineTo(len - 3 + rx, -1.3);
      ctx.lineTo(2 + rx, -1.3);
      ctx.closePath();
      ctx.moveTo(2 + rx, 3.6);
      ctx.lineTo(len + rx, 2.5);
      ctx.lineTo(len - 3 + rx, 1.3);
      ctx.lineTo(2 + rx, 1.3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.fillRect(2 + rx, -4.6, 3.5, 9.2);
      break;
    }

    case 'symbiote_maw': {
      ctx.fillStyle = '#09090B';
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0 + rx, -4.5);
      ctx.lineTo(len - 7 + rx, -2.6);
      ctx.lineTo(len + rx, -4.2);
      ctx.lineTo(len - 4 + rx, 0);
      ctx.lineTo(len + rx, 4.2);
      ctx.lineTo(len - 7 + rx, 2.6);
      ctx.lineTo(0 + rx, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'twin_exhaust':
    case 'turbo_split': {
      const sep = spec.style === 'twin_exhaust' ? 2.8 : 2.1;
      const w = spec.style === 'twin_exhaust' ? 2.5 : 2.0;
      ctx.fillStyle = body;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(1 + rx, -sep - w / 2, len - 1, w, 1);
      ctx.roundRect(1 + rx, sep - w / 2, len - 1, w, 1);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.fillRect(len - 5 + rx, -sep - w / 2, 4, w);
      ctx.fillRect(len - 5 + rx, sep - w / 2, 4, w);
      break;
    }

    case 'beam_rifle': {
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.1;
      ctx.fillRect(1 + rx, -3.2, len - 1, 6.4);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(3 + rx, -3.5, 10, 7);
      ctx.fillStyle = tip;
      ctx.fillRect(13 + rx, -1.6, len - 14, 3.2);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(5 + rx, -5.2, 5, 2);
      break;
    }

    case 'siren_baton': {
      const flash = Math.floor(timeSec * 8) % 2 === 0;
      ctx.fillStyle = body;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(1 + rx, -3, len - 1, 6, 1.8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = activePowerUp ? tip : flash ? '#EF4444' : '#3B82F6';
      ctx.fillRect(len - 9 + rx, -3.6, 5, 7.2);
      break;
    }

    case 'candy_cane': {
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#991B1B';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(1 + rx, -3.4, len - 1, 6.8, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = activePowerUp ? tip : '#DC2626';
      for (const sx of [5, 11, 17]) {
        ctx.fillRect(sx + rx, -3, 3.2, 6);
      }
      break;
    }

    case 'ufo_abductor': {
      ctx.fillStyle = body;
      ctx.strokeStyle = tip;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(2 + rx, -2.5);
      ctx.lineTo(len + rx, -5);
      ctx.lineTo(len + rx, 5);
      ctx.lineTo(2 + rx, 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.beginPath();
      ctx.arc(len - 2 + rx, 0, 2.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'time_bell': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#075985';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(1 + rx, -2.8, len - 6, 5.6, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.beginPath();
      ctx.ellipse(len - 3 + rx, 0, 3.5, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'banana_peeler': {
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 4.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(2 + rx, 1);
      ctx.quadraticCurveTo(13 + rx, -4, len + rx, -1);
      ctx.stroke();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#451A03';
      ctx.beginPath();
      ctx.arc(len + rx, -1, 1.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'flame_95': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(1 + rx, -3.2, len - 2, 6.4, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.beginPath();
      ctx.moveTo(len - 7 + rx, -3);
      ctx.lineTo(len + 1 + rx, 0);
      ctx.lineTo(len - 7 + rx, 3);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'green_pipe': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#14532D';
      ctx.lineWidth = 1.2;
      ctx.fillRect(1 + rx, -3.4, len - 6, 6.8);
      ctx.strokeRect(1 + rx, -3.4, len - 6, 6.8);
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(len - 6 + rx, -4.8, 6, 9.6);
      ctx.strokeRect(len - 6 + rx, -4.8, 6, 9.6);
      ctx.fillStyle = tip;
      ctx.fillRect(4 + rx, -2, len - 11, 2);
      break;
    }

    case 'ecto_nozzle': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#4C1D95';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(2 + rx, -3.2, len - 4, 6.4, 3.2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.globalAlpha = 0.78 + Math.sin(timeSec * 12) * 0.2;
      ctx.beginPath();
      ctx.arc(len - 1 + rx, 0, 3.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'bubble_wand': {
      ctx.fillStyle = body;
      ctx.fillRect(2 + rx, -2, len - 8, 4);
      ctx.strokeStyle = tip;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(len - 2 + rx, 0, 3.2, 5.2, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'acorn_mortar': {
      ctx.fillStyle = '#65A30D';
      ctx.strokeStyle = '#365314';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(1 + rx, -3.8, len - 5, 7.6, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.roundRect(len - 8 + rx, -4.4, 6, 8.8, 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'flower_tube': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#134E4A';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(1 + rx, -3, len - 4, 6, 2);
      ctx.fill();
      ctx.stroke();
      // Orange daisy petal muzzle
      ctx.fillStyle = tip;
      ctx.beginPath();
      ctx.arc(len - 2 + rx, 0, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(len - 2 + rx, 0, 2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'pizza_paddle': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#14532D';
      ctx.lineWidth = 1.1;
      ctx.fillRect(1 + rx, -2.5, len - 5, 5);
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(len - 6 + rx, -4.5);
      ctx.lineTo(len + 1 + rx, 0);
      ctx.lineTo(len - 6 + rx, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.fillRect(4 + rx, -3.2, 3, 6.4);
      break;
    }

    case 'steam_funnel':
    case 'boiler_pipe': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.2;
      ctx.fillRect(1 + rx, -3.2, len - 6, 6.4);
      ctx.strokeRect(1 + rx, -3.2, len - 6, 6.4);
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(len - 7 + rx, -3.2);
      ctx.lineTo(len + rx, -5.4);
      ctx.lineTo(len + rx, 5.4);
      ctx.lineTo(len - 7 + rx, 3.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.fillRect(len - 3 + rx, -4.8, 2.2, 9.6);
      break;
    }

    case 'bow_wand': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#BE185D';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(1 + rx, -2.8, len - 3, 5.6, 2.6);
      ctx.fill();
      ctx.stroke();
      // Cute pink bow collar
      ctx.fillStyle = tip;
      ctx.beginPath();
      ctx.ellipse(len - 7 + rx, -3.4, 2.2, 3, 0.3, 0, Math.PI * 2);
      ctx.ellipse(len - 7 + rx, 3.4, 2.2, 3, -0.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'rainbow_prism': {
      const bands = ['#EF4444', '#FACC15', '#22C55E', '#38BDF8', '#A855F7'];
      for (let i = 0; i < bands.length; i += 1) {
        ctx.fillStyle = activePowerUp ? tip : bands[i];
        ctx.fillRect(1 + rx, -3.5 + i * 1.4, len - 1, 1.5);
      }
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1;
      ctx.strokeRect(1 + rx, -3.5, len - 1, 7);
      break;
    }

    case 'dino_jaw': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#1A2E05';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(2 + rx, -4, len - 4, 8, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.fillRect(len - 5 + rx, -4.6, 2.6, 2.2);
      ctx.fillRect(len - 5 + rx, 2.4, 2.6, 2.2);
      break;
    }

    case 'dragon_flame': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#450A0A';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(2 + rx, -3.5);
      ctx.lineTo(len - 3 + rx, -4.8);
      ctx.lineTo(len + rx, 0);
      ctx.lineTo(len - 3 + rx, 4.8);
      ctx.lineTo(2 + rx, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.beginPath();
      ctx.arc(len - 1 + rx, 0, 2.8 + Math.sin(timeSec * 18) * 0.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'shark_torpedo': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(2 + rx, -3.2, len - 5, 6.4, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.beginPath();
      ctx.moveTo(len - 4 + rx, -3);
      ctx.lineTo(len + 1 + rx, 0);
      ctx.lineTo(len - 4 + rx, 3);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'scorpion_stinger':
    case 'bee_stinger': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#1C2026';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(2 + rx, -3.8);
      ctx.lineTo(len + 1 + rx, 0);
      ctx.lineTo(2 + rx, 3.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.fillRect(6 + rx, -2.5, 3, 5);
      ctx.fillRect(12 + rx, -1.7, 3, 3.4);
      break;
    }

    case 'spider_laser': {
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(3 + rx, -4);
      ctx.lineTo(len + rx, -2.2);
      ctx.moveTo(3 + rx, 4);
      ctx.lineTo(len + rx, 2.2);
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.beginPath();
      ctx.arc(len - 1 + rx, -2.2, 1.8, 0, Math.PI * 2);
      ctx.arc(len - 1 + rx, 2.2, 1.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'phoenix_lance': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#7C2D12';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(2 + rx, -4.5);
      ctx.lineTo(len + 1 + rx, 0);
      ctx.lineTo(2 + rx, 4.5);
      ctx.lineTo(6 + rx, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.fillRect(6 + rx, -1.2, len - 10, 2.4);
      break;
    }

    case 'kraken_tentacle': {
      ctx.strokeStyle = body;
      ctx.lineWidth = 4.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(2 + rx, 0);
      ctx.quadraticCurveTo(11 + rx, Math.sin(timeSec * 8) * 3, len + rx, 0);
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.beginPath();
      ctx.arc(8 + rx, -1.2, 1.5, 0, Math.PI * 2);
      ctx.arc(14 + rx, 1.2, 1.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'beetle_pincer': {
      ctx.strokeStyle = body;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(3 + rx, -4.5);
      ctx.quadraticCurveTo(14 + rx, -6, len + rx, -1.5);
      ctx.moveTo(3 + rx, 4.5);
      ctx.quadraticCurveTo(14 + rx, 6, len + rx, 1.5);
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.fillRect(4 + rx, -1.2, 10, 2.4);
      break;
    }

    case 'tiger_fang': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#18181B';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(2 + rx, -3.6, len - 5, 7.2, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(len - 4 + rx, -3.2);
      ctx.lineTo(len + 1 + rx, -2);
      ctx.lineTo(len - 4 + rx, -0.8);
      ctx.moveTo(len - 4 + rx, 3.2);
      ctx.lineTo(len + 1 + rx, 2);
      ctx.lineTo(len - 4 + rx, 0.8);
      ctx.fill();
      break;
    }

    case 'rocket_nozzle':
    case 'photon_wing':
    case 'ice_shard':
    case 'solar_needle': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(2 + rx, -3.4);
      ctx.lineTo(len - 5 + rx, -2.5);
      ctx.lineTo(len + 1 + rx, 0);
      ctx.lineTo(len - 5 + rx, 2.5);
      ctx.lineTo(2 + rx, 3.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.fillRect(6 + rx, -2.2, 4, 4.4);
      break;
    }

    case 'rover_arm': {
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(2 + rx, 0);
      ctx.lineTo(12 + rx, -1.6);
      ctx.lineTo(len - 2 + rx, 0);
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.beginPath();
      ctx.arc(len - 2 + rx, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'saturn_dish':
    case 'superlaser': {
      ctx.fillStyle = body;
      ctx.fillRect(2 + rx, -2.4, len - 8, 4.8);
      ctx.fillStyle = tip;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(len - 4 + rx, 0, 3.5, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'void_funnel': {
      ctx.fillStyle = body;
      ctx.strokeStyle = tip;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(2 + rx, -2.2);
      ctx.lineTo(len + rx, -5.2);
      ctx.lineTo(len + rx, 5.2);
      ctx.lineTo(2 + rx, 2.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'lunar_truss': {
      ctx.strokeStyle = tip;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(2 + rx, -2.8, len - 4, 5.6);
      ctx.beginPath();
      ctx.moveTo(6 + rx, -2.8);
      ctx.lineTo(12 + rx, 2.8);
      ctx.moveTo(12 + rx, -2.8);
      ctx.lineTo(18 + rx, 2.8);
      ctx.stroke();
      break;
    }

    case 'plasma_coil': {
      ctx.fillStyle = body;
      ctx.fillRect(1 + rx, -2.6, len - 1, 5.2);
      ctx.fillStyle = tip;
      for (const cx of [6, 11, 16]) {
        ctx.fillRect(cx + rx, -4, 2.2, 8);
      }
      break;
    }

    case 'pirate_cannon': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#09090B';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(1 + rx, -4.5);
      ctx.lineTo(len - 4 + rx, -3.2);
      ctx.lineTo(len + rx, -4.4);
      ctx.lineTo(len + rx, 4.4);
      ctx.lineTo(len - 4 + rx, 3.2);
      ctx.lineTo(1 + rx, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.fillRect(6 + rx, -4, 2.2, 8);
      ctx.fillRect(14 + rx, -3.4, 2.2, 6.8);
      break;
    }

    case 'viking_axe': {
      ctx.fillStyle = '#78350F';
      ctx.fillRect(1 + rx, -1.8, len - 1, 3.6);
      ctx.fillStyle = body;
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(len - 8 + rx, -2);
      ctx.quadraticCurveTo(len - 3 + rx, -7, len + rx, -5);
      ctx.lineTo(len - 2 + rx, 0);
      ctx.lineTo(len + rx, 5);
      ctx.quadraticCurveTo(len - 3 + rx, 7, len - 8 + rx, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'genie_lamp': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(2 + rx, -3.5);
      ctx.quadraticCurveTo(13 + rx, -4.5, len + rx, -1.2);
      ctx.lineTo(len + rx, 1.2);
      ctx.quadraticCurveTo(13 + rx, 4.5, 2 + rx, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.beginPath();
      ctx.arc(len + rx, 0, 2.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'witch_wand': {
      ctx.fillStyle = body;
      ctx.fillRect(2 + rx, -1.8, len - 4, 3.6);
      ctx.fillStyle = tip;
      ctx.beginPath();
      ctx.arc(len - 1 + rx, 0, 3.8 + Math.sin(timeSec * 12) * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.arc(len - 1 + rx, 0, 1.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'cobra_staff':
    case 'ankh_scepter': {
      ctx.fillStyle = '#EAB308';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1;
      ctx.fillRect(2 + rx, -2.2, len - 6, 4.4);
      ctx.strokeStyle = tip;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.arc(len - 3 + rx, 0, 3.6, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'katana_single':
    case 'kunai_barrel': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(2 + rx, -2.2);
      ctx.lineTo(len + 1 + rx, 0);
      ctx.lineTo(2 + rx, 2.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.fillRect(2 + rx, -4.6, 2.6, 9.2);
      break;
    }

    case 'jade_dragon': {
      ctx.fillStyle = body;
      ctx.strokeStyle = tip;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(2 + rx, -3.5, len - 4, 7, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(len - 2 + rx, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'wukong_staff': {
      // Iconic red Ruyi Jingu Bang with bold gold caps on both ends
      ctx.fillStyle = body;
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 1.1;
      ctx.fillRect(1 + rx, -2.6, len - 1, 5.2);
      ctx.strokeRect(1 + rx, -2.6, len - 1, 5.2);
      ctx.fillStyle = tip;
      ctx.fillRect(1 + rx, -3.8, 5, 7.6);
      ctx.fillRect(len - 5 + rx, -3.8, 5.5, 7.6);
      break;
    }

    case 'cheese_peel': {
      ctx.fillStyle = body;
      ctx.fillRect(2 + rx, -2, len - 7, 4);
      ctx.fillStyle = tip;
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(len - 7 + rx, -4.8);
      ctx.lineTo(len + 1 + rx, 0);
      ctx.lineTo(len - 7 + rx, 4.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'burger_skewer': {
      ctx.fillStyle = '#D97706';
      ctx.fillRect(2 + rx, -1.5, len - 4, 3);
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(len - 9 + rx, -4.2, 2.5, 8.4);
      ctx.fillStyle = '#78350F';
      ctx.fillRect(len - 6 + rx, -4, 3, 8);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(len - 3 + rx, -3.6, 2.6, 7.2);
      break;
    }

    case 'boba_straw': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#9D174D';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(1 + rx, -3.1);
      ctx.lineTo(len + 1 + rx, -3.1);
      ctx.lineTo(len - 3 + rx, 3.1);
      ctx.lineTo(1 + rx, 3.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.fillRect(5 + rx, -2, 10, 1.8);
      break;
    }

    case 'chopsticks':
    case 'ramen_sticks': {
      ctx.strokeStyle = body;
      ctx.lineWidth = 2.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(2 + rx, -3.6);
      ctx.lineTo(len + rx, -1.4);
      ctx.moveTo(2 + rx, 3.6);
      ctx.lineTo(len + rx, 1.4);
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.fillRect(2 + rx, -4.2, 5, 2.2);
      ctx.fillRect(2 + rx, 2, 5, 2.2);
      break;
    }

    case 'frosting_tip': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#9D174D';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(2 + rx, -4);
      ctx.lineTo(len + rx, -1.5);
      ctx.lineTo(len + rx, 1.5);
      ctx.lineTo(2 + rx, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(8 + rx, -2, 3, 1.5);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(12 + rx, 1, 3, 1.5);
      break;
    }

    case 'chili_jet': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(2 + rx, -3.8);
      ctx.lineTo(len - 2 + rx, -2);
      ctx.lineTo(len + 1 + rx, 0);
      ctx.lineTo(len - 2 + rx, 2);
      ctx.lineTo(2 + rx, 3.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.beginPath();
      ctx.arc(len - 2 + rx, 0, 2.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'waffle_swirl': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(2 + rx, -4);
      ctx.lineTo(len - 3 + rx, -2);
      ctx.lineTo(len - 3 + rx, 2);
      ctx.lineTo(2 + rx, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.beginPath();
      ctx.arc(len - 2 + rx, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'melon_blaster': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#14532D';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(1 + rx, -3.6, len - 2, 7.2, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.fillRect(4 + rx, -1.8, len - 7, 3.6);
      break;
    }

    case 'croissant_horn': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(2 + rx, -3.6, len - 4, 7.2, 3.5);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = tip;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(8 + rx, -3);
      ctx.lineTo(8 + rx, 3);
      ctx.moveTo(14 + rx, -3);
      ctx.lineTo(14 + rx, 3);
      ctx.stroke();
      break;
    }

    case 'jackhammer':
    case 'crane_boom': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#1C2026';
      ctx.lineWidth = 1.2;
      ctx.fillRect(1 + rx, -3.6, len - 5, 7.2);
      ctx.strokeRect(1 + rx, -3.6, len - 5, 7.2);
      ctx.fillStyle = tip;
      ctx.fillRect(len - 6 + rx, -4.6, 5, 9.2);
      ctx.strokeRect(len - 6 + rx, -4.6, 5, 9.2);
      break;
    }

    case 'sub_torpedo':
    case 'brass_gondola': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(2 + rx, -3.4, len - 2, 6.8, 3.2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.fillRect(len - 9 + rx, -3.6, 3.5, 7.2);
      break;
    }

    case 'air_turbine':
    case 'water_cannon':
    case 'hydro_jet': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(1 + rx, -3, len - 4, 6, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.beginPath();
      ctx.roundRect(len - 6 + rx, -4.6, 5, 9.2, 1.5);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'burner_jets': {
      ctx.fillStyle = body;
      ctx.fillRect(2 + rx, -4, 12, 2.8);
      ctx.fillRect(2 + rx, 1.2, 12, 2.8);
      ctx.fillStyle = tip;
      ctx.beginPath();
      ctx.arc(len - 5 + rx, -2.6, 2.2, 0, Math.PI * 2);
      ctx.arc(len - 5 + rx, 2.6, 2.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'medic_blaster': {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(1 + rx, -3.2, len - 2, 6.4, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tip;
      ctx.fillRect(len - 10 + rx, -1, 6, 2);
      ctx.fillRect(len - 8 + rx, -3, 2, 6);
      break;
    }

    case 'classic_cannon':
    default: {
      ctx.fillStyle = body;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(2 + rx, -2.9, len - 2, 5.8, 1.6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = activePowerUp ? WEAPON_TINT[activePowerUp] : spec.accent;
      ctx.fillRect(len - 6 + rx, -3.6, 4.5, 7.2);
      break;
    }
  }

  ctx.restore();
}
