import type { BulletState, PowerUpType, TankPalette, TankSkinId } from '../shared/gameTypes.ts';
import type { SkinKillConfig, SkinTrailConfig } from './tankSkinRenderer.ts';
import { drawThemedSkinBarrel } from './skinBarrelRenderer.ts';

export function getExtraSkinTrailConfig(skinId: TankSkinId): SkinTrailConfig | null {
  switch (skinId) {
    // Creature
    case 'trex_dino':
    case 'stag_beetle':
      return {
        floorMark: 'tank',
        floorColor: skinId === 'trex_dino' ? 'rgba(101, 163, 13, 0.2)' : 'rgba(120, 53, 15, 0.16)',
        emitWhileIdle: false,
        interval: 0.08,
        particleShape: 'rect',
        colors: skinId === 'trex_dino' ? ['#84CC16', '#A16207'] : ['#78350F', '#15803D'],
        size: 3.4,
        life: 0.36,
        speed: 22,
      };
    case 'fire_dragon':
    case 'phoenix_bird':
    case 'chili_pepper':
      return {
        floorMark: 'none',
        floorColor: '',
        emitWhileIdle: true,
        interval: 0.06,
        particleShape: 'circle',
        colors: ['#EF4444', '#F97316', '#FACC15'],
        size: 3.3,
        life: 0.32,
        speed: 38,
      };
    case 'great_shark':
    case 'jet_ski':
    case 'fire_truck':
      return {
        floorMark: 'snow',
        floorColor: 'rgba(14, 165, 233, 0.2)',
        emitWhileIdle: false,
        interval: 0.06,
        particleShape: 'circle',
        colors: ['#E0F2FE', '#38BDF8', '#FFFFFF'],
        size: 3.1,
        life: 0.38,
        speed: 26,
      };
    case 'king_scorpion':
    case 'pharaoh_chariot':
      return {
        floorMark: 'tire',
        floorColor: 'rgba(217, 119, 6, 0.18)',
        emitWhileIdle: false,
        interval: 0.075,
        particleShape: 'circle',
        colors: ['#FCD34D', '#D97706', '#FEF3C7'],
        size: 3.2,
        life: 0.35,
        speed: 24,
      };
    case 'cyber_spider':
    case 'death_orb':
      return {
        floorMark: 'electric',
        floorColor: skinId === 'cyber_spider' ? 'rgba(239, 68, 68, 0.22)' : 'rgba(34, 197, 94, 0.24)',
        emitWhileIdle: false,
        interval: 0.07,
        particleShape: 'bolt',
        colors: skinId === 'cyber_spider' ? ['#EF4444', '#38BDF8'] : ['#4ADE80', '#22C55E'],
        size: 3.2,
        life: 0.28,
        speed: 24,
      };
    case 'bumble_bee':
    case 'solar_sail':
    case 'golden_croissant':
      return {
        floorMark: 'none',
        floorColor: '',
        emitWhileIdle: true,
        interval: 0.08,
        particleShape: 'star',
        colors: ['#FACC15', '#FDE047', '#F59E0B'],
        size: 3.2,
        life: 0.38,
        speed: 18,
      };
    case 'kraken_octo':
    case 'black_hole':
    case 'witch_broom':
      return {
        floorMark: 'none',
        floorColor: '',
        emitWhileIdle: true,
        interval: 0.075,
        particleShape: skinId === 'black_hole' ? 'ring' : 'star',
        colors: skinId === 'witch_broom' ? ['#A855F7', '#4ADE80'] : ['#7C3AED', '#1E1B4B', '#38BDF8'],
        size: skinId === 'black_hole' ? 12 : 3.2,
        life: 0.38,
        speed: 18,
      };
    case 'tiger_mech':
    case 'apollo_rocket':
    case 'hot_balloon':
      return {
        floorMark: skinId === 'tiger_mech' ? 'tire' : 'none',
        floorColor: 'rgba(234, 88, 12, 0.16)',
        emitWhileIdle: skinId === 'hot_balloon',
        interval: 0.065,
        particleShape: 'circle',
        colors: ['#FB923C', '#FACC15', '#EF4444'],
        size: 3.4,
        life: 0.32,
        speed: 36,
      };

    // Space
    case 'mars_rover':
      return {
        floorMark: 'tire',
        floorColor: 'rgba(194, 65, 12, 0.2)',
        emitWhileIdle: false,
        interval: 0.08,
        particleShape: 'circle',
        colors: ['#EA580C', '#FDBA74'],
        size: 3,
        life: 0.35,
        speed: 18,
      };
    case 'star_cruiser':
    case 'plasma_mech':
    case 'hovercraft':
      return {
        floorMark: 'electric',
        floorColor: 'rgba(56, 189, 248, 0.2)',
        emitWhileIdle: true,
        interval: 0.07,
        particleShape: 'bolt',
        colors: ['#38BDF8', '#E0F2FE', '#0284C7'],
        size: 3.2,
        life: 0.3,
        speed: 28,
      };
    case 'saturn_probe':
    case 'lunar_lander':
    case 'anubis_jackal':
      return {
        floorMark: 'none',
        floorColor: '',
        emitWhileIdle: true,
        interval: 0.12,
        particleShape: 'ring',
        colors: ['#FACC15', '#E2E8F0'],
        size: 12,
        life: 0.34,
        speed: 0,
      };
    case 'comet_glider':
    case 'viking_drakkar':
    case 'ice_cream':
      return {
        floorMark: 'snow',
        floorColor: 'rgba(125, 211, 252, 0.35)',
        emitWhileIdle: true,
        interval: 0.075,
        particleShape: 'snow',
        colors: ['#BAE6FD', '#FFFFFF', '#F472B6'],
        size: 3.1,
        life: 0.45,
        speed: 22,
      };

    // Mythic
    case 'pirate_ship':
    case 'yellow_submarine':
    case 'jade_dragon_boat':
      return {
        floorMark: 'snow',
        floorColor: 'rgba(45, 212, 191, 0.22)',
        emitWhileIdle: false,
        interval: 0.075,
        particleShape: 'circle',
        colors: skinId === 'jade_dragon_boat' ? ['#34D399', '#FACC15'] : ['#E0F2FE', '#38BDF8'],
        size: 3,
        life: 0.36,
        speed: 20,
      };
    case 'magic_carpet':
    case 'sun_wukong':
      return {
        floorMark: 'none',
        floorColor: '',
        emitWhileIdle: true,
        interval: 0.08,
        particleShape: 'star',
        colors: skinId === 'sun_wukong' ? ['#FFFFFF', '#FACC15', '#FEF08A'] : ['#A855F7', '#FACC15', '#EC4899'],
        size: 3.4,
        life: 0.42,
        speed: 16,
      };
    case 'samurai_kabuto':
    case 'ninja_shuriken':
      return {
        floorMark: 'tire',
        floorColor: 'rgba(30, 41, 59, 0.14)',
        emitWhileIdle: false,
        interval: 0.075,
        particleShape: skinId === 'samurai_kabuto' ? 'star' : 'circle',
        colors: skinId === 'samurai_kabuto' ? ['#FDA4AF', '#FECDD3', '#EF4444'] : ['#94A3B8', '#1E293B'],
        size: 3.1,
        life: 0.42,
        speed: 20,
      };

    // Food
    case 'pizza_slice':
    case 'giant_burger':
    case 'ramen_bowl':
      return {
        floorMark: 'tire',
        floorColor: 'rgba(245, 158, 11, 0.18)',
        emitWhileIdle: false,
        interval: 0.085,
        particleShape: 'circle',
        colors: ['#FACC15', '#EF4444', '#FFFFFF'],
        size: 3,
        life: 0.36,
        speed: 18,
      };
    case 'boba_tea':
    case 'sushi_roll':
    case 'watermelon':
      return {
        floorMark: 'tire',
        floorColor: 'rgba(16, 185, 129, 0.14)',
        emitWhileIdle: false,
        interval: 0.085,
        particleShape: 'circle',
        colors:
          skinId === 'boba_tea'
            ? ['#1C2026', '#FDE68A']
            : skinId === 'watermelon'
              ? ['#EF4444', '#22C55E', '#1C2026']
              : ['#FFFFFF', '#FB923C', '#22C55E'],
        size: 3.1,
        life: 0.38,
        speed: 18,
      };
    case 'glazed_donut':
      return {
        floorMark: 'rainbow',
        floorColor: 'rgba(244, 114, 182, 0.2)',
        emitWhileIdle: false,
        interval: 0.075,
        particleShape: 'star',
        colors: ['#F472B6', '#FACC15', '#38BDF8', '#4ADE80'],
        size: 3.2,
        life: 0.4,
        speed: 18,
      };

    // Machine
    case 'bulldozer':
    case 'steam_roller':
    case 'excavator_crane':
      return {
        floorMark: 'tank',
        floorColor: 'rgba(55, 65, 81, 0.18)',
        emitWhileIdle: false,
        interval: 0.085,
        particleShape: 'rect',
        colors: ['#F59E0B', '#78716C', '#D6D3D1'],
        size: 3.3,
        life: 0.34,
        speed: 20,
      };
    case 'ambulance_van':
    case 'zeppelin_air':
      return {
        floorMark: skinId === 'zeppelin_air' ? 'none' : 'tire',
        floorColor: 'rgba(37, 99, 235, 0.14)',
        emitWhileIdle: true,
        interval: 0.1,
        particleShape: 'circle',
        colors: skinId === 'ambulance_van' ? ['#EF4444', '#3B82F6', '#FFFFFF'] : ['#CBD5E1', '#94A3B8'],
        size: 3,
        life: 0.34,
        speed: 20,
      };

    default:
      return null;
  }
}

