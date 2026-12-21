import type { BulletState, PowerUpType, TankPalette, TankSkinId } from '../shared/gameTypes.ts';
import {
  drawExtraSkinVehicle,
  drawExtraThemedBullet,
  getExtraSkinKillConfig,
  getExtraSkinTrailConfig,
} from './tankSkinExtraRenderer.ts';

const BARREL_LEN = 23;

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

export type ParticleShape = 'circle' | 'rect' | 'ring' | 'star' | 'snow' | 'bolt';

export interface SkinTrailConfig {
  floorMark: 'none' | 'tank' | 'tire' | 'snow' | 'electric' | 'web' | 'rainbow';
  floorColor: string;
  emitWhileIdle: boolean;
  interval: number;
  particleShape: ParticleShape;
  colors: string[];
  size: number;
  life: number;
  speed: number;
}

export interface SkinKillConfig {
  colors: string[];
  ringColor: string;
  shape: ParticleShape;
  debrisColor: string;
  count: number;
  speed: number;
  label?: string;
}

export function getSkinTrailConfig(skinId: TankSkinId): SkinTrailConfig {
  const extra = getExtraSkinTrailConfig(skinId);
  if (extra) return extra;
  switch (skinId) {
    case 'santa':
      return {
        floorMark: 'snow',
        floorColor: 'rgba(186, 230, 253, 0.45)',
        emitWhileIdle: true,
        interval: 0.08,
        particleShape: 'snow',
        colors: ['#FFFFFF', '#E0F2FE', '#BAE6FD'],
        size: 3.1,
        life: 0.72,
        speed: 18,
      };
    case 'f1':
    case 'gtr_nismo':
      return {
        floorMark: 'tire',
        floorColor: 'rgba(24, 24, 27, 0.1)',
        emitWhileIdle: false,
        interval: 0.06,
        particleShape: 'circle',
        colors: skinId === 'gtr_nismo' ? ['#EF4444', '#6B7280'] : ['#9CA3AF', '#D1D5DB'],
        size: 2.9,
        life: 0.34,
        speed: 22,
      };
    case 'lamborghini':
    case 'ferrari':
    case 'mcqueen':
    case 'mclaren':
    case 'mustang_gt':
      return {
        floorMark: 'tire',
        floorColor: 'rgba(24, 24, 27, 0.11)',
        emitWhileIdle: false,
        interval: 0.055,
        particleShape: 'circle',
        colors: skinId === 'mclaren' ? ['#F97316', '#FACC15'] : ['#F59E0B', '#EF4444', '#FDE047'],
        size: 3,
        life: 0.24,
        speed: 44,
      };
    case 'bugatti':
    case 'koenigsegg':
      return {
        floorMark: 'tire',
        floorColor: 'rgba(30, 58, 138, 0.12)',
        emitWhileIdle: false,
        interval: 0.065,
        particleShape: 'circle',
        colors: skinId === 'koenigsegg' ? ['#38BDF8', '#F8FAFC'] : ['#38BDF8', '#2563EB'],
        size: 2.8,
        life: 0.28,
        speed: 35,
      };
    case 'porsche':
    case 'aston_gt':
    case 'thomas_train':
      return {
        floorMark: skinId === 'thomas_train' ? 'tank' : 'tire',
        floorColor: 'rgba(24, 24, 27, 0.09)',
        emitWhileIdle: skinId === 'thomas_train',
        interval: 0.075,
        particleShape: 'circle',
        colors: ['#F8FAFC', '#CBD5E1'],
        size: 3.3,
        life: 0.38,
        speed: 18,
      };
    case 'cybertruck':
    case 'flash_bolt':
    case 'pika_kart':
    case 'thor_thunder':
    case 'sonic_car':
      return {
        floorMark: 'electric',
        floorColor:
          skinId === 'cybertruck'
            ? 'rgba(20, 184, 166, 0.22)'
            : skinId === 'thor_thunder' || skinId === 'sonic_car'
              ? 'rgba(56, 189, 248, 0.26)'
              : 'rgba(245, 158, 11, 0.26)',
        emitWhileIdle: false,
        interval: 0.06,
        particleShape: skinId === 'sonic_car' ? 'ring' : 'bolt',
        colors:
          skinId === 'cybertruck'
            ? ['#2DD4BF', '#38BDF8']
            : skinId === 'thor_thunder'
              ? ['#38BDF8', '#E0F2FE']
              : skinId === 'sonic_car'
                ? ['#FACC15', '#38BDF8']
                : ['#FACC15', '#F59E0B', '#FEF08A'],
        size: skinId === 'sonic_car' ? 11 : 3.5,
        life: 0.28,
        speed: 26,
      };
    case 'police_gt':
    case 'superman_jet':
    case 'optimus_rig':
      return {
        floorMark: skinId === 'superman_jet' ? 'none' : 'tire',
        floorColor: 'rgba(24, 24, 27, 0.11)',
        emitWhileIdle: skinId === 'police_gt',
        interval: 0.1,
        particleShape: 'circle',
        colors: ['#EF4444', '#3B82F6'],
        size: 3.1,
        life: 0.28,
        speed: 22,
      };
    case 'drift_jdm':
    case 'panther_claws':
    case 'ghost_bus':
      return {
        floorMark: skinId === 'ghost_bus' ? 'none' : 'tire',
        floorColor: 'rgba(147, 51, 234, 0.15)',
        emitWhileIdle: skinId === 'ghost_bus',
        interval: 0.065,
        particleShape: skinId === 'panther_claws' ? 'bolt' : 'circle',
        colors: ['#D946EF', '#A855F7', '#C084FC'],
        size: 3.3,
        life: 0.4,
        speed: 20,
      };
    case 'batmobile':
    case 'venom_jeep':
      return {
        floorMark: 'tire',
        floorColor: 'rgba(15, 23, 42, 0.16)',
        emitWhileIdle: false,
        interval: 0.055,
        particleShape: 'circle',
        colors:
          skinId === 'venom_jeep'
            ? ['#0F172A', '#E2E8F0', '#475569']
            : ['#6366F1', '#38BDF8', '#A855F7'],
        size: 3.2,
        life: 0.26,
        speed: 44,
      };
    case 'iron_car':
    case 'ufo':
    case 'dora_time':
    case 'stealth_tank':
    case 'f1_neon':
    case 'gundam_rx':
      return {
        floorMark: 'none',
        floorColor: '',
        emitWhileIdle: true,
        interval: 0.18,
        particleShape: 'ring',
        colors:
          skinId === 'gundam_rx'
            ? ['#EC4899', '#38BDF8']
            : skinId === 'stealth_tank'
              ? ['#2DD4BF', '#0EA5E9']
              : skinId === 'dora_time'
                ? ['#38BDF8', '#FACC15']
                : ['#38BDF8', '#34D399'],
        size: 13,
        life: 0.35,
        speed: 0,
      };
    case 'spider_buggy':
      return {
        floorMark: 'web',
        floorColor: 'rgba(255, 255, 255, 0.65)',
        emitWhileIdle: false,
        interval: 0.075,
        particleShape: 'circle',
        colors: ['#FFFFFF', '#E2E8F0'],
        size: 2.5,
        life: 0.42,
        speed: 12,
      };
    case 'cap_shield':
    case 'ranger_zord':
    case 'wonder_chariot':
    case 'golden_tank':
    case 'gold_royce':
    case 'kitty_car':
      return {
        floorMark: 'tire',
        floorColor: 'rgba(28, 32, 38, 0.1)',
        emitWhileIdle: false,
        interval: 0.08,
        particleShape: 'star',
        colors:
          skinId === 'kitty_car'
            ? ['#F472B6', '#FFFFFF', '#FB7185']
            : skinId === 'golden_tank' || skinId === 'gold_royce' || skinId === 'wonder_chariot'
              ? ['#FACC15', '#F59E0B', '#FEF08A']
              : ['#EF4444', '#FFFFFF', '#3B82F6'],
        size: 3.4,
        life: 0.38,
        speed: 20,
      };
    case 'hulk_smash':
    case 'camo_tank':
    case 'totoro_bus':
    case 'tmnt_van':
      return {
        floorMark: 'tank',
        floorColor: 'rgba(22, 101, 52, 0.18)',
        emitWhileIdle: false,
        interval: 0.08,
        particleShape: 'rect',
        colors:
          skinId === 'tmnt_van'
            ? ['#22C55E', '#FACC15', '#EF4444']
            : ['#22C55E', '#15803D', '#84CC16'],
        size: 3.5,
        life: 0.38,
        speed: 28,
      };
    case 'minion_car':
    case 'spongebob':
    case 'scooby_van':
    case 'deadpool_taco':
      return {
        floorMark: 'tire',
        floorColor: 'rgba(234, 179, 8, 0.16)',
        emitWhileIdle: false,
        interval: 0.085,
        particleShape: 'circle',
        colors:
          skinId === 'spongebob'
            ? ['#38BDF8', '#FEF08A', '#FFFFFF']
            : skinId === 'deadpool_taco'
              ? ['#EF4444', '#18181B']
              : skinId === 'scooby_van'
                ? ['#2DD4BF', '#84CC16', '#F97316']
                : ['#FACC15', '#3B82F6', '#FEF08A'],
        size: 3.1,
        life: 0.42,
        speed: 18,
      };
    case 'mario_kart':
    case 'nyan_car':
      return {
        floorMark: 'rainbow',
        floorColor: 'rgba(239, 68, 68, 0.22)',
        emitWhileIdle: false,
        interval: 0.065,
        particleShape: 'star',
        colors: ['#EF4444', '#FACC15', '#22C55E', '#3B82F6', '#EC4899'],
        size: 3.5,
        life: 0.44,
        speed: 22,
      };
    case 'classic':
    default:
      return {
        floorMark: 'tank',
        floorColor: 'rgba(36, 40, 48, 0.1)',
        emitWhileIdle: false,
        interval: 0.2,
        particleShape: 'circle',
        colors: ['#6B7280'],
        size: 2,
        life: 0.18,
        speed: 10,
      };
  }
}

