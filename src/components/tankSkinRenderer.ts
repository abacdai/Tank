import type { BulletState, PowerUpType, TankPalette, TankSkinId } from '../shared/gameTypes.ts';
import {
  drawExtraSkinVehicle,
  drawExtraThemedBullet,
  getExtraSkinKillConfig,
  getExtraSkinTrailConfig,
} from './tankSkinExtraRenderer.ts';
import { drawThemedSkinBarrel } from './skinBarrelRenderer.ts';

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

function drawFourWheels(
  ctx: CanvasRenderingContext2D,
  frontX = 6,
  rearX = -12,
  wheelW = 7.5,
  wheelH = 3.2,
  offsetY = 10.5,
  rimColor?: string
): void {
  ctx.fillStyle = '#18181B';
  ctx.beginPath();
  ctx.roundRect(frontX, -offsetY - wheelH, wheelW, wheelH, 1.2);
  ctx.roundRect(frontX, offsetY, wheelW, wheelH, 1.2);
  ctx.roundRect(rearX, -offsetY - wheelH, wheelW + 1, wheelH, 1.2);
  ctx.roundRect(rearX, offsetY, wheelW + 1, wheelH, 1.2);
  ctx.fill();
  if (rimColor) {
    ctx.fillStyle = rimColor;
    ctx.fillRect(frontX + 2, -offsetY - wheelH + 0.8, wheelW - 4, 1.2);
    ctx.fillRect(frontX + 2, offsetY + wheelH - 2, wheelW - 4, 1.2);
    ctx.fillRect(rearX + 2, -offsetY - wheelH + 0.8, wheelW - 3, 1.2);
    ctx.fillRect(rearX + 2, offsetY + wheelH - 2, wheelW - 3, 1.2);
  }
}

