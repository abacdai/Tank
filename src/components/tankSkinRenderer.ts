import type { BulletState, PowerUpType, TankPalette, TankSkinId } from '../shared/gameTypes.ts';

const BARREL_LEN = 23;

const WEAPON_TINT: Record<PowerUpType, string> = {
  LASER: '#D93829',
  TRIPLE: '#D97706',
  MISSILE: '#2563EB',
  GATLING: '#374151',
  SHIELD: '#059669',
};

export interface SkinTrailConfig {
  floorMark: 'none' | 'tank' | 'tire' | 'snow' | 'electric' | 'web' | 'rainbow';
  floorColor: string;
  emitWhileIdle: boolean;
  interval: number;
  particleShape: 'circle' | 'rect' | 'ring' | 'star' | 'snow' | 'bolt';
  colors: string[];
  size: number;
  life: number;
  speed: number;
}

export function getSkinTrailConfig(skinId: TankSkinId): SkinTrailConfig {
  switch (skinId) {
    case 'santa':
      return {
        floorMark: 'snow',
        floorColor: 'rgba(186, 230, 253, 0.42)',
        emitWhileIdle: true,
        interval: 0.08,
        particleShape: 'snow',
        colors: ['#FFFFFF', '#E0F2FE', '#BAE6FD'],
        size: 3.1,
        life: 0.72,
        speed: 18,
      };
    case 'f1':
      return {
        floorMark: 'tire',
        floorColor: 'rgba(24, 24, 27, 0.1)',
        emitWhileIdle: false,
        interval: 0.06,
        particleShape: 'circle',
        colors: ['#9CA3AF', '#D1D5DB'],
        size: 2.9,
        life: 0.34,
        speed: 22,
      };
    case 'lamborghini':
    case 'ferrari':
    case 'mcqueen':
      return {
        floorMark: 'tire',
        floorColor: 'rgba(24, 24, 27, 0.11)',
        emitWhileIdle: false,
        interval: 0.055,
        particleShape: 'circle',
        colors: ['#F59E0B', '#EF4444', '#FDE047'],
        size: 3,
        life: 0.24,
        speed: 44,
      };
    case 'bugatti':
      return {
        floorMark: 'tire',
        floorColor: 'rgba(30, 58, 138, 0.12)',
        emitWhileIdle: false,
        interval: 0.065,
        particleShape: 'circle',
        colors: ['#38BDF8', '#2563EB'],
        size: 2.8,
        life: 0.28,
        speed: 35,
      };
    case 'porsche':
      return {
        floorMark: 'tire',
        floorColor: 'rgba(24, 24, 27, 0.09)',
        emitWhileIdle: false,
        interval: 0.07,
        particleShape: 'circle',
        colors: ['#F8FAFC', '#CBD5E1'],
        size: 3.2,
        life: 0.36,
        speed: 18,
      };
    case 'cybertruck':
      return {
        floorMark: 'electric',
        floorColor: 'rgba(20, 184, 166, 0.22)',
        emitWhileIdle: false,
        interval: 0.07,
        particleShape: 'bolt',
        colors: ['#2DD4BF', '#38BDF8'],
        size: 3.4,
        life: 0.28,
        speed: 24,
      };
    case 'police_gt':
      return {
        floorMark: 'tire',
        floorColor: 'rgba(24, 24, 27, 0.11)',
        emitWhileIdle: true,
        interval: 0.11,
        particleShape: 'circle',
        colors: ['#EF4444', '#3B82F6'],
        size: 3.1,
        life: 0.26,
        speed: 18,
      };
    case 'drift_jdm':
      return {
        floorMark: 'tire',
        floorColor: 'rgba(147, 51, 234, 0.15)',
        emitWhileIdle: false,
        interval: 0.055,
        particleShape: 'circle',
        colors: ['#D946EF', '#A855F7', '#F472B6'],
        size: 3.3,
        life: 0.38,
        speed: 20,
      };
    case 'batmobile':
      return {
        floorMark: 'tire',
        floorColor: 'rgba(15, 23, 42, 0.16)',
        emitWhileIdle: false,
        interval: 0.055,
        particleShape: 'circle',
        colors: ['#6366F1', '#38BDF8', '#A855F7'],
        size: 3.2,
        life: 0.25,
        speed: 48,
      };
    case 'iron_car':
      return {
        floorMark: 'none',
        floorColor: '',
        emitWhileIdle: true,
        interval: 0.18,
        particleShape: 'ring',
        colors: ['#38BDF8', '#FBBF24'],
        size: 13,
        life: 0.34,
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
      return {
        floorMark: 'tire',
        floorColor: 'rgba(28, 32, 38, 0.1)',
        emitWhileIdle: false,
        interval: 0.08,
        particleShape: 'star',
        colors: ['#EF4444', '#FFFFFF', '#3B82F6'],
        size: 3.4,
        life: 0.38,
        speed: 20,
      };
    case 'flash_bolt':
    case 'pika_kart':
      return {
        floorMark: 'electric',
        floorColor: 'rgba(245, 158, 11, 0.26)',
        emitWhileIdle: false,
        interval: 0.06,
        particleShape: 'bolt',
        colors: ['#FACC15', '#F59E0B', '#FEF08A'],
        size: 3.6,
        life: 0.28,
        speed: 26,
      };
    case 'thor_thunder':
      return {
        floorMark: 'electric',
        floorColor: 'rgba(56, 189, 248, 0.26)',
        emitWhileIdle: false,
        interval: 0.065,
        particleShape: 'bolt',
        colors: ['#38BDF8', '#E0F2FE', '#60A5FA'],
        size: 3.7,
        life: 0.3,
        speed: 28,
      };
    case 'hulk_smash':
      return {
        floorMark: 'tank',
        floorColor: 'rgba(22, 101, 52, 0.18)',
        emitWhileIdle: false,
        interval: 0.08,
        particleShape: 'rect',
        colors: ['#22C55E', '#15803D', '#78716C'],
        size: 3.6,
        life: 0.38,
        speed: 32,
      };
    case 'ufo':
      return {
        floorMark: 'none',
        floorColor: '',
        emitWhileIdle: true,
        interval: 0.2,
        particleShape: 'ring',
        colors: ['#38BDF8', '#34D399'],
        size: 15,
        life: 0.38,
        speed: 0,
      };
    case 'dora_time':
      return {
        floorMark: 'none',
        floorColor: '',
        emitWhileIdle: true,
        interval: 0.18,
        particleShape: 'ring',
        colors: ['#38BDF8', '#FACC15'],
        size: 14,
        life: 0.42,
        speed: 0,
      };
    case 'minion_car':
      return {
        floorMark: 'tire',
        floorColor: 'rgba(234, 179, 8, 0.18)',
        emitWhileIdle: false,
        interval: 0.085,
        particleShape: 'circle',
        colors: ['#FACC15', '#3B82F6', '#FEF08A'],
        size: 3.1,
        life: 0.42,
        speed: 18,
      };
    case 'mario_kart':
      return {
        floorMark: 'rainbow',
        floorColor: 'rgba(239, 68, 68, 0.22)',
        emitWhileIdle: false,
        interval: 0.07,
        particleShape: 'star',
        colors: ['#EF4444', '#FACC15', '#22C55E', '#3B82F6'],
        size: 3.4,
        life: 0.42,
        speed: 22,
      };
    case 'ghost_bus':
      return {
        floorMark: 'none',
        floorColor: '',
        emitWhileIdle: true,
        interval: 0.12,
        particleShape: 'circle',
        colors: ['#C084FC', '#E9D5FF', '#A855F7'],
        size: 3.4,
        life: 0.52,
        speed: 14,
      };
    case 'golden_tank':
      return {
        floorMark: 'tank',
        floorColor: 'rgba(180, 83, 9, 0.16)',
        emitWhileIdle: false,
        interval: 0.085,
        particleShape: 'star',
        colors: ['#FACC15', '#F59E0B', '#FEF08A'],
        size: 3.1,
        life: 0.36,
        speed: 18,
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

type GunStyle = 'heavy' | 'candy' | 'plasma' | 'gold' | 'chrome' | 'cartoon';

function drawMountedGun(
  ctx: CanvasRenderingContext2D,
  pal: TankPalette,
  recoilShift: number,
  activePowerUp: PowerUpType | null,
  style: GunStyle = 'heavy'
): void {
  const tipColor = activePowerUp ? WEAPON_TINT[activePowerUp] : pal.body;

  // Compact gun mount bracket with subtle player-color collar
  ctx.fillStyle = style === 'gold' ? '#92400E' : '#1E293B';
  ctx.beginPath();
  ctx.roundRect(-5.5, -5.5, 11, 11, 3);
  ctx.fill();

  ctx.strokeStyle = pal.body;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  if (style === 'candy') {
    // Bold candy-cane cannon for Santa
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
    // Chunky twin-rail sci-fi cannon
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

  // Heavy bold vehicle cannon (big & chunky on top of vehicle)
  ctx.fillStyle = style === 'gold' ? '#F59E0B' : style === 'chrome' ? '#475569' : '#1F2937';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(1 - recoilShift, -3.4, BARREL_LEN - 1, 6.8, 2);
  ctx.fill();
  ctx.stroke();

  // Reinforced muzzle brake
  ctx.fillStyle = style === 'gold' ? '#FDE047' : '#334155';
  ctx.beginPath();
  ctx.roundRect(BARREL_LEN - 5.5 - recoilShift, -4.2, 5.5, 8.4, 1.5);
  ctx.fill();

  // Color / powerup stripe near muzzle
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

export function drawTankVehicle(
  ctx: CanvasRenderingContext2D,
  skinId: TankSkinId,
  pal: TankPalette,
  recoil: number,
  activePowerUp: PowerUpType | null,
  timeSec = 0
): void {
  const recoilShift = recoil * 4;

  // Soft ground shadow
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

    case 'f1': {
      // Pure F1 formula racer + bold top gun
      drawFourWheels(ctx, 5, -13.5, 8.5, 4.4, 10);

      // Rear wing
      ctx.fillStyle = '#18181B';
      ctx.fillRect(-16, -12, 4, 24);
      ctx.fillStyle = pal.body;
      ctx.fillRect(-15.5, -11, 2.5, 22);

      // Front wing
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.moveTo(12, -11.5);
      ctx.lineTo(17.5, -9);
      ctx.lineTo(17.5, 9);
      ctx.lineTo(12, 11.5);
      ctx.closePath();
      ctx.fill();

      // Narrow aerodynamic F1 nose & sidepods
      ctx.fillStyle = pal.body;
      ctx.strokeStyle = pal.dark;
      ctx.lineWidth = 1.4;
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

      // Racing stripe & helmet cockpit
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-11, -1.3, 18, 2.6);
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.ellipse(-3, 0, 5.5, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();

      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'chrome');
      return;
    }

    case 'lamborghini': {
      drawFourWheels(ctx, 5, -12, 7.5, 3, 10.2);

      // Dual exhaust tips
      ctx.fillStyle = '#64748B';
      ctx.fillRect(-16, -6, 3, 2.5);
      ctx.fillRect(-16, 3.5, 3, 2.5);

      // Aggressive angular wedge body (Lambo yellow/gold or vivid orange-gold)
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

      // Tinted cabin + V12 rear vents
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.moveTo(-5, -6.5);
      ctx.lineTo(4, -5.5);
      ctx.lineTo(9, -3.5);
      ctx.lineTo(9, 3.5);
      ctx.lineTo(4, 5.5);
      ctx.lineTo(-5, 6.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#EF4444';
      ctx.fillRect(-14.2, -8, 1.8, 4.2);
      ctx.fillRect(-14.2, 3.8, 1.8, 4.2);

      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'heavy');
      return;
    }

    case 'ferrari': {
      drawFourWheels(ctx, 5, -12, 7.5, 3, 10);

      // Rosso Corsa Ferrari body
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-14, -10, 29, 20, [3, 7, 7, 3]);
      ctx.fill();
      ctx.stroke();

      // Side air intakes & windshield
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(-7, -9, 6, 2);
      ctx.fillRect(-7, 7, 6, 2);
      ctx.beginPath();
      ctx.roundRect(-4, -6.5, 13, 13, 3);
      ctx.fill();

      // Yellow shield badge on hood
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(10, -2, 3, 4);

      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'chrome');
      return;
    }

    case 'bugatti': {
      drawFourWheels(ctx, 5, -12, 7.5, 3, 10);

      // Two-tone Bugatti Chiron blue & carbon black
      ctx.fillStyle = '#2563EB';
      ctx.strokeStyle = '#1E3A8A';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-14, -10, 29, 20, [4, 8, 8, 4]);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect(-14, -10, 14, 20, [4, 0, 0, 4]);
      ctx.fill();

      // Signature C-line curve
      ctx.strokeStyle = '#93C5FD';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 8.2, Math.PI * 0.55, Math.PI * 1.45);
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect(-2, -6, 11, 12, 3);
      ctx.fill();

      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'chrome');
      return;
    }

    case 'porsche': {
      drawFourWheels(ctx, 5, -12, 7.5, 3, 10);

      // Classic white Porsche 911 with twin blue racing stripes
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-14, -10, 29, 20, [6, 9, 9, 6]);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#2563EB';
      ctx.fillRect(-13, -3.2, 27, 2);
      ctx.fillRect(-13, 1.2, 27, 2);

      // Round frog-eye headlights
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(12.5, -6.5, 2.2, 0, Math.PI * 2);
      ctx.arc(12.5, 6.5, 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.roundRect(-5, -6.2, 12, 12.4, 4);
      ctx.fill();

      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'heavy');
      return;
    }

    case 'cybertruck': {
      drawFourWheels(ctx, 5, -12, 8, 3.2, 10.5);

      // Sharp stainless steel polygon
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

      // Facet lines & LED light bar
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(-11, -7.5, 19, 15);
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(-11, -7.5, 8, 15);
      ctx.fillStyle = '#2DD4BF';
      ctx.fillRect(14.5, -8.5, 1.8, 17);

      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'plasma');
      return;
    }

    case 'police_gt': {
      drawFourWheels(ctx, 5, -12, 7.5, 3, 10);

      ctx.fillStyle = '#18181B';
      ctx.strokeStyle = '#09090B';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-14, -10, 29, 20, [3, 6, 6, 3]);
      ctx.fill();
      ctx.stroke();

      // White police doors/roof section
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-5, -10, 11, 20);

      // Flashing red/blue siren bar
      const flash = Math.floor(timeSec * 8) % 2 === 0;
      ctx.fillStyle = flash ? '#EF4444' : '#3B82F6';
      ctx.fillRect(-3.5, -8, 3, 7.5);
      ctx.fillStyle = flash ? '#3B82F6' : '#EF4444';
      ctx.fillRect(-3.5, 0.5, 3, 7.5);

      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'heavy');
      return;
    }

    case 'drift_jdm': {
      drawFourWheels(ctx, 5, -12, 7.5, 3, 10.2);

      // Big rear drift wing
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(-16, -12, 3.5, 24);

      ctx.fillStyle = '#7E22CE';
      ctx.strokeStyle = '#3B0764';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-14, -10, 29, 20, [3, 6, 6, 3]);
      ctx.fill();
      ctx.stroke();

      // Neon pink livery stripe
      ctx.fillStyle = '#EC4899';
      ctx.beginPath();
      ctx.moveTo(-12, -9);
      ctx.lineTo(13, -3);
      ctx.lineTo(13, 3);
      ctx.lineTo(-12, 9);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect(-4, -6, 12, 12, 2.5);
      ctx.fill();

      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'chrome');
      return;
    }

    case 'batmobile': {
      drawFourWheels(ctx, 5, -12, 8.5, 3.4, 10.4);

      // Rear bat-wings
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

      // Golden Bat emblem & cyan jet exhaust
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.ellipse(7, 0, 2.5, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(-13.5, -3.5, 2.5, 7);

      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'plasma');
      return;
    }

    case 'iron_car': {
      drawFourWheels(ctx, 5, -12, 7.5, 3, 10);

      // Hot-rod red & gold Stark armor car
      ctx.fillStyle = '#B91C1C';
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-14, -10, 29, 20, [4, 7, 7, 4]);
      ctx.fill();
      ctx.stroke();

      // Gold faceplate hood
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(4, -7);
      ctx.lineTo(14.5, -5);
      ctx.lineTo(14.5, 5);
      ctx.lineTo(4, 7);
      ctx.closePath();
      ctx.fill();

      // Glowing Arc Reactor on hood
      ctx.fillStyle = '#E0F2FE';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(8.5, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'plasma');
      return;
    }

    case 'spider_buggy': {
      drawFourWheels(ctx, 5, -12, 8, 3.4, 10.5);

      // Red & blue Spider buggy
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#1E3A8A';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-13, -10, 28, 20, 6);
      ctx.fill();
      ctx.stroke();

      // Blue side panels
      ctx.fillStyle = '#2563EB';
      ctx.fillRect(-12, -9.5, 10, 4);
      ctx.fillRect(-12, 5.5, 10, 4);

      // White web lines & Spider eyes on front
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-12, -8);
      ctx.lineTo(13, 8);
      ctx.moveTo(-12, 8);
      ctx.lineTo(13, -8);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(10.5, -4.5, 3, 1.8, 0.3, 0, Math.PI * 2);
      ctx.ellipse(10.5, 4.5, 3, 1.8, -0.3, 0, Math.PI * 2);
      ctx.fill();

      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'heavy');
      return;
    }

    case 'cap_shield': {
      drawFourWheels(ctx, 5, -12, 7.5, 3.2, 10.2);

      ctx.fillStyle = '#1D4ED8';
      ctx.strokeStyle = '#1E3A8A';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-14, -10, 29, 20, [4, 6, 6, 4]);
      ctx.fill();
      ctx.stroke();

      // Red/white stripes on hood
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(4, -7, 10, 14);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(4, -7, 10, 4);
      ctx.fillRect(4, 3, 10, 4);

      // Shield emblem
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(-5, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-5, 0, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1D4ED8';
      ctx.beginPath();
      ctx.arc(-5, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();

      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'heavy');
      return;
    }

    case 'flash_bolt': {
      drawFourWheels(ctx, 5, -12, 7.5, 3, 10);

      // Streamlined crimson Flash speedster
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

      // Golden lightning wings on sides
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(-8, -11.5);
      ctx.lineTo(-2, -13.5);
      ctx.lineTo(2, -9.5);
      ctx.moveTo(-8, 11.5);
      ctx.lineTo(-2, 13.5);
      ctx.lineTo(2, 9.5);
      ctx.fill();

      // White circle + bolt
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(6, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(4.5, -2.5, 3, 5);

      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'chrome');
      return;
    }

    case 'hulk_smash': {
      // Heavy monster truck wheels
      drawFourWheels(ctx, 4, -13, 9.5, 4.2, 10.5);

      ctx.fillStyle = '#16A34A';
      ctx.strokeStyle = '#14532D';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-13, -10.5, 27, 21, 4);
      ctx.fill();
      ctx.stroke();

      // Purple torn-shorts rear stripe
      ctx.fillStyle = '#7E22CE';
      ctx.fillRect(-13, -10, 7, 20);

      // Front ramming fist bumper
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(12, -8, 4, 16);

      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'heavy');
      return;
    }

    case 'thor_thunder': {
      drawFourWheels(ctx, 5, -12, 8, 3.2, 10.2);

      // Asgardian silver-steel chariot with red cape back
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-16, -9, 6, 18);

      ctx.fillStyle = '#CBD5E1';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-12, -10, 27, 20, 4);
      ctx.fill();
      ctx.stroke();

      // Blue lightning core
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(8, 0, 3.6, 0, Math.PI * 2);
      ctx.fill();

      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'plasma');
      return;
    }

    case 'ranger_zord': {
      drawFourWheels(ctx, 5, -12, 8, 3.2, 10.2);

      ctx.fillStyle = '#EF4444';
      ctx.strokeStyle = '#991B1B';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-14, -10, 29, 20, 3);
      ctx.fill();
      ctx.stroke();

      // White diamond chest band + black visor
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(8, 0);
      ctx.lineTo(0, 10);
      ctx.lineTo(-5, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0F172A';
      ctx.fillRect(9, -6.5, 4, 13);

      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'gold');
      return;
    }

    case 'santa': {
      // Pure Santa Sleigh with golden runners, gifts & candy-cane big gun (NO tank turret!)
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

      // Red sleigh body
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#991B1B';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-13, -10, 25, 20, 4);
      ctx.fill();
      ctx.stroke();

      // Snow-white fur trim & gift boxes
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
      // Glowing alien saucer + heavy plasma cannon on top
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

    case 'dora_time': {
      // Time machine sky-blue hover platform + golden bell & clock dial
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

      // Golden bell emblem at front
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(10, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Pocket red accent
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(-13.5, -5, 3, 10);

      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'plasma');
      return;
    }

    case 'pika_kart': {
      drawFourWheels(ctx, 5, -12, 7.5, 3, 10);

      // Lightning tail at rear
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(-13, 0);
      ctx.lineTo(-17, -4);
      ctx.lineTo(-15, -6);
      ctx.lineTo(-18, -9);
      ctx.lineTo(-11, -3);
      ctx.closePath();
      ctx.fill();

      // Bright yellow kart body
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#A16207';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-13, -10, 27, 20, 6);
      ctx.fill();
      ctx.stroke();

      // Black-tipped ears & red cheeks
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
    }

    case 'minion_car': {
      drawFourWheels(ctx, 5, -12, 7.5, 3, 10);

      // Yellow top + blue denim overalls back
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

      // Big silver goggle eyes on hood
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.arc(8.5, -4, 3.6, 0, Math.PI * 2);
      ctx.arc(8.5, 4, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(8.5, -4, 2.3, 0, Math.PI * 2);
      ctx.arc(8.5, 4, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.arc(9.2, -4, 1.1, 0, Math.PI * 2);
      ctx.arc(9.2, 4, 1.1, 0, Math.PI * 2);
      ctx.fill();

      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'heavy');
      return;
    }

    case 'mcqueen': {
      drawFourWheels(ctx, 5, -12, 8, 3.2, 10);

      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-14, -10, 29, 20, [4, 8, 8, 4]);
      ctx.fill();
      ctx.stroke();

      // Yellow lightning bolt decal along sides
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-10, -9, 14, 2.5);
      ctx.fillRect(-10, 6.5, 14, 2.5);

      // Expressive windshield eyes
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(3, -6.5, 7, 13, 2);
      ctx.fill();
      ctx.fillStyle = '#2563EB';
      ctx.beginPath();
      ctx.arc(6.5, -3, 1.6, 0, Math.PI * 2);
      ctx.arc(6.5, 3, 1.6, 0, Math.PI * 2);
      ctx.fill();

      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'heavy');
      return;
    }

    case 'mario_kart': {
      drawFourWheels(ctx, 5, -12, 8, 3.5, 10.5);

      // Red & blue plumber go-kart
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-13, -9.5, 27, 19, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#2563EB';
      ctx.fillRect(-8, -7, 11, 14);

      // White front emblem circle + yellow exhaust pipes
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(8, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(6.5, -2, 3, 4);

      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-15.5, -6, 3, 3);
      ctx.fillRect(-15.5, 3, 3, 3);

      drawMountedGun(ctx, pal, recoilShift, activePowerUp, 'heavy');
      return;
    }

    case 'ghost_bus': {
      // Hovering spooky purple/white phantom van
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

      // Cute spooky glowing eyes
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.arc(8, -4.5, 2.2, 0, Math.PI * 2);
      ctx.arc(8, 4.5, 2.2, 0, Math.PI * 2);
      ctx.fill();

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

  // Special power-up projectiles preserve instant readability, with light skin flair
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

  // Standard shot themed cleanly by vehicle skin (same visual size ~b.radius)
  const r = b.radius;
  switch (ownerSkin) {
    case 'santa': {
      // Quả cầu tuyết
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
    }

    case 'batmobile': {
      ctx.rotate(timeSec * 14);
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#6366F1';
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
    }

    case 'spider_buggy': {
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-3, -3);
      ctx.lineTo(3, 3);
      ctx.moveTo(3, -3);
      ctx.lineTo(-3, 3);
      ctx.stroke();
      break;
    }

    case 'cap_shield': {
      ctx.rotate(timeSec * 10);
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2563EB';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'flash_bolt':
    case 'thor_thunder':
    case 'pika_kart': {
      const boltColor = ownerSkin === 'thor_thunder' ? '#38BDF8' : '#FACC15';
      ctx.fillStyle = boltColor;
      ctx.strokeStyle = '#1C2026';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'iron_car':
    case 'ufo':
    case 'dora_time': {
      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'hulk_smash': {
      ctx.fillStyle = '#16A34A';
      ctx.strokeStyle = '#14532D';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'minion_car': {
      ctx.rotate(timeSec * 12);
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 1, r, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      break;
    }

    case 'mario_kart': {
      ctx.fillStyle = '#22C55E';
      ctx.strokeStyle = '#14532D';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(-1.5, -r + 0.5, 3, (r - 0.5) * 2);
      break;
    }

    case 'ghost_bus': {
      ctx.fillStyle = '#A855F7';
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F3E8FF';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'lamborghini':
    case 'ferrari':
    case 'mcqueen':
    case 'f1':
    case 'ranger_zord': {
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'cybertruck': {
      ctx.rotate(Math.atan2(b.vy, b.vx));
      ctx.fillStyle = '#2DD4BF';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1;
      ctx.fillRect(-r, -r * 0.75, r * 2, r * 1.5);
      ctx.strokeRect(-r, -r * 0.75, r * 2, r * 1.5);
      break;
    }

    case 'police_gt': {
      const alt = Math.floor(timeSec * 12) % 2 === 0;
      ctx.fillStyle = alt ? '#EF4444' : '#3B82F6';
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'drift_jdm': {
      ctx.fillStyle = '#D946EF';
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'golden_tank': {
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'bugatti':
    case 'porsche': {
      ctx.fillStyle = ownerSkin === 'bugatti' ? '#2563EB' : '#475569';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#E0F2FE';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'classic':
    default: {
      ctx.fillStyle = '#1C2026';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}