export function getSkinKillConfig(skinId: TankSkinId): SkinKillConfig {
  const extra = getExtraSkinKillConfig(skinId);
  if (extra) return extra;
  switch (skinId) {
    case 'santa':
      return {
        colors: ['#FFFFFF', '#E0F2FE', '#38BDF8'],
        ringColor: '#7DD3FC',
        shape: 'snow',
        debrisColor: '#DC2626',
        count: 24,
        speed: 175,
        label: 'Bão Tuyết!',
      };
    case 'golden_tank':
    case 'gold_royce':
    case 'wonder_chariot':
      return {
        colors: ['#FACC15', '#FEF08A', '#F59E0B'],
        ringColor: '#FACC15',
        shape: 'star',
        debrisColor: '#D97706',
        count: 22,
        speed: 170,
        label: 'Hoàng Kim!',
      };
    case 'batmobile':
    case 'venom_jeep':
      return {
        colors: skinId === 'venom_jeep' ? ['#0F172A', '#FFFFFF', '#475569'] : ['#6366F1', '#A855F7', '#1E293B'],
        ringColor: skinId === 'venom_jeep' ? '#0F172A' : '#818CF8',
        shape: 'rect',
        debrisColor: '#1E293B',
        count: 22,
        speed: 185,
      };
    case 'iron_car':
    case 'ufo':
    case 'dora_time':
    case 'gundam_rx':
    case 'stealth_tank':
    case 'f1_neon':
      return {
        colors:
          skinId === 'gundam_rx'
            ? ['#EC4899', '#38BDF8', '#FFFFFF']
            : skinId === 'dora_time'
              ? ['#38BDF8', '#FACC15', '#FFFFFF']
              : ['#38BDF8', '#22D3EE', '#E0F2FE'],
        ringColor: skinId === 'gundam_rx' ? '#EC4899' : '#38BDF8',
        shape: 'ring',
        debrisColor: '#0284C7',
        count: 18,
        speed: 165,
      };
    case 'spider_buggy':
      return {
        colors: ['#FFFFFF', '#E2E8F0', '#DC2626'],
        ringColor: '#FFFFFF',
        shape: 'circle',
        debrisColor: '#2563EB',
        count: 22,
        speed: 170,
      };
    case 'cap_shield':
    case 'ranger_zord':
    case 'superman_jet':
    case 'optimus_rig':
      return {
        colors: ['#EF4444', '#FFFFFF', '#2563EB'],
        ringColor: '#2563EB',
        shape: 'star',
        debrisColor: '#DC2626',
        count: 22,
        speed: 175,
      };
    case 'flash_bolt':
    case 'thor_thunder':
    case 'pika_kart':
    case 'cybertruck':
    case 'sonic_car':
      return {
        colors:
          skinId === 'thor_thunder' || skinId === 'cybertruck' || skinId === 'sonic_car'
            ? ['#38BDF8', '#FACC15', '#FFFFFF']
            : ['#FACC15', '#F59E0B', '#FEF08A'],
        ringColor: skinId === 'cybertruck' ? '#2DD4BF' : '#FACC15',
        shape: 'bolt',
        debrisColor: '#EAB308',
        count: 24,
        speed: 195,
      };
    case 'hulk_smash':
    case 'camo_tank':
    case 'totoro_bus':
    case 'tmnt_van':
      return {
        colors: ['#22C55E', '#15803D', '#84CC16'],
        ringColor: '#22C55E',
        shape: 'rect',
        debrisColor: '#166534',
        count: 22,
        speed: 180,
      };
    case 'panther_claws':
    case 'drift_jdm':
    case 'ghost_bus':
      return {
        colors: ['#D946EF', '#A855F7', '#F0ABFC'],
        ringColor: '#C084FC',
        shape: 'star',
        debrisColor: '#7E22CE',
        count: 22,
        speed: 175,
      };
    case 'mario_kart':
    case 'nyan_car':
      return {
        colors: ['#EF4444', '#FACC15', '#22C55E', '#3B82F6', '#EC4899'],
        ringColor: '#FACC15',
        shape: 'star',
        debrisColor: '#EC4899',
        count: 24,
        speed: 185,
      };
    case 'kitty_car':
      return {
        colors: ['#F472B6', '#FB7185', '#FFFFFF'],
        ringColor: '#F472B6',
        shape: 'star',
        debrisColor: '#EC4899',
        count: 22,
        speed: 170,
      };
    case 'minion_car':
    case 'spongebob':
      return {
        colors: ['#FACC15', '#38BDF8', '#FEF08A'],
        ringColor: '#FACC15',
        shape: 'circle',
        debrisColor: '#2563EB',
        count: 22,
        speed: 170,
      };
    case 'police_gt':
      return {
        colors: ['#EF4444', '#3B82F6', '#FFFFFF'],
        ringColor: '#3B82F6',
        shape: 'circle',
        debrisColor: '#18181B',
        count: 22,
        speed: 175,
      };
    case 'lamborghini':
    case 'ferrari':
    case 'mcqueen':
    case 'f1':
    case 'mclaren':
    case 'bugatti':
    case 'porsche':
    case 'koenigsegg':
    case 'aston_gt':
    case 'gtr_nismo':
    case 'mustang_gt':
    case 'deadpool_taco':
    case 'scooby_van':
    case 'thomas_train':
    case 'classic':
    default:
      return {
        colors: ['#EF4444', '#F59E0B', '#FDE047'],
        ringColor: '#F59E0B',
        shape: 'circle',
        debrisColor: '#242830',
        count: 20,
        speed: 175,
      };
  }
}