export function drawTankVehicle(
  ctx: CanvasRenderingContext2D,
  skinId: TankSkinId,
  pal: TankPalette,
  recoil: number,
  activePowerUp: PowerUpType | null,
  timeSec = 0
): void {
  const gun = (drawMount = true) =>
    drawThemedSkinBarrel(ctx, skinId, pal, recoil, activePowerUp, timeSec, drawMount);

  if (drawExtraSkinVehicle(ctx, skinId, pal, recoil, activePowerUp, timeSec)) {
    return;
  }

  // Soft grounded shadow
  ctx.fillStyle = 'rgba(28, 32, 38, 0.16)';
  ctx.beginPath();
  ctx.roundRect(-14, -12, 30, 26, 5);
  ctx.fill();

  switch (skinId) {
    case 'golden_tank': {
      // Ornate imperial sovereign heavy tank with wide sloped skirts & ruby trim
      ctx.fillStyle = '#451A03';
      ctx.beginPath();
      ctx.roundRect(-15, -14, 30, 5.2, 1.6);
      ctx.roundRect(-15, 8.8, 30, 5.2, 1.6);
      ctx.fill();
      ctx.fillStyle = '#D97706';
      ctx.fillRect(-13, -13, 26, 3.2);
      ctx.fillRect(-13, 9.8, 26, 3.2);
      // Beveled octagonal golden chassis
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-14, -9);
      ctx.lineTo(10, -9);
      ctx.lineTo(15, -5.5);
      ctx.lineTo(15, 5.5);
      ctx.lineTo(10, 9);
      ctx.lineTo(-14, 9);
      ctx.lineTo(-16, 5);
      ctx.lineTo(-16, -5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Velvet royal crimson side trim
      ctx.fillStyle = '#991B1B';
      ctx.fillRect(-11, -8.5, 19, 2.2);
      ctx.fillRect(-11, 6.3, 19, 2.2);
      // Jewelled octagonal turret crown
      ctx.fillStyle = '#FEF08A';
      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(-1, 0, 7.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(-6, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();
      gun(false);
      return;
    }

    case 'camo_tank': {
      // Rugged sloped scout tank destroyer with strapped foliage & antenna
      ctx.fillStyle = '#1F2937';
      ctx.beginPath();
      ctx.roundRect(-15, -13.5, 29, 4.8, 1.5);
      ctx.roundRect(-15, 8.7, 29, 4.8, 1.5);
      ctx.fill();
      ctx.fillStyle = '#3F6212';
      ctx.strokeStyle = '#1A2E05';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-14, -9.5);
      ctx.lineTo(7, -9.5);
      ctx.lineTo(15, -6);
      ctx.lineTo(15, 6);
      ctx.lineTo(7, 9.5);
      ctx.lineTo(-14, 9.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Multi-tone woodland camo blotches
      ctx.fillStyle = '#65A30D';
      ctx.beginPath();
      ctx.ellipse(-7, -5, 4.5, 3, 0.3, 0, Math.PI * 2);
      ctx.ellipse(5, 4, 5, 3.2, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#422006';
      ctx.beginPath();
      ctx.ellipse(3, -5.5, 3.8, 2.2, -0.2, 0, Math.PI * 2);
      ctx.fill();
      // Bushy strapped twigs on rear deck
      ctx.fillStyle = '#15803D';
      ctx.beginPath();
      ctx.arc(-11, -6, 3.2, 0, Math.PI * 2);
      ctx.arc(-11, 5, 3.4, 0, Math.PI * 2);
      ctx.fill();
      // Whip radio antenna
      ctx.strokeStyle = '#1A2E05';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-10, -8);
      ctx.lineTo(-18, -13);
      ctx.stroke();
      gun();
      return;
    }

    case 'stealth_tank': {
      // Sharp faceted F-117 diamond hull with glowing cyan stealth seam
      ctx.fillStyle = '#090D16';
      ctx.strokeStyle = '#2DD4BF';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-15, -12);
      ctx.lineTo(4, -12);
      ctx.lineTo(17, 0);
      ctx.lineTo(4, 12);
      ctx.lineTo(-15, 12);
      ctx.lineTo(-11, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.45)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-11, 0);
      ctx.lineTo(16, 0);
      ctx.moveTo(-3, -11.5);
      ctx.lineTo(-11, 0);
      ctx.lineTo(-3, 11.5);
      ctx.stroke();
      ctx.fillStyle = '#2DD4BF';
      ctx.beginPath();
      ctx.moveTo(2, 0);
      ctx.lineTo(-3, -4);
      ctx.lineTo(-8, 0);
      ctx.lineTo(-3, 4);
      ctx.closePath();
      ctx.fill();
      gun(false);
      return;
    }

    case 'f1':
    case 'f1_neon': {
      const isNeon = skinId === 'f1_neon';
      // Exposed open wheels + suspension wishbones
      drawFourWheels(ctx, 4.5, -14, 8.2, 4.3, 10.2, isNeon ? '#22D3EE' : undefined);
      ctx.strokeStyle = isNeon ? '#22D3EE' : '#334155';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(8, -6);
      ctx.lineTo(8, -10.5);
      ctx.moveTo(8, 6);
      ctx.lineTo(8, 10.5);
      ctx.moveTo(-9, -6);
      ctx.lineTo(-9, -10.5);
      ctx.moveTo(-9, 6);
      ctx.lineTo(-9, 10.5);
      ctx.stroke();
      // Wide sculpted DRS rear wing
      ctx.fillStyle = isNeon ? '#0F172A' : '#18181B';
      ctx.fillRect(-17, -12.5, 4.5, 25);
      ctx.fillStyle = isNeon ? '#22D3EE' : pal.body;
      ctx.fillRect(-16.2, -11.5, 2.2, 23);
      // Wide front aero wing with endplates
      ctx.fillStyle = isNeon ? '#0F172A' : '#18181B';
      ctx.beginPath();
      ctx.moveTo(12, -12);
      ctx.lineTo(18.2, -9.5);
      ctx.lineTo(18.2, 9.5);
      ctx.lineTo(12, 12);
      ctx.closePath();
      ctx.fill();
      // Coke-bottle narrow fuselage & sculpted sidepods
      ctx.fillStyle = isNeon ? '#090D16' : pal.body;
      ctx.strokeStyle = isNeon ? '#22D3EE' : pal.dark;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-13, -5.5);
      ctx.lineTo(-6, -8.2);
      ctx.lineTo(4, -7.8);
      ctx.lineTo(17, -2.1);
      ctx.lineTo(17, 2.1);
      ctx.lineTo(4, 7.8);
      ctx.lineTo(-6, 8.2);
      ctx.lineTo(-13, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Halo cockpit arch
      ctx.strokeStyle = isNeon ? '#F472B6' : '#0F172A';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.2, 3.3, 0, 0, Math.PI * 2);
      ctx.stroke();
      gun();
      return;
    }

    case 'lamborghini': {
      // Aggressive razor-edged hexagonal wedge hypercar
      drawFourWheels(ctx, 5, -12.5, 7.5, 3, 10.4, '#FACC15');
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(-16.5, -5.5, 3, 2.2);
      ctx.fillRect(-16.5, 3.3, 3, 2.2);
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#713F12';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-14.5, -10.5);
      ctx.lineTo(6, -11);
      ctx.lineTo(17, -5.5);
      ctx.lineTo(17, 5.5);
      ctx.lineTo(6, 11);
      ctx.lineTo(-14.5, 10.5);
      ctx.lineTo(-15.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Side scissor air intakes + louver engine slats
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.moveTo(-2, -10.6);
      ctx.lineTo(4, -7.2);
      ctx.lineTo(-6, -6.5);
      ctx.closePath();
      ctx.moveTo(-2, 10.6);
      ctx.lineTo(4, 7.2);
      ctx.lineTo(-6, 6.5);
      ctx.closePath();
      ctx.fill();
      for (const lx of [-11, -8.5, -6]) {
        ctx.fillRect(lx, -4.5, 1.5, 9);
      }
      // Y-shaped DRL headlights
      ctx.strokeStyle = '#FEF9C3';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(13, -7);
      ctx.lineTo(16, -4.5);
      ctx.moveTo(13, 7);
      ctx.lineTo(16, 4.5);
      ctx.stroke();
      gun();
      return;
    }

    case 'ferrari': {
      // Curvy teardrop Italian mid-engine V12 GT with glass engine deck
      drawFourWheels(ctx, 4.5, -12, 7.5, 3, 10.2, '#FACC15');
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-14.5, -7);
      ctx.quadraticCurveTo(-8, -11.5, 2, -9.8);
      ctx.quadraticCurveTo(13, -9.2, 16.5, -4);
      ctx.lineTo(16.5, 4);
      ctx.quadraticCurveTo(13, 9.2, 2, 9.8);
      ctx.quadraticCurveTo(-8, 11.5, -14.5, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glass V12 rear engine bay
      ctx.fillStyle = '#1C1917';
      ctx.beginPath();
      ctx.roundRect(-12, -4.8, 9, 9.6, 2);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(-10.5, -3.2, 6, 1.8);
      ctx.fillRect(-10.5, 1.4, 6, 1.8);
      // Teardrop dark cockpit + yellow Scuderia badge
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.ellipse(2.5, 0, 5.5, 6.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(10.5, -2, 3, 4);
      // Twin round Ferrari tail lights
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(-14.2, -5, 1.8, 0, Math.PI * 2);
      ctx.arc(-14.2, 5, 1.8, 0, Math.PI * 2);
      ctx.fill();
      gun();
      return;
    }

    case 'bugatti': {
      // Iconic two-tone horseshoe hypercar with sweeping C-line arch & spine fin
      drawFourWheels(ctx, 4.5, -12, 8, 3.2, 10.2, '#38BDF8');
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#1E3A8A';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-15, -10.5, 31, 21, [6, 9, 9, 6]);
      ctx.fill();
      ctx.stroke();
      // Iconic cobalt front sweeping inside the C-line
      ctx.fillStyle = '#2563EB';
      ctx.beginPath();
      ctx.moveTo(-2, -10);
      ctx.quadraticCurveTo(10, -10, 15.8, -4.5);
      ctx.lineTo(15.8, 4.5);
      ctx.quadraticCurveTo(10, 10, -2, 10);
      ctx.quadraticCurveTo(5, 0, -2, -10);
      ctx.closePath();
      ctx.fill();
      // Chrome C-line arch + center spine crest
      ctx.strokeStyle = '#BAE6FD';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-2, -9.8);
      ctx.quadraticCurveTo(5, 0, -2, 9.8);
      ctx.stroke();
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(-13, -1, 26, 2);
      // Curved horseshoe nose hint
      ctx.fillStyle = '#09090B';
      ctx.beginPath();
      ctx.ellipse(15, 0, 2.2, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
      gun();
      return;
    }

    case 'porsche': {
      // Wide-hipped 911 GT3 RS with round bug-eye headlights & swan-neck wing
      drawFourWheels(ctx, 4.5, -12.5, 7.6, 3.3, 10.2);
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.4;
      // Pronounced curvy wide rear haunches
      ctx.beginPath();
      ctx.moveTo(-14, -9.5);
      ctx.quadraticCurveTo(-5, -12.4, 3, -9.2);
      ctx.quadraticCurveTo(13, -9.5, 16, -4.5);
      ctx.lineTo(16, 4.5);
      ctx.quadraticCurveTo(13, 9.5, 3, 9.2);
      ctx.quadraticCurveTo(-5, 12.4, -14, 9.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Racing blue stripe & swan-neck GT3 wing
      ctx.fillStyle = '#2563EB';
      ctx.fillRect(-13, -2, 28, 4);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(-16.5, -11.5, 3, 23);
      // Iconic round Porsche headlights
      ctx.fillStyle = '#FEF08A';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(12.2, -6.4, 2.5, 0, Math.PI * 2);
      ctx.arc(12.2, 6.4, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      gun();
      return;
    }

    case 'mclaren': {
      // Streamlined P1 boomerang-vent teardrop canopy hypercar
      drawFourWheels(ctx, 4.5, -12, 7.5, 3.2, 10.2, '#F97316');
      ctx.fillStyle = '#F97316';
      ctx.strokeStyle = '#9A3412';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-15, -8.5);
      ctx.quadraticCurveTo(-2, -11.5, 11, -8);
      ctx.quadraticCurveTo(17, -4.5, 17, 0);
      ctx.quadraticCurveTo(17, 4.5, 11, 8);
      ctx.quadraticCurveTo(-2, 11.5, -15, 8.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Massive dark glass teardrop cockpit + deep carbon door tunnels
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.moveTo(-11, -3.5);
      ctx.quadraticCurveTo(0, -7.8, 9, -4);
      ctx.quadraticCurveTo(11.5, 0, 9, 4);
      ctx.quadraticCurveTo(0, 7.8, -11, 3.5);
      ctx.closePath();
      ctx.fill();
      // Split rear carbon wing
      ctx.fillStyle = '#18181B';
      ctx.fillRect(-17.5, -11.5, 3.5, 9.5);
      ctx.fillRect(-17.5, 2, 3.5, 9.5);
      gun();
      return;
    }

    case 'koenigsegg': {
      // Wraparound fighter-jet canopy hypercar with swept dihedral fenders
      drawFourWheels(ctx, 4.5, -12.5, 7.8, 3.2, 10.3, '#0EA5E9');
      ctx.fillStyle = '#F1F5F9';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-15, -11);
      ctx.lineTo(-4, -9.8);
      ctx.lineTo(13, -8.5);
      ctx.lineTo(18, -3.2);
      ctx.lineTo(18, 3.2);
      ctx.lineTo(13, 8.5);
      ctx.lineTo(-4, 9.8);
      ctx.lineTo(-15, 11);
      ctx.lineTo(-13, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Fighter-jet wraparound canopy visor
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(3.5, 0, 6.2, -Math.PI * 0.6, Math.PI * 0.6);
      ctx.lineTo(-5, 4.5);
      ctx.lineTo(-5, -4.5);
      ctx.closePath();
      ctx.fill();
      // Cyan tri-fin aero accents
      ctx.fillStyle = '#0EA5E9';
      ctx.fillRect(-15, -10.5, 5, 2.2);
      ctx.fillRect(-15, 8.3, 5, 2.2);
      ctx.fillRect(-16, -1.2, 6, 2.4);
      gun();
      return;
    }

    case 'aston_gt': {
      // Long-hood British grand tourer with iconic wide silver front grille
      drawFourWheels(ctx, 6, -12.5, 7.5, 3, 10, '#E2E8F0');
      ctx.fillStyle = '#1E3A34';
      ctx.strokeStyle = '#064E3B';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-15, -8.8);
      ctx.lineTo(11, -9.5);
      ctx.quadraticCurveTo(17, -6, 17, 0);
      ctx.quadraticCurveTo(17, 6, 11, 9.5);
      ctx.lineTo(-15, 8.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Classic silver DB grill lip + bonnet vents
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(15.2, -5.2, 2, 10.4);
      ctx.fillRect(3, -7.2, 5, 1.4);
      ctx.fillRect(3, 5.8, 5, 1.4);
      // Set-back fastback cabin
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect(-10, -5.8, 12, 11.6, 3.5);
      ctx.fill();
      gun();
      return;
    }

    case 'gtr_nismo': {
      // Boxy squared widebody Japanese Godzilla GT with quad round red taillights
      drawFourWheels(ctx, 5, -12.5, 8, 3.4, 10.4, '#DC2626');
      ctx.fillStyle = '#E2E8F0';
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-14.5, -10.6, 30, 21.2, 2.5);
      ctx.fill();
      ctx.stroke();
      // Black carbon roof & hood center with crimson NISMO trim
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(-13, -7.5, 25, 15);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-14, -10.6, 28, 2.1);
      ctx.fillRect(-14, 8.5, 28, 2.1);
      // Giant GT rear wing
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(-17.5, -12, 3.6, 24);
      // Quad glowing red skyline taillights
      ctx.fillStyle = '#EF4444';
      for (const ty of [-7.5, -4.5, 4.5, 7.5]) {
        ctx.beginPath();
        ctx.arc(-14.6, ty, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      gun();
      return;
    }

    case 'mustang_gt': {
      // Muscular American fastback with huge protruding chrome supercharger blower
      drawFourWheels(ctx, 5.5, -12.5, 8, 3.6, 10.3, '#CBD5E1');
      ctx.fillStyle = '#1D4ED8';
      ctx.strokeStyle = '#1E3A8A';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-15, -10.4, 30.5, 20.8, [2, 4, 4, 2]);
      ctx.fill();
      ctx.stroke();
      // Classic twin bold white muscle stripes
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-14.5, -3.8, 29.5, 2.5);
      ctx.fillRect(-14.5, 1.3, 29.5, 2.5);
      // Raised chrome supercharger hood scoop
      ctx.fillStyle = '#94A3B8';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.1;
      ctx.fillRect(6, -3.6, 6.5, 7.2);
      ctx.strokeRect(6, -3.6, 6.5, 7.2);
      // Tri-bar red taillights
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(-15.5, -8.5, 1.6, 4.5);
      ctx.fillRect(-15.5, 4, 1.6, 4.5);
      gun();
      return;
    }

    case 'gold_royce': {
      // Regal elongated luxury coupe with Pantheon gold grill & whitewall tires
      drawFourWheels(ctx, 6.5, -13.5, 8.2, 3.2, 10.4, '#FEF9C3');
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-16.5, -10.8, 33, 21.6, 3);
      ctx.fill();
      ctx.stroke();
      // Velvet burgundy two-tone roof panel
      ctx.fillStyle = '#450A0A';
      ctx.fillRect(-11, -7.8, 17, 15.6);
      // Iconic vertical Pantheon chrome-gold radiator grill
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(14, -6.5, 3, 13);
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 1;
      for (const gy of [-4, -1.5, 1.5, 4]) {
        ctx.beginPath();
        ctx.moveTo(14, gy);
        ctx.lineTo(17, gy);
        ctx.stroke();
      }
      gun();
      return;
    }

    case 'cybertruck': {
      // Razor-sharp folded stainless steel origami wedge
      drawFourWheels(ctx, 5, -12, 8.2, 3.4, 10.6);
      ctx.fillStyle = '#CBD5E1';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-15, -10.8);
      ctx.lineTo(14, -9.8);
      ctx.lineTo(18, 0);
      ctx.lineTo(14, 9.8);
      ctx.lineTo(-15, 10.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Polygonal folded dark glass triangle roof ridge
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.moveTo(-12, -8);
      ctx.lineTo(10, -7.2);
      ctx.lineTo(1, 0);
      ctx.lineTo(10, 7.2);
      ctx.lineTo(-12, 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2DD4BF';
      ctx.fillRect(14, -8.5, 2, 17);
      gun(false);
      return;
    }

    case 'police_gt': {
      // Interceptor cruiser with heavy front push-bar & glowing twin lightbar
      drawFourWheels(ctx, 5, -12, 7.6, 3.2, 10.2);
      // Heavy front steel bull push-bar
      ctx.fillStyle = '#334155';
      ctx.fillRect(14.5, -7.5, 3, 15);
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.roundRect(-14.5, -10.2, 29.5, 20.4, [3, 6, 6, 3]);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-5.5, -10.2, 11.5, 20.4);
      const flash = Math.floor(timeSec * 8) % 2 === 0;
      ctx.fillStyle = flash ? 'rgba(239,68,68,0.4)' : 'rgba(59,130,246,0.4)';
      ctx.beginPath();
      ctx.arc(-1, flash ? -4.5 : 4.5, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = flash ? '#EF4444' : '#3B82F6';
      ctx.fillRect(-3.2, -8.2, 3.5, 7.6);
      ctx.fillStyle = flash ? '#3B82F6' : '#EF4444';
      ctx.fillRect(-3.2, 0.6, 3.5, 7.6);
      gun();
      return;
    }

    case 'drift_jdm': {
      // Slammed widebody drift coupe with neon purple underglow & angled wing
      ctx.fillStyle = 'rgba(236, 72, 153, 0.34)';
      ctx.beginPath();
      ctx.roundRect(-16, -13, 33, 26, 6);
      ctx.fill();
      drawFourWheels(ctx, 4.5, -12.5, 8.2, 3.6, 10.8, '#EC4899');
      // Flared widebody fenders
      ctx.fillStyle = '#6B21A8';
      ctx.strokeStyle = '#EC4899';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-14.5, -10.8, 30, 21.6, 4);
      ctx.fill();
      ctx.stroke();
      // Diagonal pink kanji racing slash
      ctx.fillStyle = '#EC4899';
      ctx.beginPath();
      ctx.moveTo(-6, -10.4);
      ctx.lineTo(1, -10.4);
      ctx.lineTo(-9, 10.4);
      ctx.lineTo(-14, 10.4);
      ctx.closePath();
      ctx.fill();
      // Giant curved drift wing
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.moveTo(-17.5, -13);
      ctx.lineTo(-13.5, -11);
      ctx.lineTo(-13.5, 11);
      ctx.lineTo(-17.5, 13);
      ctx.closePath();
      ctx.fill();
      gun();
      return;
    }

    case 'batmobile': {
      // Dramatic scalloped bat-wing Tumbler with twin rear jet cones
      drawFourWheels(ctx, 5, -12.5, 8.5, 3.5, 10.6);
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(-14.5, -4.5, 2.4, 0, Math.PI * 2);
      ctx.arc(-14.5, 4.5, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#09090B';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-16, -14.5);
      ctx.lineTo(-4, -10);
      ctx.lineTo(14, -9.2);
      ctx.lineTo(18, -4.5);
      ctx.lineTo(12.5, 0);
      ctx.lineTo(18, 4.5);
      ctx.lineTo(14, 9.2);
      ctx.lineTo(-4, 10);
      ctx.lineTo(-16, 14.5);
      ctx.lineTo(-11, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.ellipse(6.5, 0, 2.6, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      gun(false);
      return;
    }

    case 'iron_car': {
      // Armored Stark suit cruiser with sculpted gold pauldrons & glowing Arc core
      ctx.fillStyle = '#B91C1C';
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-14, -9);
      ctx.lineTo(-5, -13);
      ctx.lineTo(6, -12);
      ctx.lineTo(16, -5.5);
      ctx.lineTo(16, 5.5);
      ctx.lineTo(6, 12);
      ctx.lineTo(-5, 13);
      ctx.lineTo(-14, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Gold helmet & shoulder plate overlays
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-11, -10.5, 8, 4.5);
      ctx.fillRect(-11, 6, 8, 4.5);
      // Glowing pulsing Arc Reactor core
      const glow = 0.78 + Math.sin(timeSec * 12) * 0.22;
      ctx.fillStyle = '#E0F2FE';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(8, 0, 3.6 * glow, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      gun(false);
      return;
    }

    case 'spider_buggy': {
      // Agile exposed web buggy with diagonal spider-leg roll bars & giant white lenses
      drawFourWheels(ctx, 5, -12, 8.2, 3.6, 10.8);
      ctx.strokeStyle = '#1E3A8A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-12, -10);
      ctx.lineTo(11, 10);
      ctx.moveTo(-12, 10);
      ctx.lineTo(11, -10);
      ctx.stroke();
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-12, -9.5, 27, 19, 8);
      ctx.fill();
      ctx.stroke();
      // Expressive tilted white Spider-Man eye lenses
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(9.5, -4.8, 3.8, 2.2, 0.35, 0, Math.PI * 2);
      ctx.ellipse(9.5, 4.8, 3.8, 2.2, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      gun();
      return;
    }

    case 'cap_shield': {
      // Military wing roadster proudly carrying the huge round vibranium shield
      drawFourWheels(ctx, 5, -12.5, 7.6, 3.2, 10.3);
      ctx.fillStyle = '#1D4ED8';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-14, -9.5);
      ctx.lineTo(10, -10);
      ctx.lineTo(16.5, -4);
      ctx.lineTo(16.5, 4);
      ctx.lineTo(10, 10);
      ctx.lineTo(-14, 9.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // White head-wing flaps
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(4, -10);
      ctx.lineTo(-2, -14);
      ctx.lineTo(-4, -9.5);
      ctx.moveTo(4, 10);
      ctx.lineTo(-2, 14);
      ctx.lineTo(-4, 9.5);
      ctx.fill();
      // Huge concentric Vibranium Shield mounted on back
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(-5, 0, 8.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-5, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1D4ED8';
      ctx.beginPath();
      ctx.arc(-5, 0, 2.8, 0, Math.PI * 2);
      ctx.fill();
      gun();
      return;
    }

    case 'flash_bolt': {
      // Razor speedster dart with swept golden ear-wing lightning bolts
      drawFourWheels(ctx, 5, -12, 7.2, 2.8, 10);
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(-2, -9.5);
      ctx.lineTo(-13, -15.5);
      ctx.lineTo(-7, -8.5);
      ctx.moveTo(-2, 9.5);
      ctx.lineTo(-13, 15.5);
      ctx.lineTo(-7, 8.5);
      ctx.fill();
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-14, -8.8);
      ctx.lineTo(4, -9.2);
      ctx.lineTo(18, 0);
      ctx.lineTo(4, 9.2);
      ctx.lineTo(-14, 8.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glowing lightning emblem circle
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(3, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(1.5, -2.5, 3, 5);
      gun();
      return;
    }

    case 'hulk_smash': {
      // Gigantic wide-track monster juggernaut with massive protruding treads
      drawFourWheels(ctx, 2.5, -14.5, 11.2, 5.2, 10.6);
      ctx.fillStyle = '#16A34A';
      ctx.strokeStyle = '#052E16';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-14, -10.8, 29, 21.6, 5);
      ctx.fill();
      ctx.stroke();
      // Rippling broad shoulder muscle plates
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.arc(8, -7, 4.5, 0, Math.PI * 2);
      ctx.arc(8, 7, 4.5, 0, Math.PI * 2);
      ctx.fill();
      // Torn purple shorts back deck
      ctx.fillStyle = '#7E22CE';
      ctx.beginPath();
      ctx.moveTo(-14, -10.5);
      ctx.lineTo(-5, -10.5);
      ctx.lineTo(-7, -4);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-7, 5);
      ctx.lineTo(-5, 10.5);
      ctx.lineTo(-14, 10.5);
      ctx.closePath();
      ctx.fill();
      gun();
      return;
    }

    case 'thor_thunder': {
      // Mjolnir hammer-prow armored chariot with billowing animated crimson cape
      const wave = Math.sin(timeSec * 9) * 2;
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.moveTo(-11, -8.5);
      ctx.quadraticCurveTo(-18, -6 + wave, -20, 0);
      ctx.quadraticCurveTo(-18, 6 - wave, -11, 8.5);
      ctx.closePath();
      ctx.fill();
      drawFourWheels(ctx, 4, -12, 8, 3.2, 10.2);
      // Wide flat silver Mjolnir hammer head front
      ctx.fillStyle = '#94A3B8';
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-12, -10, 21, 20, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(7, -12.5, 9, 25);
      ctx.strokeRect(7, -12.5, 9, 25);
      // Glowing blue Asgardian rune core
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(11.5, 0, 3.4, 0, Math.PI * 2);
      ctx.fill();
      gun(false);
      return;
    }

    case 'ranger_zord': {
      // Horned Dino Megazord battle cruiser with white diamond chest plate
      drawFourWheels(ctx, 5, -12, 8, 3.3, 10.2, '#FACC15');
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-15, -10);
      ctx.lineTo(10, -10.5);
      ctx.lineTo(17, -6);
      ctx.lineTo(13, 0);
      ctx.lineTo(17, 6);
      ctx.lineTo(10, 10.5);
      ctx.lineTo(-15, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Iconic Mighty Morphin white diamonds
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(0, -6);
      ctx.lineTo(-6, 0);
      ctx.lineTo(0, 6);
      ctx.closePath();
      ctx.fill();
      // Gold shoulder cannon pods
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-13, -12, 6, 4);
      ctx.fillRect(-13, 8, 6, 4);
      gun();
      return;
    }

    case 'superman_jet': {
      // Kryptonian delta jet with animated crimson cape tail & S-diamond
      const flap = Math.sin(timeSec * 10) * 1.6;
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.moveTo(-11, -6);
      ctx.lineTo(-20, -9 + flap);
      ctx.lineTo(-18, 0);
      ctx.lineTo(-20, 9 - flap);
      ctx.lineTo(-11, 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2563EB';
      ctx.strokeStyle = '#1E3A8A';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-13, -14.5);
      ctx.lineTo(5, -7);
      ctx.lineTo(18, 0);
      ctx.lineTo(5, 7);
      ctx.lineTo(-13, 14.5);
      ctx.lineTo(-9, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(3, -4);
      ctx.lineTo(-2, 0);
      ctx.lineTo(3, 4);
      ctx.closePath();
      ctx.fill();
      gun(false);
      return;
    }

    case 'wonder_chariot': {
      // Golden eagle-winged battle chariot with star-spangled royal blue rear
      drawFourWheels(ctx, 4, -12, 7.8, 3, 10.2, '#FACC15');
      // Curved golden eagle wing shields
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 1.3;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(10, s * 8);
        ctx.quadraticCurveTo(0, s * 15, -13, s * 13);
        ctx.lineTo(-10, s * 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.roundRect(-13, -9.5, 27, 19, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1D4ED8';
      ctx.fillRect(-12, -8.5, 10, 17);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-8, -5, 2.2, 2.2);
      ctx.fillRect(-8, 3, 2.2, 2.2);
      gun();
      return;
    }

    case 'panther_claws': {
      // Low-slung vibranium stealth jaguar coupe with glowing purple energy veins
      drawFourWheels(ctx, 5, -12.5, 7.6, 3.1, 10.2, '#A855F7');
      ctx.fillStyle = '#09090B';
      ctx.strokeStyle = '#A855F7';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-14, -12);
      ctx.lineTo(-6, -9.5);
      ctx.lineTo(13, -8.5);
      ctx.lineTo(17, 0);
      ctx.lineTo(13, 8.5);
      ctx.lineTo(-6, 9.5);
      ctx.lineTo(-14, 12);
      ctx.lineTo(-11, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glowing vibranium kinetic veins
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-7, -5.5);
      ctx.lineTo(10, -3.5);
      ctx.moveTo(-7, 5.5);
      ctx.lineTo(10, 3.5);
      ctx.stroke();
      gun();
      return;
    }

    case 'deadpool_taco': {
      // Anti-hero mask buggy with crossed back katanas & squinted white eye patches
      drawFourWheels(ctx, 5, -12, 8, 3.2, 10.2);
      // Crossed katanas strapped behind
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-16, -12);
      ctx.lineTo(-6, 12);
      ctx.moveTo(-16, 12);
      ctx.lineTo(-6, -12);
      ctx.stroke();
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#18181B';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-13, -10.2, 27, 20.4, 7);
      ctx.fill();
      ctx.stroke();
      // Iconic black mask eye patches + white expressive eyes
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.ellipse(5, -5.2, 6, 3.2, 0.25, 0, Math.PI * 2);
      ctx.ellipse(5, 5.2, 6, 3.2, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(6.5, -5, 2.6, 1.3, 0.25, 0, Math.PI * 2);
      ctx.ellipse(6.5, 5, 2.6, 1.3, -0.25, 0, Math.PI * 2);
      ctx.fill();
      gun();
      return;
    }

    case 'venom_jeep': {
      // Monstrous 6x6 symbiote crawler with jagged white teeth & curling tendrils
      ctx.fillStyle = '#18181B';
      for (const wx of [-12, -2, 8]) {
        ctx.fillRect(wx - 3, -13.5, 6.2, 3.8);
        ctx.fillRect(wx - 3, 9.7, 6.2, 3.8);
      }
      ctx.fillStyle = '#09090B';
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(-14, -10.2, 29, 20.4, 5);
      ctx.fill();
      ctx.stroke();
      // Jagged white menacing Venom eyes
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(4, -8);
      ctx.lineTo(13, -3);
      ctx.lineTo(8, -2);
      ctx.closePath();
      ctx.moveTo(4, 8);
      ctx.lineTo(13, 3);
      ctx.lineTo(8, 2);
      ctx.closePath();
      ctx.fill();
      // Toothed front jaw bumper
      ctx.fillRect(14, -6, 2.2, 2);
      ctx.fillRect(14, -1, 2.2, 2);
      ctx.fillRect(14, 4, 2.2, 2);
      gun(false);
      return;
    }

    case 'optimus_rig': {
      // Bold semi-truck cab with dual rear axles, chrome radiator & sleeper cabin
      ctx.fillStyle = '#18181B';
      for (const wx of [-14, -6, 7]) {
        ctx.fillRect(wx - 3, -13.5, 6.2, 3.5);
        ctx.fillRect(wx - 3, 10, 6.2, 3.5);
      }
      ctx.fillStyle = '#2563EB';
      ctx.strokeStyle = '#1E3A8A';
      ctx.lineWidth = 1.5;
      ctx.fillRect(-16, -9.8, 15, 19.6);
      ctx.strokeRect(-16, -9.8, 15, 19.6);
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.roundRect(-2, -10.5, 17, 21, 2);
      ctx.fill();
      ctx.stroke();
      // Chrome vertical grill bumper + glowing blue visor windshield
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(13.5, -9, 3, 18);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(5, -7, 4.5, 14);
      gun();
      return;
    }

    case 'gundam_rx': {
      // Iconic RX-78 mecha hover cruiser with unmistakable golden V-fin crest
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(-16, -8, 6, 16);
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#1E3A8A';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-12, -11, 26, 22, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1D4ED8';
      ctx.fillRect(-8, -9, 10, 18);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-11, -5, 13, 10);
      // Iconic golden V-fin antenna projecting across shoulders
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(1, -13);
      ctx.moveTo(8, 0);
      ctx.lineTo(1, 13);
      ctx.stroke();
      // Glowing green camera visor
      ctx.fillStyle = '#4ADE80';
      ctx.fillRect(10.5, -4, 3, 8);
      gun(false);
      return;
    }

    case 'santa': {
      // Ornamented Christmas sleigh with curled brass runners & glowing gift sacks
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-15, -12.5);
      ctx.lineTo(12, -12.5);
      ctx.quadraticCurveTo(18, -12.5, 16.5, -8.5);
      ctx.moveTo(-15, 12.5);
      ctx.lineTo(12, 12.5);
      ctx.quadraticCurveTo(18, 12.5, 16.5, 8.5);
      ctx.stroke();
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#991B1B';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-13.5, -10.2, 26, 20.4, 5);
      ctx.fill();
      ctx.stroke();
      // Fluffy white fur trim
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-13.5, -10.2, 4, 20.4);
      ctx.fillRect(8.5, -9.5, 3.5, 19);
      // Wrapped holiday gift boxes
      ctx.fillStyle = '#059669';
      ctx.fillRect(-9.5, -7.8, 5.5, 5.5);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(-9.5, 2.3, 5.5, 5.5);
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(-7.4, -7.8, 1.3, 5.5);
      ctx.fillRect(-7.4, 2.3, 1.3, 5.5);
      gun();
      return;
    }

    case 'ufo': {
      // Classic rotating neon saucer with glass dome highlight
      ctx.fillStyle = 'rgba(56, 189, 248, 0.2)';
      ctx.beginPath();
      ctx.arc(0, 0, 16.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2 + timeSec * 1.8;
        ctx.fillStyle = i % 2 === 0 ? '#38BDF8' : '#34D399';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 10.6, Math.sin(a) * 10.6, 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#BAE6FD';
      ctx.beginPath();
      ctx.arc(0, 0, 6.4, 0, Math.PI * 2);
      ctx.fill();
      gun(false);
      return;
    }

    case 'dora_time': {
      // Floating Time Machine platform with glowing temporal coils & bell console
      const bob = Math.sin(timeSec * 5) * 1;
      ctx.fillStyle = '#0284C7';
      ctx.strokeStyle = '#075985';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-14.5, -11.5 + bob * 0.3, 29, 23, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(-10.5, -8.5 + bob * 0.3, 21, 17, 3);
      ctx.fill();
      // Corner temporal vortex bulbs
      ctx.fillStyle = '#38BDF8';
      for (const [cx, cy] of [[-12, -9], [-12, 9], [12, -9], [12, 9]]) {
        ctx.beginPath();
        ctx.arc(cx, cy + bob * 0.3, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(10, bob * 0.3, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(-14, -5 + bob * 0.3, 3, 10);
      gun();
      return;
    }

    case 'pika_kart': {
      // Cute yellow lightning go-kart with long black-tipped ears & wagging bolt tail
      const wag = Math.sin(timeSec * 12) * 2.5;
      drawFourWheels(ctx, 5, -12, 7.2, 3, 10);
      ctx.fillStyle = '#EAB308';
      ctx.strokeStyle = '#713F12';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(-17, -4 + wag * 0.5);
      ctx.lineTo(-15, -6.5 + wag * 0.6);
      ctx.lineTo(-20, -10 + wag);
      ctx.lineTo(-11, -3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Long angled-back rabbit ears
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.ellipse(-5, -12, 6, 2.4, -0.35, 0, Math.PI * 2);
      ctx.ellipse(-5, 12, 6, 2.4, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.arc(-9.5, -13.6, 2.2, 0, Math.PI * 2);
      ctx.arc(-9.5, 13.6, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#A16207';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-13, -9.8, 27, 19.6, 7);
      ctx.fill();
      ctx.stroke();
      // Rosy red electric cheeks
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(8.5, -6.6, 2.7, 0, Math.PI * 2);
      ctx.arc(8.5, 6.6, 2.7, 0, Math.PI * 2);
      ctx.fill();
      gun();
      return;
    }

    case 'minion_car': {
      // Pill-shaped capsule cart with iconic metallic silver dual goggle eyes
      drawFourWheels(ctx, 5, -11.5, 7, 2.8, 10);
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#A16207';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-13.5, -9.8, 28, 19.6, 9.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2563EB';
      ctx.beginPath();
      ctx.roundRect(-13.5, -9.8, 12, 19.6, [9.5, 0, 0, 9.5]);
      ctx.fill();
      // Black goggle strap + raised silver binocular rims
      ctx.fillStyle = '#18181B';
      ctx.fillRect(5, -9.6, 3.2, 19.2);
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.arc(8.5, -4, 3.8, 0, Math.PI * 2);
      ctx.arc(8.5, 4, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(8.5, -4, 2.5, 0, Math.PI * 2);
      ctx.arc(8.5, 4, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#451A03';
      ctx.beginPath();
      ctx.arc(9.4, -4, 1.2, 0, Math.PI * 2);
      ctx.arc(9.4, 4, 1.2, 0, Math.PI * 2);
      ctx.fill();
      gun();
      return;
    }

    case 'mcqueen': {
      // Curved stock racer #95 with lightning bolt flanks & windshield eyes
      drawFourWheels(ctx, 5, -12, 8, 3.2, 10);
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-14.5, -10, 30, 20, [5, 9, 9, 5]);
      ctx.fill();
      ctx.stroke();
      // Iconic side lightning streaks
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-11, -8.2);
      ctx.lineTo(-2, -6.8);
      ctx.lineTo(-4, -9);
      ctx.lineTo(5, -7.8);
      ctx.moveTo(-11, 8.2);
      ctx.lineTo(-2, 6.8);
      ctx.lineTo(-4, 9);
      ctx.lineTo(5, 7.8);
      ctx.stroke();
      // Expressive front windshield eyes
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(4, -6.5, 6.5, 13, 2);
      ctx.fill();
      ctx.fillStyle = '#2563EB';
      ctx.beginPath();
      ctx.arc(7.5, -3, 1.6, 0, Math.PI * 2);
      ctx.arc(7.5, 3, 1.6, 0, Math.PI * 2);
      ctx.fill();
      gun();
      return;
    }

    case 'mario_kart': {
      // Open-frame pipe kart with twin brass rear exhausts & red cap dome
      drawFourWheels(ctx, 4.5, -12.5, 8.5, 3.8, 10.6);
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(-16.5, -6, 4, 3);
      ctx.fillRect(-16.5, 3, 4, 3);
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-13, -9.2, 27, 18.4, [4, 7, 7, 4]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2563EB';
      ctx.fillRect(-10, -7, 12, 14);
      // Iconic white M badge emblem
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(8.2, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#DC2626';
      ctx.font = 'bold 6px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('M', 8.2, 0.3);
      gun();
      return;
    }

    case 'ghost_bus': {
      // Floating scalloped-hem spectral ghost cruiser
      const wave = Math.sin(timeSec * 8) * 1.5;
      ctx.fillStyle = 'rgba(168, 85, 247, 0.25)';
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F3E8FF';
      ctx.strokeStyle = '#7E22CE';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.quadraticCurveTo(14, -10.5, 0, -10.5);
      ctx.lineTo(-14, -9.5);
      ctx.lineTo(-11 + wave, -5);
      ctx.lineTo(-16 - wave, 0);
      ctx.lineTo(-11 + wave, 5);
      ctx.lineTo(-14, 9.5);
      ctx.lineTo(0, 10.5);
      ctx.quadraticCurveTo(14, 10.5, 14, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.ellipse(6.5, -4, 2.2, 3, 0, 0, Math.PI * 2);
      ctx.ellipse(6.5, 4, 2.2, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      gun(false);
      return;
    }

    case 'sonic_car': {
      // Sweeping spiked cobalt-blue speedster with golden ring wing
      drawFourWheels(ctx, 5, -12, 7.6, 3.2, 10.2, '#FACC15');
      // 3 jagged rear Sonic quills
      ctx.fillStyle = '#1D4ED8';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-4, -9);
      ctx.lineTo(-17, -13);
      ctx.lineTo(-11, -4);
      ctx.lineTo(-19, 0);
      ctx.lineTo(-11, 4);
      ctx.lineTo(-17, 13);
      ctx.lineTo(-4, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2563EB';
      ctx.beginPath();
      ctx.roundRect(-10, -9, 25, 18, [4, 9, 9, 4]);
      ctx.fill();
      ctx.stroke();
      // Cream muzzle nose + gold ring spoiler emblem
      ctx.fillStyle = '#FDE68A';
      ctx.beginPath();
      ctx.ellipse(10, 0, 4.5, 6.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-6, 0, 4.2, 0, Math.PI * 2);
      ctx.stroke();
      gun();
      return;
    }

    case 'spongebob': {
      // Wavy square sponge cruiser with porous dimples, white shirt & red tie
      drawFourWheels(ctx, 5, -12, 7.4, 3, 10.2);
      ctx.fillStyle = '#FDE047';
      ctx.strokeStyle = '#A16207';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-13.5, -10.5, 27, 21, 3.5);
      ctx.fill();
      ctx.stroke();
      // Shirt + brown trousers + red tie
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-7, -10, 5, 20);
      ctx.fillStyle = '#92400E';
      ctx.fillRect(-13.2, -10, 6.5, 20);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-6, -2, 5.2, 4);
      // Sponge pores
      ctx.fillStyle = '#CA8A04';
      ctx.beginPath();
      ctx.arc(8, -6.5, 1.8, 0, Math.PI * 2);
      ctx.arc(9, 6.2, 2, 0, Math.PI * 2);
      ctx.arc(2, -7.2, 1.5, 0, Math.PI * 2);
      ctx.fill();
      // Cute buck-tooth front bumper
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(13.2, -3.5, 2.2, 2.8);
      ctx.fillRect(13.2, 0.7, 2.2, 2.8);
      gun();
      return;
    }

    case 'totoro_bus': {
      // Adorable animated 12-legged Catbus!
      const stride = Math.sin(timeSec * 15) * 2;
      ctx.fillStyle = '#92400E';
      for (const lx of [-10, -3, 4, 10]) {
        const wob = lx % 2 === 0 ? stride : -stride;
        ctx.fillRect(lx - 1.6 + wob * 0.5, -14.2, 3.2, 4.4);
        ctx.fillRect(lx - 1.6 - wob * 0.5, 9.8, 3.2, 4.4);
      }
      // Fluffy wagging tail
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-13, 0);
      ctx.quadraticCurveTo(-18, Math.sin(timeSec * 7) * 5, -20, Math.sin(timeSec * 7) * 6);
      ctx.stroke();
      ctx.fillStyle = '#B45309';
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-14, -10.5, 28, 21, 8);
      ctx.fill();
      ctx.stroke();
      // Cream stripe belly + glowing grinning eyes
      ctx.fillStyle = '#FEF3C7';
      ctx.fillRect(-8, -7.8, 16, 15.6);
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(10.5, -5.2, 2.6, 0, Math.PI * 2);
      ctx.arc(10.5, 5.2, 2.6, 0, Math.PI * 2);
      ctx.fill();
      gun();
      return;
    }

    case 'scooby_van': {
      // Retro 1960s Mystery Machine camper with spare wheel & daisy flowers
      drawFourWheels(ctx, 5, -12, 7.6, 3, 10.2);
      ctx.fillStyle = '#2DD4BF';
      ctx.strokeStyle = '#0F766E';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-14.5, -10.2, 29, 20.4, 4.5);
      ctx.fill();
      ctx.stroke();
      // Wavy psychedelic lime stripe
      ctx.fillStyle = '#84CC16';
      ctx.fillRect(-13.5, -3.4, 27, 6.8);
      // Orange daisy flower emblem on roof
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.arc(-6, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(-6, 0, 1.8, 0, Math.PI * 2);
      ctx.fill();
      // Spare tire strapped on rear
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#0F766E';
      ctx.lineWidth = 1.2;
      ctx.fillRect(-16.5, -4, 2.8, 8);
      ctx.strokeRect(-16.5, -4, 2.8, 8);
      gun();
      return;
    }

    case 'tmnt_van': {
      // Armored Party Wagon with ribbed turtle-shell roof & fluttering red bandana tails
      const flutter = Math.sin(timeSec * 12) * 2.2;
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-13, -4);
      ctx.quadraticCurveTo(-18, -7 + flutter, -21, -4 + flutter);
      ctx.moveTo(-13, 4);
      ctx.quadraticCurveTo(-18, 7 - flutter, -21, 4 - flutter);
      ctx.stroke();
      drawFourWheels(ctx, 5, -12, 8.2, 3.3, 10.3);
      ctx.fillStyle = '#16A34A';
      ctx.strokeStyle = '#14532D';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-14.5, -10.2, 29, 20.4, 5);
      ctx.fill();
      ctx.stroke();
      // Turtle shell hexagonal plate pattern
      ctx.strokeStyle = '#14532D';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-10, -6.5, 13, 13);
      ctx.beginPath();
      ctx.moveTo(-3.5, -6.5);
      ctx.lineTo(-3.5, 6.5);
      ctx.stroke();
      // Bright yellow bumper stripe + red mask
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(11.5, -10, 3, 20);
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(5.5, -9.8, 4.5, 19.6);
      gun();
      return;
    }

    case 'thomas_train': {
      // Classic chugging steam locomotive with cowcatcher plow & pumping side rods
      const rod = Math.sin(timeSec * 16) * 2.4;
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(-10 + rod, -13.2, 16, 2.4);
      ctx.fillRect(-10 - rod, 10.8, 16, 2.4);
      // Striped front cowcatcher plow
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.moveTo(13, -9);
      ctx.lineTo(18.5, -5);
      ctx.lineTo(18.5, 5);
      ctx.lineTo(13, 9);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2563EB';
      ctx.strokeStyle = '#1E3A8A';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-15, -10, 29, 20, 3);
      ctx.fill();
      ctx.stroke();
      // Rear cab red stripe + brass boiler band
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-15, -10, 6, 20);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(2, -10, 2, 20);
      // Smiling round gray smokebox face
      ctx.fillStyle = '#CBD5E1';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(10.5, 0, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      gun();
      return;
    }

    case 'kitty_car': {
      // Cute rounded pastel coupe with sculpted white cat ears & giant pink bow
      drawFourWheels(ctx, 4.5, -11.5, 7, 2.8, 10, '#F472B6');
      ctx.fillStyle = '#FFF1F2';
      ctx.strokeStyle = '#BE185D';
      ctx.lineWidth = 1.5;
      // Pointed white cat ears
      ctx.beginPath();
      ctx.moveTo(2, -9.5);
      ctx.lineTo(-2, -15);
      ctx.lineTo(-7, -9.5);
      ctx.moveTo(2, 9.5);
      ctx.lineTo(-2, 15);
      ctx.lineTo(-7, 9.5);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(-13.5, -10, 28, 20, 8.5);
      ctx.fill();
      ctx.stroke();
      // Giant iconic red-pink bow on ear corner
      ctx.fillStyle = '#EC4899';
      ctx.beginPath();
      ctx.ellipse(-6, -6.5, 3.6, 2.8, 0.3, 0, Math.PI * 2);
      ctx.ellipse(-1, -8, 3.6, 2.8, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.arc(-3.5, -7.2, 1.8, 0, Math.PI * 2);
      ctx.fill();
      // Cute whiskers + yellow oval nose
      ctx.strokeStyle = '#1C2026';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(10, -5);
      ctx.lineTo(15, -7);
      ctx.moveTo(10, 5);
      ctx.lineTo(15, 7);
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.ellipse(11, 0, 1.6, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      gun();
      return;
    }

    case 'nyan_car': {
      // Classic flying Pop-Tart cat with wagging tail & sprinkled pink frosting
      const tail = Math.sin(timeSec * 14) * 3;
      // Rainbow streak behind biscuit
      const stripes = ['#EF4444', '#FACC15', '#22C55E', '#38BDF8', '#A855F7'];
      stripes.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(-19, -7.5 + i * 3, 6, 3.1);
      });
      ctx.fillStyle = '#FDE68A';
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-13.5, -10.5, 27, 21, 4.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F472B6';
      ctx.beginPath();
      ctx.roundRect(-10.5, -7.5, 21, 15, 3);
      ctx.fill();
      // Sprinkles
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(-7, -4.5, 3, 2);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(0, 3, 3, 2);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-4, 2, 2.5, 2);
      // Cute tail wagging
      ctx.strokeStyle = '#9CA3AF';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-13, 0);
      ctx.quadraticCurveTo(-17, tail, -19, tail * 1.1);
      ctx.stroke();
      gun();
      return;
    }

    case 'classic':
    default: {
      // Upgraded iconic Mr Thank battle tank with sloped glacis, skirts & riveted turret
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.roundRect(-14.5, -13.8, 29, 5.2, 1.6);
      ctx.roundRect(-14.5, 8.6, 29, 5.2, 1.6);
      ctx.fill();
      // Subtle tread links
      ctx.fillStyle = '#475569';
      for (const tx of [-11, -5, 1, 7]) {
        ctx.fillRect(tx, -13.4, 2.5, 4.4);
        ctx.fillRect(tx, 9, 2.5, 4.4);
      }

      // Faceted armored hull with sloped front glacis
      ctx.fillStyle = pal.body;
      ctx.strokeStyle = pal.dark;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-13, -9.8);
      ctx.lineTo(9, -9.8);
      ctx.lineTo(14.5, -6.5);
      ctx.lineTo(14.5, 6.5);
      ctx.lineTo(9, 9.8);
      ctx.lineTo(-13, 9.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Rear engine deck vents
      ctx.fillStyle = pal.dark;
      ctx.fillRect(-10.5, -6.5, 3, 13);

      // Theme-upgraded heavy steel cannon barrel
      drawThemedSkinBarrel(ctx, 'classic', pal, recoil, activePowerUp, timeSec, false);

      // Bolted commander turret cupola
      ctx.fillStyle = pal.dark;
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(-1, 0, 7.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = pal.light;
      ctx.beginPath();
      ctx.arc(-1, 0, 2.8, 0, Math.PI * 2);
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