export function getExtraSkinKillConfig(skinId: TankSkinId): SkinKillConfig | null {
  switch (skinId) {
    case 'trex_dino':
      return { colors: ['#84CC16', '#F59E0B', '#EF4444'], ringColor: '#65A30D', shape: 'rect', debrisColor: '#78350F', count: 16, speed: 155, label: 'ROAR!!' };
    case 'fire_dragon':
    case 'phoenix_bird':
      return { colors: ['#EF4444', '#F97316', '#FACC15'], ringColor: '#DC2626', shape: 'star', debrisColor: '#7C2D12', count: 18, speed: 165, label: skinId === 'fire_dragon' ? 'LONG VIÊM!' : 'PHƯỢNG HOÀNG!' };
    case 'great_shark':
    case 'jet_ski':
    case 'yellow_submarine':
      return { colors: ['#38BDF8', '#E0F2FE', '#0284C7'], ringColor: '#0EA5E9', shape: 'circle', debrisColor: '#1E3A8A', count: 16, speed: 150, label: skinId === 'great_shark' ? 'CHOMP!' : 'SÓNG THẦN!' };
    case 'king_scorpion':
    case 'pharaoh_chariot':
    case 'anubis_jackal':
      return { colors: ['#FACC15', '#D97706', '#A855F7'], ringColor: '#D97706', shape: 'star', debrisColor: '#92400E', count: 16, speed: 155, label: 'SA MẠC!' };
    case 'cyber_spider':
    case 'plasma_mech':
      return { colors: ['#EF4444', '#38BDF8', '#F8FAFC'], ringColor: '#38BDF8', shape: 'bolt', debrisColor: '#1E293B', count: 16, speed: 160, label: 'ZAP!!' };
    case 'bumble_bee':
    case 'golden_croissant':
      return { colors: ['#FACC15', '#FDE047', '#18181B'], ringColor: '#EAB308', shape: 'star', debrisColor: '#713F12', count: 16, speed: 145 };
    case 'kraken_octo':
    case 'black_hole':
    case 'witch_broom':
      return { colors: ['#7C3AED', '#A855F7', '#1E1B4B'], ringColor: '#9333EA', shape: 'circle', debrisColor: '#3B0764', count: 18, speed: 150, label: skinId === 'black_hole' ? 'HỐ ĐEN!' : undefined };
    case 'stag_beetle':
    case 'bulldozer':
    case 'steam_roller':
    case 'excavator_crane':
      return { colors: ['#F59E0B', '#78716C', '#22C55E'], ringColor: '#D97706', shape: 'rect', debrisColor: '#44403C', count: 16, speed: 145, label: 'SAN PHẲNG!' };
    case 'tiger_mech':
    case 'chili_pepper':
      return { colors: ['#F97316', '#EF4444', '#FACC15'], ringColor: '#EA580C', shape: 'bolt', debrisColor: '#1C2026', count: 16, speed: 160, label: skinId === 'chili_pepper' ? 'SIÊU CAY!' : 'GẦM!!' };
    case 'apollo_rocket':
    case 'star_cruiser':
    case 'mars_rover':
    case 'solar_sail':
    case 'zeppelin_air':
      return { colors: ['#38BDF8', '#F97316', '#FACC15'], ringColor: '#0EA5E9', shape: 'star', debrisColor: '#475569', count: 18, speed: 165, label: 'SIÊU TÂN TINH!' };
    case 'saturn_probe':
    case 'lunar_lander':
    case 'death_orb':
      return { colors: ['#4ADE80', '#FACC15', '#E2E8F0'], ringColor: '#22C55E', shape: 'ring', debrisColor: '#334155', count: 16, speed: 160 };
    case 'comet_glider':
    case 'viking_drakkar':
    case 'ice_cream':
      return { colors: ['#BAE6FD', '#FFFFFF', '#F472B6'], ringColor: '#38BDF8', shape: 'snow', debrisColor: '#0369A1', count: 18, speed: 145 };
    case 'pirate_ship':
    case 'jade_dragon_boat':
      return { colors: ['#FACC15', '#34D399', '#EF4444'], ringColor: '#F59E0B', shape: 'star', debrisColor: '#78350F', count: 16, speed: 155, label: 'KHO BÁU!' };
    case 'magic_carpet':
    case 'sun_wukong':
      return { colors: ['#FACC15', '#EC4899', '#A855F7'], ringColor: '#A855F7', shape: 'star', debrisColor: '#FDE047', count: 18, speed: 155, label: 'PHÉP THUẬT!' };
    case 'samurai_kabuto':
    case 'ninja_shuriken':
      return { colors: ['#FDA4AF', '#EF4444', '#1E293B'], ringColor: '#E11D48', shape: 'star', debrisColor: '#18181B', count: 18, speed: 165, label: 'TRẢM!' };
    case 'pizza_slice':
    case 'giant_burger':
    case 'boba_tea':
    case 'sushi_roll':
    case 'glazed_donut':
    case 'watermelon':
    case 'ramen_bowl':
      return { colors: ['#FACC15', '#F472B6', '#EF4444', '#4ADE80'], ringColor: '#F97316', shape: 'circle', debrisColor: '#92400E', count: 18, speed: 150, label: 'NGON TUYỆT!' };
    case 'fire_truck':
    case 'ambulance_van':
    case 'hovercraft':
    case 'hot_balloon':
      return { colors: ['#EF4444', '#3B82F6', '#FACC15'], ringColor: '#2563EB', shape: 'circle', debrisColor: '#E2E8F0', count: 16, speed: 155 };
    default:
      return null;
  }
}