type GunStyle = 'heavy' | 'candy' | 'plasma' | 'gold' | 'chrome';

function drawMountedGun(
  ctx: CanvasRenderingContext2D,
  pal: TankPalette,
  recoilShift: number,
  activePowerUp: PowerUpType | null,
  style: GunStyle = 'heavy'
): void {
  const tipColor = activePowerUp ? WEAPON_TINT[activePowerUp] : pal.body;

  ctx.fillStyle = style === 'gold' ? '#92400E' : '#1E293B';
  ctx.beginPath();
  ctx.roundRect(-5.5, -5.5, 11, 11, 3);
  ctx.fill();
  ctx.strokeStyle = pal.body;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  if (style === 'candy') {
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#991B1B';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(1 - recoilShift, -3.4, BARREL_LEN - 1, 6.8, 2.2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = activePowerUp ? WEAPON_TINT[activePowerUp] : '#DC2626';
    ctx.fillRect(5 - recoilShift, -3.1, 3.6, 6.2);
    ctx.fillRect(12 - recoilShift, -3.1, 3.6, 6.2);
    ctx.fillRect(18.5 - recoilShift, -3.1, 3.8, 6.2);
    return;
  }

  if (style === 'plasma') {
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(1 - recoilShift, -3.8, BARREL_LEN - 1, 7.6, 2.4);
    ctx.fill();

    ctx.fillStyle = activePowerUp ? WEAPON_TINT[activePowerUp] : '#38BDF8';
    ctx.fillRect(5 - recoilShift, -1.6, BARREL_LEN - 7, 3.2);

    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(BARREL_LEN - 4 - recoilShift, -3.6, 3.5, 7.2);
    return;
  }

  ctx.fillStyle = style === 'gold' ? '#F59E0B' : style === 'chrome' ? '#475569' : '#1F2937';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(1 - recoilShift, -3.4, BARREL_LEN - 1, 6.8, 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = style === 'gold' ? '#FDE047' : '#334155';
  ctx.beginPath();
  ctx.roundRect(BARREL_LEN - 5.5 - recoilShift, -4.2, 5.5, 8.4, 1.5);
  ctx.fill();

  ctx.fillStyle = tipColor;
  ctx.fillRect(BARREL_LEN - 8.5 - recoilShift, -3.2, 3, 6.4);
}

function drawFourWheels(
  ctx: CanvasRenderingContext2D,
  frontX = 6,
  rearX = -12,
  wheelW = 7.5,
  wheelH = 3.2,
  offsetY = 10.5
): void {
  ctx.fillStyle = '#18181B';
  ctx.beginPath();
  ctx.roundRect(frontX, -offsetY - wheelH, wheelW, wheelH, 1.2);
  ctx.roundRect(frontX, offsetY, wheelW, wheelH, 1.2);
  ctx.roundRect(rearX, -offsetY - wheelH, wheelW + 1, wheelH, 1.2);
  ctx.roundRect(rearX, offsetY, wheelW + 1, wheelH, 1.2);
  ctx.fill();
}

function drawSleekCarBase(
  ctx: CanvasRenderingContext2D,
  bodyColor: string,
  strokeColor: string,
  stripeColor: string | null,
  rearWing = false
): void {
  drawFourWheels(ctx, 5, -12, 7.5, 3, 10.2);
  if (rearWing) {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-16, -11.5, 3.5, 23);
  }
  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-14, -10, 29, 20, [3, 7, 7, 3]);
  ctx.fill();
  ctx.stroke();

  if (stripeColor) {
    ctx.fillStyle = stripeColor;
    ctx.fillRect(-13, -2, 27, 4);
  }

  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.roundRect(-5, -6.2, 13, 12.4, 3);
  ctx.fill();
}