export function drawExtraSkinVehicle(
  ctx: CanvasRenderingContext2D,
  skinId: TankSkinId,
  _palette: TankPalette,
  recoil: number,
  activePowerUp: PowerUpType | null,
  timeSec: number
): boolean {
  switch (skinId) {
    // ======================== CREATURE (10) ========================
    case 'trex_dino': {
      // Wiggling tail + green scaly dino body + jaw + cannon
      const sway = Math.sin(timeSec * 8) * 1.6;
      ctx.fillStyle = '#4D7C0F';
      ctx.strokeStyle = '#1C2026';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-6, -4);
      ctx.lineTo(-22, sway);
      ctx.lineTo(-6, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#65A30D';
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Dorsal spikes
      ctx.fillStyle = '#FACC15';
      for (const sx of [-8, -3, 2]) {
        ctx.fillRect(sx - 1.5, -2, 3, 4);
      }

      // Snout & teeth
      ctx.fillStyle = '#84CC16';
      ctx.beginPath();
      ctx.roundRect(7, -6.5, 9, 13, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(14, -4, 2, 2);
      ctx.fillRect(14, 2, 2, 2);

      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'fire_dragon': {
      const flap = Math.sin(timeSec * 10) * 2.5;
      ctx.fillStyle = '#991B1B';
      ctx.strokeStyle = '#1C2026';
      ctx.lineWidth = 1.3;
      // Spread bat-dragon wings
      ctx.beginPath();
      ctx.moveTo(2, -6);
      ctx.lineTo(-9, -18 + flap);
      ctx.lineTo(-14, -8 + flap * 0.5);
      ctx.lineTo(-6, -5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(2, 6);
      ctx.lineTo(-9, 18 - flap);
      ctx.lineTo(-14, 8 - flap * 0.5);
      ctx.lineTo(-6, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Scaled body + horns
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(4, -5);
      ctx.lineTo(-2, -10);
      ctx.lineTo(1, -4);
      ctx.moveTo(4, 5);
      ctx.lineTo(-2, 10);
      ctx.lineTo(1, 4);
      ctx.fill();

      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'great_shark': {
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.4;
      // Tail fin
      ctx.beginPath();
      ctx.moveTo(-11, 0);
      ctx.lineTo(-20, -8);
      ctx.lineTo(-16, 0);
      ctx.lineTo(-20, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Torpedo shark body
      ctx.fillStyle = '#64748B';
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.quadraticCurveTo(4, -10, -13, -4);
      ctx.lineTo(-13, 4);
      ctx.quadraticCurveTo(4, 10, 16, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Pectoral fins + dorsal ridge
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(3, -8);
      ctx.lineTo(-4, -15);
      ctx.lineTo(-5, -7);
      ctx.moveTo(3, 8);
      ctx.lineTo(-4, 15);
      ctx.lineTo(-5, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.roundRect(-5, -2.5, 9, 5, 2.5);
      ctx.fill();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'king_scorpion': {
      // Giant front pincers
      ctx.fillStyle = '#D97706';
      ctx.strokeStyle = '#1C2026';
      ctx.lineWidth = 1.4;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(5, s * 6);
        ctx.quadraticCurveTo(15, s * 14, 18, s * 7);
        ctx.lineTo(13, s * 8);
        ctx.quadraticCurveTo(11, s * 10, 7, s * 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // Segmented amber thorax
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.ellipse(-1, 0, 12, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Curving stinger tail
      ctx.fillStyle = '#7C3AED';
      ctx.beginPath();
      ctx.arc(-10, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'cyber_spider': {
      const legMove = Math.sin(timeSec * 14) * 1.8;
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i += 1) {
        const bx = -5 + i * 5;
        const wob = i % 2 === 0 ? legMove : -legMove;
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(bx, s * 5);
          ctx.lineTo(bx + wob, s * 13);
          ctx.lineTo(bx + 3 + wob, s * 16);
          ctx.stroke();
        }
      }
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(-4, 0, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(6, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(9, -3, 2, 2);
      ctx.fillRect(9, 1, 2, 2);
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'phoenix_bird': {
      const beat = Math.sin(timeSec * 11) * 2.4;
      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = '#7C2D12';
      ctx.lineWidth = 1.2;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(4, s * 4);
        ctx.quadraticCurveTo(-4, s * (18 + beat), -14, s * (13 + beat));
        ctx.lineTo(-8, s * 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.lineTo(-2, -6);
      ctx.lineTo(-16, 0);
      ctx.lineTo(-2, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(5, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'bumble_bee': {
      const flutter = Math.sin(timeSec * 28) * 2.5;
      // Translucent wings
      ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.1;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(-2, s * (10 + flutter * 0.4), 7, 4.5, s * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Yellow-black striped oval
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#18181B';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 9.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#18181B';
      ctx.fillRect(-7, -8, 3.5, 16);
      ctx.fillRect(0, -9, 3.5, 18);
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'kraken_octo': {
      ctx.fillStyle = '#6D28D9';
      ctx.strokeStyle = '#1E1B4B';
      ctx.lineWidth = 1.3;
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2 + Math.sin(timeSec * 5 + i) * 0.15;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6);
        ctx.quadraticCurveTo(
          Math.cos(a + 0.3) * 13,
          Math.sin(a + 0.3) * 13,
          Math.cos(a) * 17,
          Math.sin(a) * 17
        );
        ctx.lineWidth = 3.6;
        ctx.strokeStyle = '#7C3AED';
        ctx.stroke();
      }
      ctx.fillStyle = '#8B5CF6';
      ctx.strokeStyle = '#1E1B4B';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(5, -4, 3, 2.5);
      ctx.fillRect(5, 1.5, 3, 2.5);
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'stag_beetle': {
      // Forked mandibles in front
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.3;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(8, s * 4);
        ctx.quadraticCurveTo(17, s * 9, 20, s * 3);
        ctx.lineTo(15, s * 4);
        ctx.closePath();
        ctx.fill();
      }
      // Glossy iridescent emerald-brown carapace
      ctx.fillStyle = '#065F46';
      ctx.beginPath();
      ctx.ellipse(-2, 0, 13, 10.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#34D399';
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(8, 0);
      ctx.stroke();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'tiger_mech': {
      ctx.fillStyle = '#F97316';
      ctx.strokeStyle = '#1C2026';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-14, -10, 28, 20, 6);
      ctx.fill();
      ctx.stroke();
      // Tiger stripes
      ctx.fillStyle = '#18181B';
      ctx.fillRect(-9, -10, 3, 6);
      ctx.fillRect(-9, 4, 3, 6);
      ctx.fillRect(-1, -10, 3, 5);
      ctx.fillRect(-1, 5, 3, 5);
      // Pointed tiger ears
      ctx.fillStyle = '#FB923C';
      ctx.beginPath();
      ctx.arc(6, -9, 3.5, 0, Math.PI * 2);
      ctx.arc(6, 9, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    // ======================== SPACE (10) ========================
    case 'apollo_rocket': {
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#1C2026';
      ctx.lineWidth = 1.3;
      // Delta tail fins
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-7, s * 6);
        ctx.lineTo(-16, s * 13);
        ctx.lineTo(-15, s * 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // White fuselage + pointed nose
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(8, -7);
      ctx.lineTo(-14, -7);
      ctx.lineTo(-14, 7);
      ctx.lineTo(8, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-6, -7, 4, 14);
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(4, 0, 3.3, 0, Math.PI * 2);
      ctx.fill();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'mars_rover': {
      ctx.fillStyle = '#1F2937';
      for (const wx of [-10, 0, 10]) {
        ctx.fillRect(wx - 3, -13, 6, 3.5);
        ctx.fillRect(wx - 3, 9.5, 6, 3.5);
      }
      // Solar wing panels
      ctx.fillStyle = '#1D4ED8';
      ctx.strokeStyle = '#93C5FD';
      ctx.lineWidth = 1;
      ctx.fillRect(-9, -10, 18, 20);
      ctx.strokeRect(-9, -10, 18, 20);
      // Gold thermal chassis
      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = '#1C2026';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(-8, -6, 17, 12, 3);
      ctx.fill();
      ctx.stroke();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'star_cruiser': {
      ctx.fillStyle = '#E2E8F0';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(17, 0);
      ctx.lineTo(-12, -13);
      ctx.lineTo(-7, 0);
      ctx.lineTo(-12, 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0EA5E9';
      ctx.beginPath();
      ctx.ellipse(2, 0, 6, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'saturn_probe': {
      // Tilted planetary ring around golden core
      ctx.save();
      ctx.rotate(timeSec * 0.8);
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, 16, 7, 0.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = '#1C2026';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'black_hole': {
      ctx.save();
      ctx.rotate(timeSec * 4);
      ctx.strokeStyle = '#A855F7';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 1.4);
      ctx.stroke();
      ctx.strokeStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(0, 0, 10, Math.PI, Math.PI * 2.4);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#09090B';
      ctx.strokeStyle = '#7C3AED';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'lunar_lander': {
      // 4 gold struts + octagonal module
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 2;
      for (const sx of [-11, 11]) {
        for (const sy of [-11, 11]) {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(sx, sy);
          ctx.stroke();
        }
      }
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#1C2026';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-9, -9, 18, 18, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'comet_glider': {
      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = '#0369A1';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-4, -12);
      ctx.lineTo(-16, -5);
      ctx.lineTo(-12, 0);
      ctx.lineTo(-16, 5);
      ctx.lineTo(-4, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E0F2FE';
      ctx.beginPath();
      ctx.arc(4, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'death_orb': {
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Equatorial trench
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-13, 0);
      ctx.lineTo(13, 0);
      ctx.stroke();
      // Superlaser dish
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.arc(4, -5, 4, 0, Math.PI * 2);
      ctx.fill();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'plasma_mech': {
      const step = Math.sin(timeSec * 10) * 2;
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-6, -7);
      ctx.lineTo(-13 + step, -14);
      ctx.moveTo(6, -7);
      ctx.lineTo(13 - step, -14);
      ctx.moveTo(-6, 7);
      ctx.lineTo(-13 - step, 14);
      ctx.moveTo(6, 7);
      ctx.lineTo(13 + step, 14);
      ctx.stroke();

      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-9, -8, 18, 16, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'solar_sail': {
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.lineTo(-8, -16);
      ctx.lineTo(-13, 0);
      ctx.lineTo(-8, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.roundRect(-5, -4, 15, 8, 3);
      ctx.fill();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    // ======================== MYTHIC (10) ========================
    case 'pirate_ship': {
      // Wooden boat hull
      ctx.fillStyle = '#78350F';
      ctx.strokeStyle = '#1C2026';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.quadraticCurveTo(6, -11, -14, -8);
      ctx.lineTo(-14, 8);
      ctx.quadraticCurveTo(6, 11, 16, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // White billowing sail bar + skull dot
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(-3, -12, 5, 24);
      ctx.strokeRect(-3, -12, 5, 24);
      ctx.fillStyle = '#1C2026';
      ctx.beginPath();
      ctx.arc(-0.5, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'viking_drakkar': {
      ctx.fillStyle = '#92400E';
      ctx.strokeStyle = '#1C2026';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.quadraticCurveTo(4, -9, -15, -5);
      ctx.lineTo(-15, 5);
      ctx.quadraticCurveTo(4, 9, 16, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Round Viking shields along sides
      for (const sx of [-7, 0, 7]) {
        ctx.fillStyle = sx === 0 ? '#DC2626' : '#FACC15';
        ctx.beginPath();
        ctx.arc(sx, -8.5, 2.6, 0, Math.PI * 2);
        ctx.arc(sx, 8.5, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'magic_carpet': {
      const hover = Math.sin(timeSec * 6) * 1.4;
      ctx.fillStyle = '#7C3AED';
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-14, -10 + hover * 0.3, 28, 20, 2);
      ctx.fill();
      ctx.stroke();
      // Ornate gold inner rug border + tassels
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-10, -6 + hover * 0.3, 20, 12);
      ctx.fillStyle = '#FACC15';
      for (const ty of [-9, -3, 3, 9]) {
        ctx.fillRect(-17, ty - 1, 3, 2);
        ctx.fillRect(14, ty - 1, 3, 2);
      }
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'witch_broom': {
      // Straw tail
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(-18, -7);
      ctx.lineTo(-16, 0);
      ctx.lineTo(-18, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Broomstick handle
      ctx.fillStyle = '#78350F';
      ctx.fillRect(-8, -2.2, 22, 4.4);
      // Purple witch hat atop
      ctx.fillStyle = '#6B21A8';
      ctx.strokeStyle = '#1C2026';
      ctx.beginPath();
      ctx.arc(2, 0, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.arc(2, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'pharaoh_chariot': {
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.4;
      // Spoked golden wheels
      ctx.fillRect(-9, -13, 12, 3);
      ctx.fillRect(-9, 10, 12, 3);
      // Gold-lapis chariot body
      ctx.beginPath();
      ctx.roundRect(-12, -9, 24, 18, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1D4ED8';
      ctx.fillRect(-6, -9, 4, 18);
      ctx.fillRect(2, -9, 4, 18);
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'samurai_kabuto': {
      ctx.fillStyle = '#991B1B';
      ctx.strokeStyle = '#1C2026';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-13, -10, 24, 20, 5);
      ctx.fill();
      ctx.stroke();
      // Golden crescent kabuto horns
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(5, 0, 11, -1.2, 1.2);
      ctx.stroke();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'jade_dragon_boat': {
      ctx.fillStyle = '#059669';
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.quadraticCurveTo(2, -8, -16, -4);
      ctx.lineTo(-16, 4);
      ctx.quadraticCurveTo(2, 8, 16, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Paddles
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.8;
      for (const px of [-8, 0, 8]) {
        ctx.beginPath();
        ctx.moveTo(px, -7);
        ctx.lineTo(px - 2, -13);
        ctx.moveTo(px, 7);
        ctx.lineTo(px - 2, 13);
        ctx.stroke();
      }
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'ninja_shuriken': {
      ctx.save();
      ctx.rotate(timeSec * 8);
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i < 4; i += 1) {
        const a = (i * Math.PI) / 2;
        ctx.lineTo(Math.cos(a) * 15, Math.sin(a) * 15);
        ctx.lineTo(Math.cos(a + 0.45) * 6, Math.sin(a + 0.45) * 6);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'anubis_jackal': {
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.5;
      // Tall jackal ears angled back
      ctx.beginPath();
      ctx.moveTo(2, -5);
      ctx.lineTo(-14, -13);
      ctx.lineTo(-6, -3);
      ctx.moveTo(2, 5);
      ctx.lineTo(-14, 13);
      ctx.lineTo(-6, 3);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, 13, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'sun_wukong': {
      // Fluffy nimbus cloud bumps
      ctx.fillStyle = '#FEF9C3';
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 1.3;
      for (const [cx, cy, cr] of [
        [-7, -5, 6.5],
        [-7, 5, 6.5],
        [1, -7, 7],
        [1, 7, 7],
        [7, 0, 7.5],
        [-11, 0, 6],
      ]) {
        ctx.beginPath();
        ctx.arc(cx, cy, cr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    // ======================== FOOD (10) ========================
    case 'pizza_slice': {
      // Crust back arc + cheesy golden wedge
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-12, -12);
      ctx.quadraticCurveTo(-16, 0, -12, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Brown crust edge
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-11, -10.5);
      ctx.quadraticCurveTo(-15, 0, -11, 10.5);
      ctx.stroke();
      // Pepperonis
      ctx.fillStyle = '#DC2626';
      for (const [px, py] of [
        [-5, -5],
        [-5, 5],
        [3, 0],
      ]) {
        ctx.beginPath();
        ctx.arc(px, py, 2.7, 0, Math.PI * 2);
        ctx.fill();
      }
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'giant_burger': {
      // Lettuce & patty peeking from sides
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Sesame seeds
      ctx.fillStyle = '#FEF3C7';
      for (const [sx, sy] of [
        [-4, -4],
        [4, -5],
        [0, 5],
        [-5, 3],
      ]) {
        ctx.fillRect(sx, sy, 2.2, 1.4);
      }
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'boba_tea': {
      ctx.fillStyle = '#FDE68A';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
      ctx.fill();
      // Boba pearls
      ctx.fillStyle = '#18181B';
      for (const [bx, by] of [
        [-4, -4],
        [-3, 4],
        [4, -3],
        [3, 4],
        [0, 0],
      ]) {
        ctx.beginPath();
        ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'sushi_roll': {
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, 9.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FB923C';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.arc(-5, -4, 2, 0, Math.PI * 2);
      ctx.fill();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'glazed_donut': {
      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F472B6';
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      // Donut hole
      ctx.fillStyle = '#F7F4ED';
      ctx.beginPath();
      ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Sprinkles
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(-7, -5, 3, 1.5);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(3, 6, 3, 1.5);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-6, 5, 3, 1.5);
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'chili_pepper': {
      // Green stem
      ctx.fillStyle = '#16A34A';
      ctx.fillRect(-17, -2.5, 6, 5);
      // Glossy red curved chili pod
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.quadraticCurveTo(2, -10, -12, -6);
      ctx.lineTo(-12, 6);
      ctx.quadraticCurveTo(2, 10, 16, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'ice_cream': {
      // Waffle cone
      ctx.fillStyle = '#D97706';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-17, 0);
      ctx.lineTo(0, -8);
      ctx.lineTo(0, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Pastel scoops
      ctx.fillStyle = '#F472B6';
      ctx.beginPath();
      ctx.arc(3, -3, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.arc(4, 3, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(9, 0, 2.8, 0, Math.PI * 2);
      ctx.fill();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'watermelon': {
      ctx.fillStyle = '#16A34A';
      ctx.strokeStyle = '#14532D';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18181B';
      for (const [wx, wy] of [
        [-4, -4],
        [4, -4],
        [-4, 4],
        [4, 4],
      ]) {
        ctx.fillRect(wx, wy, 2, 2);
      }
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'ramen_bowl': {
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      // Narutomaki pink-white swirl
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-3, -3, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F472B6';
      ctx.beginPath();
      ctx.arc(-3, -3, 1.8, 0, Math.PI * 2);
      ctx.fill();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'golden_croissant': {
      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 9.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#92400E';
      ctx.beginPath();
      ctx.moveTo(-5, -8);
      ctx.lineTo(-5, 8);
      ctx.moveTo(4, -8.5);
      ctx.lineTo(4, 8.5);
      ctx.stroke();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    // ======================== MACHINE (10) ========================
    case 'bulldozer': {
      // Heavy yellow treads + wide serrated front blade
      ctx.fillStyle = '#1F2937';
      ctx.fillRect(-14, -12, 24, 4);
      ctx.fillRect(-14, 8, 24, 4);
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#1C2026';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-12, -8.5, 22, 17, 3);
      ctx.fill();
      ctx.stroke();
      // Front dozer blade
      ctx.fillStyle = '#EAB308';
      ctx.fillRect(10, -13, 4.5, 26);
      ctx.strokeRect(10, -13, 4.5, 26);
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'yellow_submarine': {
      // Spinning brass propeller at rear
      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = 2.2;
      const prop = Math.sin(timeSec * 18) * 5;
      ctx.beginPath();
      ctx.moveTo(-16, -prop);
      ctx.lineTo(-16, prop);
      ctx.stroke();

      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#1C2026';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(5, 0, 2.8, 0, Math.PI * 2);
      ctx.arc(-2, 0, 2.8, 0, Math.PI * 2);
      ctx.fill();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'hovercraft': {
      // Dark rubber air cushion skirt
      ctx.fillStyle = '#1F2937';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-15, -12, 30, 24, 11);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.roundRect(-11, -8.5, 22, 17, 7);
      ctx.fill();
      // Twin rear turbine fans
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.arc(-8, -5, 3, 0, Math.PI * 2);
      ctx.arc(-8, 5, 3, 0, Math.PI * 2);
      ctx.fill();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'hot_balloon': {
      ctx.fillStyle = '#EF4444';
      ctx.strokeStyle = '#1C2026';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 13.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Rainbow balloon stripes
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.ellipse(0, 0, 13.5, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3B82F6';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'steam_roller': {
      // Huge wide front steel drum roller
      ctx.fillStyle = '#94A3B8';
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 1.4;
      ctx.fillRect(6, -13, 9, 26);
      ctx.strokeRect(6, -13, 9, 26);
      // Orange engine body
      ctx.fillStyle = '#EA580C';
      ctx.beginPath();
      ctx.roundRect(-14, -9, 20, 18, 3);
      ctx.fill();
      ctx.stroke();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'fire_truck': {
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#1C2026';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-15, -10.5, 30, 21, 4);
      ctx.fill();
      ctx.stroke();
      // White extendable ladder on roof
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(-12, -3.5, 19, 7);
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1;
      for (const lx of [-9, -5, -1, 3]) {
        ctx.beginPath();
        ctx.moveTo(lx, -3.5);
        ctx.lineTo(lx, 3.5);
        ctx.stroke();
      }
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'ambulance_van': {
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#1C2026';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-14, -10.5, 28, 21, 4);
      ctx.fill();
      ctx.stroke();
      // Bold red cross
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-5, -2, 10, 4);
      ctx.fillRect(-2, -5, 4, 10);
      // Roof strobe
      const alt = Math.floor(timeSec * 8) % 2 === 0;
      ctx.fillStyle = alt ? '#EF4444' : '#3B82F6';
      ctx.fillRect(6, -6, 3, 12);
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'excavator_crane': {
      ctx.fillStyle = '#374151';
      ctx.fillRect(-13, -12, 24, 4);
      ctx.fillRect(-13, 8, 24, 4);
      ctx.fillStyle = '#F97316';
      ctx.strokeStyle = '#1C2026';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-10, -8.5, 19, 17, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(-4, -5, 7, 10);
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'jet_ski': {
      ctx.fillStyle = '#06B6D4';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(17, 0);
      ctx.lineTo(-4, -9.5);
      ctx.lineTo(-15, -7);
      ctx.lineTo(-15, 7);
      ctx.lineTo(-4, 9.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-9, -3.5, 12, 7);
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    case 'zeppelin_air': {
      ctx.fillStyle = '#CBD5E1';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.4;
      // Tail fins
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-16, -10, 6, 20);
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.ellipse(0, 0, 16, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#94A3B8';
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(14, 0);
      ctx.stroke();
      drawThemedSkinBarrel(ctx, skinId, _palette, recoil, activePowerUp, timeSec, true);
      return true;
    }

    default:
      return false;
  }
}

export function drawExtraThemedBullet(
  ctx: CanvasRenderingContext2D,
  b: BulletState,
  ownerSkin: TankSkinId,
  timeSec: number
): boolean {
  const r = b.radius;
  switch (ownerSkin) {
    case 'fire_dragon':
    case 'phoenix_bird':
    case 'chili_pepper':
    case 'apollo_rocket':
    case 'hot_balloon':
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      return true;

    case 'great_shark':
    case 'jet_ski':
    case 'fire_truck':
    case 'yellow_submarine':
    case 'comet_glider':
    case 'star_cruiser':
    case 'plasma_mech':
    case 'hovercraft':
      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = '#0369A1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2);
      ctx.fill();
      return true;

    case 'kraken_octo':
    case 'black_hole':
    case 'king_scorpion':
    case 'witch_broom':
    case 'magic_carpet':
      ctx.fillStyle = '#9333EA';
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F3E8FF';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      return true;

    case 'ninja_shuriken':
      ctx.rotate(timeSec * 16);
      ctx.fillStyle = '#334155';
      ctx.fillRect(-r - 1, -1.2, (r + 1) * 2, 2.4);
      ctx.fillRect(-1.2, -r - 1, 2.4, (r + 1) * 2);
      return true;

    case 'pizza_slice':
    case 'giant_burger':
    case 'ramen_bowl':
    case 'golden_croissant':
    case 'bumble_bee':
    case 'pharaoh_chariot':
    case 'solar_sail':
    case 'sun_wukong':
    case 'saturn_probe':
    case 'anubis_jackal':
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      return true;

    case 'boba_tea':
    case 'pirate_ship':
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.7, 0, Math.PI * 2);
      ctx.fill();
      return true;

    case 'watermelon':
    case 'samurai_kabuto':
    case 'tiger_mech':
    case 'cyber_spider':
    case 'mars_rover':
      ctx.fillStyle = '#EF4444';
      ctx.strokeStyle = '#1C2026';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      return true;

    case 'jade_dragon_boat':
    case 'trex_dino':
    case 'stag_beetle':
    case 'death_orb':
    case 'viking_drakkar':
      ctx.fillStyle = '#22C55E';
      ctx.strokeStyle = '#14532D';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      return true;

    case 'glazed_donut':
    case 'ice_cream':
      ctx.fillStyle = '#F472B6';
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2);
      ctx.fill();
      return true;

    case 'sushi_roll':
      ctx.fillStyle = '#FB923C';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      return true;

    case 'bulldozer':
    case 'steam_roller':
    case 'excavator_crane':
    case 'lunar_lander':
    case 'zeppelin_air':
    case 'ambulance_van':
      ctx.fillStyle = ownerSkin === 'ambulance_van' ? '#EF4444' : '#64748B';
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      return true;

    default:
      return false;
  }
}