export function drawTankVehicle(
  ctx: CanvasRenderingContext2D,
  skinId: TankSkinId,
  pal: TankPalette,
  recoil: number,
  activePowerUp: PowerUpType | null,
  timeSec = 0
): void {
  const recoilShift = recoil * 4;

  if (drawExtraSkinVehicle(ctx, skinId, pal, recoil, activePowerUp, timeSec)) {
    return;
  }

  // Soft shadow
  ctx.fillStyle = 'rgba(28, 32, 38, 0.16)';
  ctx.beginPath();
  ctx.roundRect(-14, -12, 30, 26, 5);
  ctx.fill();

  switch (skinId) {
    case 'golden_tank': {
      ctx.fillStyle = '#451A03';
      ctx.beginPath();
      ctx.roundRect(-14, -13.5, 28, 5, 1.5);
      ctx.roundRect(-14, 8.5, 28, 5, 1.5);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-12, -10, 24, 20, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(-9, -6, 18, 3);
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'gold');
      return;
    }

    case 'camo_tank': {
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.roundRect(-14, -13.5, 28, 5, 1.5);
      ctx.roundRect(-14, 8.5, 28, 5, 1.5);
      ctx.fill();
      ctx.fillStyle = '#3F6212';
      ctx.strokeStyle = '#1A2E05';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-12, -10, 24, 20, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#65A30D';
      ctx.fillRect(-9, -8, 7, 5);
      ctx.fillRect(2, 2, 7, 6);
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'heavy');
      return;
    }

    case 'stealth_tank': {
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#2DD4BF';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-14, -11);
      ctx.lineTo(6, -11);
      ctx.lineTo(15, 0);
      ctx.lineTo(6, 11);
      ctx.lineTo(-14, 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2DD4BF';
      ctx.fillRect(-8, -3, 6, 6);
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'plasma');
      return;
    }

    case 'f1':
    case 'f1_neon': {
      const isNeon = skinId === 'f1_neon';
      drawFourWheels(ctx, 5, -13.5, 8.5, 4.4, 10);
      ctx.fillStyle = isNeon ? '#0F172A' : '#18181B';
      ctx.fillRect(-16, -12, 4, 24);
      ctx.fillStyle = isNeon ? '#22D3EE' : pal.body;
      ctx.fillRect(-15.5, -11, 2.5, 22);

      ctx.fillStyle = isNeon ? '#0F172A' : '#18181B';
      ctx.beginPath();
      ctx.moveTo(12, -11.5);
      ctx.lineTo(17.5, -9);
      ctx.lineTo(17.5, 9);
      ctx.lineTo(12, 11.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = isNeon ? '#0F172A' : pal.body;
      ctx.strokeStyle = isNeon ? '#22D3EE' : pal.dark;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-13, -7);
      ctx.lineTo(2, -7.5);
      ctx.lineTo(16.5, -2.5);
      ctx.lineTo(16.5, 2.5);
      ctx.lineTo(2, 7.5);
      ctx.lineTo(-13, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isNeon ? '#22D3EE' : '#FFFFFF';
      ctx.fillRect(-11, -1.3, 18, 2.6);
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, isNeon ? 'plasma' : 'chrome');
      return;
    }

    case 'lamborghini': {
      drawFourWheels(ctx, 5, -12, 7.5, 3, 10.2);
      ctx.fillStyle = '#64748B';
      ctx.fillRect(-16, -6, 3, 2.5);
      ctx.fillRect(-16, 3.5, 3, 2.5);
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#854D0E';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-14, -10.5);
      ctx.lineTo(6, -10.5);
      ctx.lineTo(16, -5.5);
      ctx.lineTo(16, 5.5);
      ctx.lineTo(6, 10.5);
      ctx.lineTo(-14, 10.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect(-5, -6, 13, 12, 2);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(-14.2, -8, 1.8, 4.2);
      ctx.fillRect(-14.2, 3.8, 1.8, 4.2);
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'heavy');
      return;
    }

    case 'ferrari':
      drawSleekCarBase(ctx, '#DC2626', '#7F1D1D', null, false);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(10, -2, 3, 4);
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'chrome');
      return;

    case 'bugatti':
      drawSleekCarBase(ctx, '#2563EB', '#1E3A8A', null, false);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(-14, -10, 13, 20);
      ctx.strokeStyle = '#93C5FD';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 8, Math.PI * 0.55, Math.PI * 1.45);
      ctx.stroke();
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'chrome');
      return;

    case 'porsche':
      drawSleekCarBase(ctx, '#F8FAFC', '#475569', '#2563EB', false);
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(12.5, -6.5, 2.1, 0, Math.PI * 2);
      ctx.arc(12.5, 6.5, 2.1, 0, Math.PI * 2);
      ctx.fill();
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'heavy');
      return;

    case 'mclaren':
      drawSleekCarBase(ctx, '#F97316', '#9A3412', '#18181B', true);
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'chrome');
      return;

    case 'koenigsegg':
      drawSleekCarBase(ctx, '#F1F5F9', '#334155', '#0EA5E9', true);
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'chrome');
      return;

    case 'aston_gt':
      drawSleekCarBase(ctx, '#64748B', '#1E293B', '#E2E8F0', false);
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'chrome');
      return;

    case 'gtr_nismo':
      drawSleekCarBase(ctx, '#E2E8F0', '#1E293B', '#DC2626', true);
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'heavy');
      return;

    case 'mustang_gt':
      drawSleekCarBase(ctx, '#1D4ED8', '#1E3A8A', '#FFFFFF', false);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(7, -4, 5, 8);
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'heavy');
      return;

    case 'gold_royce':
      drawFourWheels(ctx, 5, -12, 8, 3, 10.2);
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-15, -10.5, 31, 21, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(-7, -7, 15, 14);
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(13, -6, 2.5, 12);
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'gold');
      return;

    case 'cybertruck':
      drawFourWheels(ctx, 5, -12, 8, 3.2, 10.5);
      ctx.fillStyle = '#CBD5E1';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-14, -10.5);
      ctx.lineTo(15, -9.5);
      ctx.lineTo(16.5, 0);
      ctx.lineTo(15, 9.5);
      ctx.lineTo(-14, 10.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(-11, -7.5, 19, 15);
      ctx.fillStyle = '#2DD4BF';
      ctx.fillRect(14.5, -8.5, 1.8, 17);
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'plasma');
      return;

    case 'police_gt': {
      drawFourWheels(ctx, 5, -12, 7.5, 3, 10);
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.roundRect(-14, -10, 29, 20, [3, 6, 6, 3]);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-5, -10, 11, 20);
      const flash = Math.floor(timeSec * 8) % 2 === 0;
      ctx.fillStyle = flash ? '#EF4444' : '#3B82F6';
      ctx.fillRect(-3.5, -8, 3, 7.5);
      ctx.fillStyle = flash ? '#3B82F6' : '#EF4444';
      ctx.fillRect(-3.5, 0.5, 3, 7.5);
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'heavy');
      return;
    }

    case 'drift_jdm':
      drawSleekCarBase(ctx, '#7E22CE', '#3B0764', '#EC4899', true);
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'chrome');
      return;

    case 'batmobile':
      drawFourWheels(ctx, 5, -12, 8.5, 3.4, 10.4);
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-15, -13.5);
      ctx.lineTo(-4, -10);
      ctx.lineTo(14, -9);
      ctx.lineTo(17, -4);
      ctx.lineTo(13, 0);
      ctx.lineTo(17, 4);
      ctx.lineTo(14, 9);
      ctx.lineTo(-4, 10);
      ctx.lineTo(-15, 13.5);
      ctx.lineTo(-11, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.ellipse(7, 0, 2.5, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'plasma');
      return;

    case 'iron_car':
      drawSleekCarBase(ctx, '#B91C1C', '#7F1D1D', '#FACC15', false);
      ctx.fillStyle = '#E0F2FE';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(8.5, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'plasma');
      return;

    case 'spider_buggy':
      drawFourWheels(ctx, 5, -12, 8, 3.4, 10.5);
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#1E3A8A';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-13, -10, 28, 20, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2563EB';
      ctx.fillRect(-12, -9.5, 10, 4);
      ctx.fillRect(-12, 5.5, 10, 4);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(10.5, -4.5, 3, 1.8, 0.3, 0, Math.PI * 2);
      ctx.ellipse(10.5, 4.5, 3, 1.8, -0.3, 0, Math.PI * 2);
      ctx.fill();
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'heavy');
      return;

    case 'cap_shield':
      drawSleekCarBase(ctx, '#1D4ED8', '#1E3A8A', '#FFFFFF', false);
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(-5, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-5, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1D4ED8';
      ctx.beginPath();
      ctx.arc(-5, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'heavy');
      return;

    case 'flash_bolt':
      drawFourWheels(ctx, 5, -12, 7.5, 3, 10);
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-14, -9.5);
      ctx.lineTo(5, -9.5);
      ctx.lineTo(16.5, 0);
      ctx.lineTo(5, 9.5);
      ctx.lineTo(-14, 9.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-6, -12.5, 7, 3);
      ctx.fillRect(-6, 9.5, 7, 3);
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'chrome');
      return;

    case 'hulk_smash':
      drawFourWheels(ctx, 4, -13, 9.5, 4.2, 10.5);
      ctx.fillStyle = '#16A34A';
      ctx.strokeStyle = '#14532D';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-13, -10.5, 27, 21, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7E22CE';
      ctx.fillRect(-13, -10, 7, 20);
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'heavy');
      return;

    case 'thor_thunder':
      drawFourWheels(ctx, 5, -12, 8, 3.2, 10.2);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-16, -9, 6, 18);
      ctx.fillStyle = '#CBD5E1';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-12, -10, 27, 20, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(8, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'plasma');
      return;

    case 'ranger_zord':
      drawSleekCarBase(ctx, '#EF4444', '#991B1B', '#FFFFFF', true);
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'gold');
      return;

    case 'superman_jet':
      ctx.fillStyle = '#2563EB';
      ctx.strokeStyle = '#1E3A8A';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-14, -13);
      ctx.lineTo(4, -7);
      ctx.lineTo(17, 0);
      ctx.lineTo(4, 7);
      ctx.lineTo(-14, 13);
      ctx.lineTo(-10, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-15, -7, 4, 14);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(6, -3, 4, 6);
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'plasma');
      return;

    case 'wonder_chariot':
      drawFourWheels(ctx, 4, -12, 8, 3, 10.2);
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-13, -10, 27, 20, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2563EB';
      ctx.fillRect(-11, -8, 8, 16);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(8, -5, 4, 10);
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'gold');
      return;

    case 'panther_claws':
      drawSleekCarBase(ctx, '#18181B', '#A855F7', '#9333EA', false);
      ctx.fillStyle = '#E9D5FF';
      ctx.fillRect(10, -7, 3, 2);
      ctx.fillRect(10, 5, 3, 2);
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'plasma');
      return;

    case 'deadpool_taco':
      drawSleekCarBase(ctx, '#DC2626', '#18181B', '#18181B', true);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(9, -4, 2, 0, Math.PI * 2);
      ctx.arc(9, 4, 2, 0, Math.PI * 2);
      ctx.fill();
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'heavy');
      return;

    case 'venom_jeep':
      drawFourWheels(ctx, 4, -13, 9.5, 4, 10.5);
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-13, -10, 27, 20, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(7, -7);
      ctx.lineTo(13, -3);
      ctx.lineTo(9, -2);
      ctx.closePath();
      ctx.moveTo(7, 7);
      ctx.lineTo(13, 3);
      ctx.lineTo(9, 2);
      ctx.closePath();
      ctx.fill();
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'heavy');
      return;

    case 'optimus_rig':
      drawFourWheels(ctx, 5, -12, 8.5, 3.6, 10.4);
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#1E3A8A';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-14, -10, 29, 20, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2563EB';
      ctx.fillRect(-14, -10, 12, 20);
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(12, -8, 3, 16);
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'chrome');
      return;

    case 'gundam_rx':
      drawSleekCarBase(ctx, '#F8FAFC', '#1D4ED8', '#DC2626', true);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(10, -5, 3, 10);
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'plasma');
      return;

    case 'santa': {
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-14, -12.5);
      ctx.lineTo(12, -12.5);
      ctx.quadraticCurveTo(17, -12.5, 16, -9);
      ctx.moveTo(-14, 12.5);
      ctx.lineTo(12, 12.5);
      ctx.quadraticCurveTo(17, 12.5, 16, 9);
      ctx.stroke();

      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#991B1B';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-13, -10, 25, 20, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-13, -10, 4, 20);
      ctx.fillRect(8, -9, 3, 18);

      ctx.fillStyle = '#059669';
      ctx.fillRect(-9.5, -7.5, 5, 5);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(-9.5, 2.5, 5, 5);

      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'candy');
      return;
    }

    case 'ufo': {
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2 + timeSec * 1.6;
        ctx.fillStyle = i % 2 === 0 ? '#38BDF8' : '#34D399';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 10.5, Math.sin(a) * 10.5, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#BAE6FD';
      ctx.beginPath();
      ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
      ctx.fill();
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'plasma');
      return;
    }

    case 'dora_time':
      ctx.fillStyle = '#0284C7';
      ctx.strokeStyle = '#075985';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-14, -11, 28, 22, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(-10, -8, 20, 16, 3);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(10, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(-13.5, -5, 3, 10);
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'plasma');
      return;

    case 'pika_kart':
      drawFourWheels(ctx, 5, -12, 7.5, 3, 10);
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(-13, 0);
      ctx.lineTo(-17, -4);
      ctx.lineTo(-15, -6);
      ctx.lineTo(-18, -9);
      ctx.lineTo(-11, -3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#A16207';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-13, -10, 27, 20, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#18181B';
      ctx.fillRect(-10, -11.5, 5, 3);
      ctx.fillRect(-10, 8.5, 5, 3);
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(9, -6.5, 2.5, 0, Math.PI * 2);
      ctx.arc(9, 6.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'heavy');
      return;

    case 'minion_car':
      drawFourWheels(ctx, 5, -12, 7.5, 3, 10);
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#A16207';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-13, -10, 27, 20, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2563EB';
      ctx.beginPath();
      ctx.roundRect(-13, -10, 12, 20, [7, 0, 0, 7]);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(8.5, -4, 2.6, 0, Math.PI * 2);
      ctx.arc(8.5, 4, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.arc(9.2, -4, 1.1, 0, Math.PI * 2);
      ctx.arc(9.2, 4, 1.1, 0, Math.PI * 2);
      ctx.fill();
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'heavy');
      return;

    case 'mcqueen':
      drawFourWheels(ctx, 5, -12, 8, 3.2, 10);
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-14, -10, 29, 20, [4, 8, 8, 4]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-10, -9, 14, 2.5);
      ctx.fillRect(-10, 6.5, 14, 2.5);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(3, -6.5, 7, 13, 2);
      ctx.fill();
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'heavy');
      return;

    case 'mario_kart':
      drawFourWheels(ctx, 5, -12, 8, 3.5, 10.5);
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-13, -9.5, 27, 19, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2563EB';
      ctx.fillRect(-8, -7, 11, 14);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(8, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(6.5, -2, 3, 4);
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'heavy');
      return;

    case 'ghost_bus':
      ctx.fillStyle = '#F3E8FF';
      ctx.strokeStyle = '#7E22CE';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-14, -10.5, 28, 21, [8, 7, 7, 8]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#A855F7';
      ctx.beginPath();
      ctx.roundRect(-13, -9.5, 12, 19, [7, 0, 0, 7]);
      ctx.fill();
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.arc(8, -4.5, 2.2, 0, Math.PI * 2);
      ctx.arc(8, 4.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'plasma');
      return;

    case 'sonic_car':
      drawSleekCarBase(ctx, '#2563EB', '#1E3A8A', '#FACC15', true);
      ctx.fillStyle = '#FDE68A';
      ctx.fillRect(7, -5, 5, 10);
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'chrome');
      return;

    case 'spongebob':
      drawFourWheels(ctx, 5, -12, 7.5, 3, 10.2);
      ctx.fillStyle = '#FDE047';
      ctx.strokeStyle = '#A16207';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-13, -10, 27, 20, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#92400E';
      ctx.fillRect(-13, -10, 7, 20);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-6, -2, 5, 4);
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'heavy');
      return;

    case 'totoro_bus':
      drawFourWheels(ctx, 5, -12, 8, 3.2, 10.2);
      ctx.fillStyle = '#B45309';
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-14, -10.5, 28, 21, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF3C7';
      ctx.fillRect(-7, -8, 15, 16);
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.arc(10, -5, 2, 0, Math.PI * 2);
      ctx.arc(10, 5, 2, 0, Math.PI * 2);
      ctx.fill();
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'heavy');
      return;

    case 'scooby_van':
      drawFourWheels(ctx, 5, -12, 7.5, 3, 10.2);
      ctx.fillStyle = '#2DD4BF';
      ctx.strokeStyle = '#0F766E';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-14, -10, 28, 20, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#84CC16';
      ctx.fillRect(-13, -3, 26, 6);
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.arc(-6, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'heavy');
      return;

    case 'tmnt_van':
      drawFourWheels(ctx, 5, -12, 8, 3.2, 10.2);
      ctx.fillStyle = '#16A34A';
      ctx.strokeStyle = '#14532D';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-14, -10, 28, 20, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-13, -3, 26, 6);
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(6, -9, 4, 18);
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'heavy');
      return;

    case 'thomas_train':
      drawFourWheels(ctx, 5, -12, 8, 3, 10.2);
      ctx.fillStyle = '#2563EB';
      ctx.strokeStyle = '#1E3A8A';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-14, -10, 28, 20, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-14, -10, 5, 20);
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.arc(10, 0, 5.2, 0, Math.PI * 2);
      ctx.fill();
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'heavy');
      return;

    case 'kitty_car':
      drawSleekCarBase(ctx, '#F9A8D4', '#BE185D', '#FFFFFF', false);
      ctx.fillStyle = '#EC4899';
      ctx.beginPath();
      ctx.arc(-8, -5, 3, 0, Math.PI * 2);
      ctx.fill();
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'chrome');
      return;

    case 'nyan_car': {
      drawFourWheels(ctx, 5, -12, 7.5, 3, 10);
      ctx.fillStyle = '#FDE68A';
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-13, -10, 27, 20, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F472B6';
      ctx.fillRect(-10, -7, 20, 14);
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(-7, -4, 3, 3);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(2, 2, 3, 3);
      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'plasma');
      return;
    }

    case 'classic':
    default: {
      ctx.fillStyle = '#242830';
      ctx.beginPath();
      ctx.roundRect(-14, -13.5, 28, 5, 1.5);
      ctx.roundRect(-14, 8.5, 28, 5, 1.5);
      ctx.fill();

      ctx.fillStyle = pal.body;
      ctx.strokeStyle = pal.dark;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-12, -10, 24, 20, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#242830';
      ctx.beginPath();
      ctx.roundRect(2 - recoilShift, -2.6, BARREL_LEN - 2, 5.2, 1.5);
      ctx.fill();

      if (activePowerUp) {
        ctx.fillStyle = WEAPON_TINT[activePowerUp];
        ctx.fillRect(BARREL_LEN - 5 - recoilShift, -2.8, 4.5, 5.6);
      }

      ctx.fillStyle = pal.dark;
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(-1, 0, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = pal.light;
      ctx.beginPath();
      ctx.arc(-1, 0, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawThemedBullet(
  ctx: CanvasRenderingContext2D,
  b: BulletState,
  ownerSkin: TankSkinId,
  timeSec: number
): void {
  ctx.save();
  ctx.translate(b.x, b.y);

  if (b.kind === 'missile') {
    ctx.rotate(Math.atan2(b.vy, b.vx));
    ctx.fillStyle = '#1C2026';
    ctx.beginPath();
    ctx.roundRect(-7, -3.5, 13, 7, 2);
    ctx.fill();
    ctx.fillStyle = ownerSkin === 'santa' ? '#38BDF8' : '#D93829';
    ctx.beginPath();
    ctx.arc(5, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (b.kind === 'triple') {
    ctx.fillStyle = ownerSkin === 'santa' ? '#BAE6FD' : '#D97706';
    ctx.beginPath();
    ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1C2026';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (b.kind === 'gatling') {
    ctx.fillStyle = ownerSkin === 'santa' ? '#E0F2FE' : '#374151';
    ctx.beginPath();
    ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (b.kind === 'mine') {
    const pulse = 0.5 + 0.5 * Math.sin(timeSec * (b.selfGrace > 0 ? 5 : 10));
    // Subtle armed danger ring
    if (b.selfGrace <= 0) {
      ctx.strokeStyle = `rgba(220, 38, 38, ${0.18 + pulse * 0.22})`;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Spikes
    ctx.strokeStyle = '#1C2026';
    ctx.lineWidth = 2.2;
    for (let s = 0; s < 6; s += 1) {
      const a = (s * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 5);
      ctx.lineTo(Math.cos(a) * 10.5, Math.sin(a) * 10.5);
      ctx.stroke();
    }
    // Steel body
    ctx.fillStyle = '#374151';
    ctx.strokeStyle = '#1C2026';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Blinking armed light
    ctx.fillStyle = b.selfGrace > 0 ? '#F59E0B' : pulse > 0.45 ? '#EF4444' : '#7F1D1D';
    ctx.beginPath();
    ctx.arc(0, 0, 3.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (b.kind === 'phase_bomb') {
    const spin = timeSec * 7;
    const glow = 0.8 + 0.2 * Math.sin(timeSec * 14);
    ctx.fillStyle = 'rgba(124, 58, 237, 0.22)';
    ctx.beginPath();
    ctx.arc(0, 0, b.radius + 5 * glow, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#22D3EE';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius + 2.2, spin, spin + Math.PI * 1.3);
    ctx.stroke();

    ctx.fillStyle = '#7C3AED';
    ctx.strokeStyle = '#EDE9FE';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#67E8F9';
    ctx.beginPath();
    ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (drawExtraThemedBullet(ctx, b, ownerSkin, timeSec)) {
    ctx.restore();
    return;
  }

  const r = b.radius;
  switch (ownerSkin) {
    case 'santa':
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#7DD3FC';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-2.5, 0);
      ctx.lineTo(2.5, 0);
      ctx.moveTo(0, -2.5);
      ctx.lineTo(0, 2.5);
      ctx.stroke();
      break;

    case 'batmobile':
    case 'venom_jeep':
      ctx.rotate(timeSec * 14);
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = ownerSkin === 'venom_jeep' ? '#FFFFFF' : '#6366F1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -r - 1);
      ctx.lineTo(r + 1.5, 0);
      ctx.lineTo(0, r - 1);
      ctx.lineTo(-r - 1.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;

    case 'spider_buggy':
    case 'spongebob':
      ctx.fillStyle = ownerSkin === 'spongebob' ? '#E0F2FE' : '#FFFFFF';
      ctx.strokeStyle = ownerSkin === 'spongebob' ? '#38BDF8' : '#94A3B8';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;

    case 'cap_shield':
    case 'wonder_chariot':
      ctx.rotate(timeSec * 10);
      ctx.fillStyle = ownerSkin === 'wonder_chariot' ? '#FACC15' : '#DC2626';
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = ownerSkin === 'wonder_chariot' ? '#DC2626' : '#2563EB';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      break;

    case 'flash_bolt':
    case 'thor_thunder':
    case 'pika_kart':
    case 'sonic_car':
      ctx.fillStyle =
        ownerSkin === 'thor_thunder' || ownerSkin === 'sonic_car' ? '#38BDF8' : '#FACC15';
      ctx.strokeStyle = '#1C2026';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      break;

    case 'iron_car':
    case 'ufo':
    case 'dora_time':
    case 'f1_neon':
    case 'gundam_rx':
    case 'stealth_tank':
      ctx.fillStyle = ownerSkin === 'gundam_rx' ? '#EC4899' : '#38BDF8';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      break;

    case 'hulk_smash':
    case 'camo_tank':
    case 'mario_kart':
    case 'tmnt_van':
    case 'totoro_bus':
      ctx.fillStyle = '#22C55E';
      ctx.strokeStyle = '#14532D';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (ownerSkin === 'tmnt_van') {
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;

    case 'minion_car':
      ctx.rotate(timeSec * 12);
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 1, r, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      break;

    case 'ghost_bus':
    case 'panther_claws':
    case 'drift_jdm':
      ctx.fillStyle = '#A855F7';
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F3E8FF';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      break;

    case 'kitty_car':
      ctx.fillStyle = '#EC4899';
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      break;

    case 'nyan_car': {
      const rainbow = ['#EF4444', '#FACC15', '#22C55E', '#3B82F6', '#EC4899'];
      ctx.fillStyle = rainbow[Math.floor(timeSec * 14) % rainbow.length];
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.7, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'lamborghini':
    case 'ferrari':
    case 'mcqueen':
    case 'f1':
    case 'ranger_zord':
    case 'mclaren':
    case 'gtr_nismo':
    case 'deadpool_taco':
    case 'superman_jet':
    case 'thomas_train':
      ctx.fillStyle = ownerSkin === 'mclaren' ? '#F97316' : '#EF4444';
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
      ctx.fill();
      break;

    case 'cybertruck':
      ctx.rotate(Math.atan2(b.vy, b.vx));
      ctx.fillStyle = '#2DD4BF';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1;
      ctx.fillRect(-r, -r * 0.75, r * 2, r * 1.5);
      ctx.strokeRect(-r, -r * 0.75, r * 2, r * 1.5);
      break;

    case 'police_gt':
    case 'optimus_rig': {
      const alt = Math.floor(timeSec * 12) % 2 === 0;
      ctx.fillStyle = alt ? '#EF4444' : '#3B82F6';
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'golden_tank':
    case 'gold_royce':
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;

    case 'bugatti':
    case 'koenigsegg':
    case 'mustang_gt':
    case 'porsche':
    case 'aston_gt':
    case 'scooby_van':
      ctx.fillStyle =
        ownerSkin === 'scooby_van'
          ? '#F97316'
          : ownerSkin === 'porsche' || ownerSkin === 'aston_gt'
            ? '#475569'
            : '#2563EB';
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#E0F2FE';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2);
      ctx.fill();
      break;

    case 'classic':
    default:
      ctx.fillStyle = '#1C2026';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      break;
  }

  ctx.restore();
}
