export type TankColorId =
  | 'crimson'
  | 'cobalt'
  | 'emerald'
  | 'amber'
  | 'violet'
  | 'cyan'
  | 'rose'
  | 'slate';

export interface TankPalette {
  id: TankColorId;
  label: string;
  body: string;
  dark: string;
  light: string;
  accent: string;
}

export const TANK_PALETTES: Record<TankColorId, TankPalette> = {
  crimson: {
    id: 'crimson',
    label: 'Đỏ Signal',
    body: '#D93829',
    dark: '#991B1B',
    light: '#FCA5A5',
    accent: '#EF4444',
  },
  cobalt: {
    id: 'cobalt',
    label: 'Xanh Cobalt',
    body: '#2563EB',
    dark: '#1E3A8A',
    light: '#93C5FD',
    accent: '#3B82F6',
  },
  emerald: {
    id: 'emerald',
    label: 'Lục Emerald',
    body: '#059669',
    dark: '#065F46',
    light: '#6EE7B7',
    accent: '#10B981',
  },
  amber: {
    id: 'amber',
    label: 'Vàng Hổ Phách',
    body: '#D97706',
    dark: '#92400E',
    light: '#FCD34D',
    accent: '#F59E0B',
  },
  violet: {
    id: 'violet',
    label: 'Tím Điện',
    body: '#7C3AED',
    dark: '#4C1D95',
    light: '#C4B5FD',
    accent: '#8B5CF6',
  },
  cyan: {
    id: 'cyan',
    label: 'Xanh Ngọc',
    body: '#0891B2',
    dark: '#164E63',
    light: '#67E8F9',
    accent: '#06B6D4',
  },
  rose: {
    id: 'rose',
    label: 'Hồng Ruby',
    body: '#DB2777',
    dark: '#831843',
    light: '#F9A8D4',
    accent: '#EC4899',
  },
  slate: {
    id: 'slate',
    label: 'Thép Đen',
    body: '#475569',
    dark: '#1E293B',
    light: '#CBD5E1',
    accent: '#64748B',
  },
};

export const TANK_COLOR_ORDER: TankColorId[] = [
  'crimson',
  'cobalt',
  'emerald',
  'amber',
  'violet',
  'cyan',
  'rose',
  'slate',
];

export type GameModeId = 'classic' | 'control' | 'ctf' | 'tdm';
export type TeamId = 'red' | 'blue';

export const GAME_MODE_LABELS: Record<GameModeId, string> = {
  classic: 'Classic',
  control: 'Chiếm Điểm',
  ctf: 'Cướp Cờ',
  tdm: 'Chơi Đội',
};

export const MAX_ONLINE_PLAYERS = 8;

export type AvatarId = 'commander' | 'racer' | 'cyber' | 'santa' | 'cat' | 'viking';

export const AVATAR_LIST: Array<{ id: AvatarId; label: string }> = [
  { id: 'commander', label: 'Chỉ Huy' },
  { id: 'racer', label: 'Tay Đua' },
  { id: 'cyber', label: 'Phi Công' },
  { id: 'santa', label: 'Noel' },
  { id: 'cat', label: 'Mèo Chiến' },
  { id: 'viking', label: 'Chiến Binh' },
];

export type TankSkinCategory =
  | 'classic'
  | 'superhero'
  | 'supercar'
  | 'cartoon'
  | 'creature'
  | 'space'
  | 'mythic'
  | 'food'
  | 'machine';

export type TankSkinId =
  | 'classic'
  | 'golden_tank'
  | 'camo_tank'
  | 'stealth_tank'
  | 'batmobile'
  | 'iron_car'
  | 'spider_buggy'
  | 'cap_shield'
  | 'flash_bolt'
  | 'hulk_smash'
  | 'thor_thunder'
  | 'ranger_zord'
  | 'superman_jet'
  | 'wonder_chariot'
  | 'panther_claws'
  | 'deadpool_taco'
  | 'venom_jeep'
  | 'optimus_rig'
  | 'gundam_rx'
  | 'f1'
  | 'lamborghini'
  | 'ferrari'
  | 'bugatti'
  | 'porsche'
  | 'cybertruck'
  | 'police_gt'
  | 'drift_jdm'
  | 'mclaren'
  | 'koenigsegg'
  | 'aston_gt'
  | 'gtr_nismo'
  | 'mustang_gt'
  | 'gold_royce'
  | 'f1_neon'
  | 'santa'
  | 'ufo'
  | 'dora_time'
  | 'pika_kart'
  | 'minion_car'
  | 'mcqueen'
  | 'mario_kart'
  | 'ghost_bus'
  | 'sonic_car'
  | 'spongebob'
  | 'totoro_bus'
  | 'scooby_van'
  | 'tmnt_van'
  | 'thomas_train'
  | 'kitty_car'
  | 'nyan_car'
  | 'trex_dino'
  | 'fire_dragon'
  | 'great_shark'
  | 'king_scorpion'
  | 'cyber_spider'
  | 'phoenix_bird'
  | 'bumble_bee'
  | 'kraken_octo'
  | 'stag_beetle'
  | 'tiger_mech'
  | 'apollo_rocket'
  | 'mars_rover'
  | 'star_cruiser'
  | 'saturn_probe'
  | 'black_hole'
  | 'lunar_lander'
  | 'comet_glider'
  | 'death_orb'
  | 'plasma_mech'
  | 'solar_sail'
  | 'pirate_ship'
  | 'viking_drakkar'
  | 'magic_carpet'
  | 'witch_broom'
  | 'pharaoh_chariot'
  | 'samurai_kabuto'
  | 'jade_dragon_boat'
  | 'ninja_shuriken'
  | 'anubis_jackal'
  | 'sun_wukong'
  | 'pizza_slice'
  | 'giant_burger'
  | 'boba_tea'
  | 'sushi_roll'
  | 'glazed_donut'
  | 'chili_pepper'
  | 'ice_cream'
  | 'watermelon'
  | 'ramen_bowl'
  | 'golden_croissant'
  | 'bulldozer'
  | 'yellow_submarine'
  | 'hovercraft'
  | 'hot_balloon'
  | 'steam_roller'
  | 'fire_truck'
  | 'ambulance_van'
  | 'excavator_crane'
  | 'jet_ski'
  | 'zeppelin_air';

export interface TankSkinMeta {
  id: TankSkinId;
  name: string;
  category: TankSkinCategory;
  effectLabel: string;
  bulletLabel: string;
  killLabel: string;
  soundProfile: 'tank' | 'santa' | 'f1' | 'supercar' | 'electric' | 'scifi' | 'kart' | 'jet';
}

export const SKIN_CATEGORY_LABELS: Record<'all' | TankSkinCategory, string> = {
  all: 'Tất cả',
  creature: 'Quái Thú',
  space: 'Vũ Trụ',
  mythic: 'Thần Thoại',
  food: 'Ẩm Thực',
  machine: 'Công Trình',
  superhero: 'Siêu Nhân',
  supercar: 'Siêu Xe',
  cartoon: 'Hoạt Hình',
  classic: 'Cổ Điển',
};

export const TANK_SKINS: TankSkinMeta[] = [
  // Cổ điển (4)
  { id: 'classic', name: 'Mr Thank', category: 'classic', effectLabel: 'Vết xích cổ điển', bulletLabel: 'Đạn thép', killLabel: 'Nổ pháo kích', soundProfile: 'tank' },
  { id: 'golden_tank', name: 'Chiến Xa Vàng', category: 'classic', effectLabel: 'Bụi vàng hoàng kim', bulletLabel: 'Đạn vàng', killLabel: 'Mưa sao vàng', soundProfile: 'tank' },
  { id: 'camo_tank', name: 'Xe Tăng Rừng Xanh', category: 'classic', effectLabel: 'Lá rừng & khói bụi', bulletLabel: 'Đạn xuyên giáp', killLabel: 'Nổ lá ngụy trang', soundProfile: 'tank' },
  { id: 'stealth_tank', name: 'Chiến Xa Tàng Hình', category: 'classic', effectLabel: 'Sóng radar xanh ngọc', bulletLabel: 'Đạn xung tàng hình', killLabel: 'Xung radar vỡ', soundProfile: 'scifi' },

  // Siêu Nhân / Anh Hùng (15)
  { id: 'batmobile', name: 'Xe Người Dơi', category: 'superhero', effectLabel: 'Lửa phản lực tím xanh', bulletLabel: 'Phi tiêu dơi', killLabel: 'Bão bóng đêm tím', soundProfile: 'jet' },
  { id: 'iron_car', name: 'Xe Người Sắt', category: 'superhero', effectLabel: 'Vòng năng lượng Arc', bulletLabel: 'Tia Arc', killLabel: 'Nổ lò phản ứng Arc', soundProfile: 'scifi' },
  { id: 'spider_buggy', name: 'Xe Người Nhện', category: 'superhero', effectLabel: 'Vệt tơ nhện trắng', bulletLabel: 'Cầu tơ nhện', killLabel: 'Bùng nổ mạng nhện', soundProfile: 'kart' },
  { id: 'cap_shield', name: 'Xe Đội Trưởng', category: 'superhero', effectLabel: 'Sao lấp lánh', bulletLabel: 'Khiên sao', killLabel: 'Pháo hoa ngôi sao', soundProfile: 'tank' },
  { id: 'flash_bolt', name: 'Xe Tia Chớp', category: 'superhero', effectLabel: 'Tia sét tốc độ', bulletLabel: 'Cầu sét', killLabel: 'Bão sấm sét vàng', soundProfile: 'electric' },
  { id: 'hulk_smash', name: 'Xe Khổng Lồ', category: 'superhero', effectLabel: 'Mảnh đá xanh văng', bulletLabel: 'Đá thiên thạch', killLabel: 'Động đất đá xanh', soundProfile: 'tank' },
  { id: 'thor_thunder', name: 'Chiến Xa Thần Sấm', category: 'superhero', effectLabel: 'Sấm sét xanh trắng', bulletLabel: 'Búa sét', killLabel: 'Sấm rền Mjolnir', soundProfile: 'electric' },
  { id: 'ranger_zord', name: 'Siêu Nhân Đỏ', category: 'superhero', effectLabel: 'Tia lửa chiến đội', bulletLabel: 'Cầu plasma', killLabel: 'Nổ chiêu cuối Zord', soundProfile: 'jet' },
  { id: 'superman_jet', name: 'Phi Cơ Siêu Nhân', category: 'superhero', effectLabel: 'Vệt sóng siêu thanh', bulletLabel: 'Tia nhiệt đỏ', killLabel: 'Xung kích xanh đỏ', soundProfile: 'jet' },
  { id: 'wonder_chariot', name: 'Chiến Xa Nữ Thần', category: 'superhero', effectLabel: 'Ánh sao hoàng kim', bulletLabel: 'Đĩa vàng Lasso', killLabel: 'Vầng hào quang vàng', soundProfile: 'scifi' },
  { id: 'panther_claws', name: 'Xe Báo Đen', category: 'superhero', effectLabel: 'Năng lượng Vibranium', bulletLabel: 'Móng vuốt tím', killLabel: 'Xung nổ Vibranium', soundProfile: 'electric' },
  { id: 'deadpool_taco', name: 'Chiến Binh Đỏ Đen', category: 'superhero', effectLabel: 'Bong bóng đỏ hài hước', bulletLabel: 'Song kiếm đỏ', killLabel: 'Pháo hoa đỏ đen', soundProfile: 'kart' },
  { id: 'venom_jeep', name: 'Quái Xe Venom', category: 'superhero', effectLabel: 'Bụi cộng sinh đen', bulletLabel: 'Cầu cộng sinh', killLabel: 'Nổ hắc ám đen trắng', soundProfile: 'jet' },
  { id: 'optimus_rig', name: 'Đầu Kéo Robot', category: 'superhero', effectLabel: 'Khói ống xả xanh đỏ', bulletLabel: 'Đạn Energon', killLabel: 'Nổ lõi Energon', soundProfile: 'tank' },
  { id: 'gundam_rx', name: 'Chiến Cơ Gundam', category: 'superhero', effectLabel: 'Phản lực hồng xanh', bulletLabel: 'Tia Beam hồng', killLabel: 'Nổ lò Minovsky', soundProfile: 'scifi' },

  // Siêu Xe (15)
  { id: 'f1', name: 'Xe Đua F1', category: 'supercar', effectLabel: 'Khói lốp & vệt gió', bulletLabel: 'Đạn tốc độ', killLabel: 'Nổ lốp & cờ caro', soundProfile: 'f1' },
  { id: 'lamborghini', name: 'Lamborghini', category: 'supercar', effectLabel: 'Lửa ống xả đôi', bulletLabel: 'Cầu lửa', killLabel: 'Bùng cháy V12', soundProfile: 'supercar' },
  { id: 'ferrari', name: 'Ferrari Đỏ', category: 'supercar', effectLabel: 'Vệt lửa đỏ vàng', bulletLabel: 'Đạn nhiệt đỏ', killLabel: 'Cơn lốc lửa Ý', soundProfile: 'supercar' },
  { id: 'bugatti', name: 'Bugatti Chiron', category: 'supercar', effectLabel: 'Khí động xanh lam', bulletLabel: 'Đạn titan', killLabel: 'Xung tốc độ xanh', soundProfile: 'supercar' },
  { id: 'porsche', name: 'Porsche 911', category: 'supercar', effectLabel: 'Khói drift trắng', bulletLabel: 'Đạn bạc', killLabel: 'Xoáy khói drift', soundProfile: 'supercar' },
  { id: 'cybertruck', name: 'Cybertruck', category: 'supercar', effectLabel: 'Tia điện xanh ngọc', bulletLabel: 'Khối điện tử', killLabel: 'Giật điện đa giác', soundProfile: 'electric' },
  { id: 'police_gt', name: 'Siêu Xe Cảnh Sát', category: 'supercar', effectLabel: 'Đèn còi xanh đỏ', bulletLabel: 'Đạn còi báo', killLabel: 'Chớp còi xanh đỏ', soundProfile: 'supercar' },
  { id: 'drift_jdm', name: 'Xe Drift JDM', category: 'supercar', effectLabel: 'Khói drift tím neon', bulletLabel: 'Cầu neon', killLabel: 'Bùng nổ neon tím', soundProfile: 'f1' },
  { id: 'mclaren', name: 'McLaren P1', category: 'supercar', effectLabel: 'Lửa cam đuôi gió', bulletLabel: 'Đạn cam khí động', killLabel: 'Lốc xoáy cam rực', soundProfile: 'supercar' },
  { id: 'koenigsegg', name: 'Koenigsegg Jesko', category: 'supercar', effectLabel: 'Tia xanh siêu thanh', bulletLabel: 'Đạn carbon', killLabel: 'Sóng siêu thanh trắng', soundProfile: 'f1' },
  { id: 'aston_gt', name: 'Aston Martin 007', category: 'supercar', effectLabel: 'Khói bạc điệp viên', bulletLabel: 'Đạn bạc 007', killLabel: 'Pháo khói điệp viên', soundProfile: 'supercar' },
  { id: 'gtr_nismo', name: 'Nissan GT-R', category: 'supercar', effectLabel: 'Khói lốp đỏ đen', bulletLabel: 'Cầu turbo đỏ', killLabel: 'Nổ tăng áp kép', soundProfile: 'f1' },
  { id: 'mustang_gt', name: 'Ford Mustang', category: 'supercar', effectLabel: 'Vệt lốp cháy đường', bulletLabel: 'Đạn cơ bắp Mỹ', killLabel: 'Bão lửa V8', soundProfile: 'supercar' },
  { id: 'gold_royce', name: 'Rolls-Royce Vàng', category: 'supercar', effectLabel: 'Kim tuyến hoàng gia', bulletLabel: 'Viên vàng ròng', killLabel: 'Mưa vàng quý tộc', soundProfile: 'supercar' },
  { id: 'f1_neon', name: 'F1 Tương Lai', category: 'supercar', effectLabel: 'Vệt sáng Cyber xanh', bulletLabel: 'Tia laser F1', killLabel: 'Vỡ lưới ánh sáng', soundProfile: 'scifi' },

  // Hoạt Hình & Vui Nhộn (16)
  { id: 'santa', name: 'Xe Ông Già Noel', category: 'cartoon', effectLabel: 'Tuyết rơi & chuông Noel', bulletLabel: 'Quả cầu tuyết', killLabel: 'Bão tuyết Giáng Sinh', soundProfile: 'santa' },
  { id: 'ufo', name: 'Đĩa Bay UFO', category: 'cartoon', effectLabel: 'Vòng sáng năng lượng', bulletLabel: 'Đĩa plasma', killLabel: 'Chùm tia bắt cóc', soundProfile: 'scifi' },
  { id: 'dora_time', name: 'Cỗ Máy Thời Gian', category: 'cartoon', effectLabel: 'Vòng xoáy thời gian', bulletLabel: 'Cầu thời gian', killLabel: 'Xoáy lỗ hổng thời gian', soundProfile: 'scifi' },
  { id: 'pika_kart', name: 'Xe Chuột Điện', category: 'cartoon', effectLabel: 'Tia điện vàng xẹt', bulletLabel: 'Cầu điện', killLabel: 'Sét 10 vạn vôn', soundProfile: 'electric' },
  { id: 'minion_car', name: 'Xe Chuối Minion', category: 'cartoon', effectLabel: 'Bong bóng vàng vui', bulletLabel: 'Đạn chuối', killLabel: 'Bùng nổ mưa chuối', soundProfile: 'kart' },
  { id: 'mcqueen', name: 'Xe Đua 95', category: 'cartoon', effectLabel: 'Tia lửa số 95', bulletLabel: 'Cầu lửa 95', killLabel: 'Tia chớp Ka-Chow!', soundProfile: 'f1' },
  { id: 'mario_kart', name: 'Xe Nấm Kart', category: 'cartoon', effectLabel: 'Sao cầu vồng', bulletLabel: 'Mai rùa xanh', killLabel: 'Bùng sao cầu vồng', soundProfile: 'kart' },
  { id: 'ghost_bus', name: 'Xe Ma Vui Nhộn', category: 'cartoon', effectLabel: 'Đốm ma trơi tím', bulletLabel: 'Cầu ma trơi', killLabel: 'Vòng xoáy ma trơi', soundProfile: 'scifi' },
  { id: 'sonic_car', name: 'Xe Nhím Tốc Độ', category: 'cartoon', effectLabel: 'Nhẫn vàng lấp lánh', bulletLabel: 'Quả cầu gai xanh', killLabel: 'Văng nhẫn vàng khắp nơi', soundProfile: 'electric' },
  { id: 'spongebob', name: 'Xe Bọt Biển', category: 'cartoon', effectLabel: 'Bong bóng biển xanh', bulletLabel: 'Bọt xà phòng', killLabel: 'Bùng nổ bọt biển', soundProfile: 'kart' },
  { id: 'totoro_bus', name: 'Xe Buýt Mèo Rừng', category: 'cartoon', effectLabel: 'Lá cây xanh bay', bulletLabel: 'Hạt dẻ rừng', killLabel: 'Cơn lốc lá rừng', soundProfile: 'kart' },
  { id: 'scooby_van', name: 'Xe Thám Tử Bí Ẩn', category: 'cartoon', effectLabel: 'Khói hoa xanh cam', bulletLabel: 'Bánh quy bí ẩn', killLabel: 'Pháo hoa hoa cúc', soundProfile: 'kart' },
  { id: 'tmnt_van', name: 'Xe Rùa Ninja', category: 'cartoon', effectLabel: 'Vệt phi tiêu xanh lá', bulletLabel: 'Miếng Pizza bay', killLabel: 'Bùng nổ tiệc Pizza', soundProfile: 'kart' },
  { id: 'thomas_train', name: 'Đầu Tàu Vui Nhộn', category: 'cartoon', effectLabel: 'Khói hơi nước trắng', bulletLabel: 'Cầu than đỏ', killLabel: 'Xì hơi đầu máy', soundProfile: 'tank' },
  { id: 'kitty_car', name: 'Xe Mèo Hồng', category: 'cartoon', effectLabel: 'Ngôi sao hồng đáng yêu', bulletLabel: 'Cầu nơ hồng', killLabel: 'Mưa ngôi sao hồng', soundProfile: 'kart' },
  { id: 'nyan_car', name: 'Xe Cầu Vồng Nyan', category: 'cartoon', effectLabel: 'Dải sao cầu vồng', bulletLabel: 'Đạn cầu vồng', killLabel: 'Pháo hoa 7 sắc', soundProfile: 'scifi' },

  // Quái Thú & Sinh Vật (10)
  { id: 'trex_dino', name: 'Khủng Long Bạo Chúa', category: 'creature', effectLabel: 'Dấu chân cổ đại', bulletLabel: 'Đá hổ phách', killLabel: 'Thiên thạch diệt chủng', soundProfile: 'tank' },
  { id: 'fire_dragon', name: 'Hỏa Long Vương', category: 'creature', effectLabel: 'Tàn lửa cánh rồng', bulletLabel: 'Cầu lửa rồng', killLabel: 'Long Viêm Bộc Phá', soundProfile: 'jet' },
  { id: 'great_shark', name: 'Cá Mập Đại Dương', category: 'creature', effectLabel: 'Bọt sóng biển xanh', bulletLabel: 'Răng cá mập', killLabel: 'Xoáy nước hàm cá mập', soundProfile: 'jet' },
  { id: 'king_scorpion', name: 'Bọ Cạp Sa Mạc', category: 'creature', effectLabel: 'Cát vàng cuộn xoáy', bulletLabel: 'Nọc độc tím', killLabel: 'Bão cát nọc độc', soundProfile: 'tank' },
  { id: 'cyber_spider', name: 'Nhện Cơ Khí', category: 'creature', effectLabel: 'Tia laze mạng nhện', bulletLabel: 'Đạn nhện đỏ', killLabel: 'Lưới điện tử 8 chân', soundProfile: 'scifi' },
  { id: 'phoenix_bird', name: 'Phượng Hoàng Lửa', category: 'creature', effectLabel: 'Lông vũ rực cháy', bulletLabel: 'Ngọn lửa bất tử', killLabel: 'Tái sinh phượng hoàng', soundProfile: 'jet' },
  { id: 'bumble_bee', name: 'Ong Bắp Cày', category: 'creature', effectLabel: 'Phấn hoa vàng bay', bulletLabel: 'Ngòi ong sắc', killLabel: 'Bùng nổ tổ ong vàng', soundProfile: 'electric' },
  { id: 'kraken_octo', name: 'Bạch Tuộc Kraken', category: 'creature', effectLabel: 'Vệt mực biển đen', bulletLabel: 'Cầu mực tím', killLabel: 'Vòi Kraken phun mực', soundProfile: 'kart' },
  { id: 'stag_beetle', name: 'Bọ Hung Giáp Sắt', category: 'creature', effectLabel: 'Bụi vỏ cây nâu xanh', bulletLabel: 'Hạt sồi cứng', killLabel: 'Cú húc sừng thép', soundProfile: 'tank' },
  { id: 'tiger_mech', name: 'Mãnh Hổ Vằn', category: 'creature', effectLabel: 'Vết móng vuốt cam', bulletLabel: 'Nanh hổ vàng', killLabel: 'Hổ gầm rung chuyển', soundProfile: 'supercar' },

  // Vũ Trụ & Tương Lai (10)
  { id: 'apollo_rocket', name: 'Tên Lửa Apollo', category: 'space', effectLabel: 'Lửa phóng tầng 1', bulletLabel: 'Đầu đạn vũ trụ', killLabel: 'Nổ nhiên liệu tên lửa', soundProfile: 'jet' },
  { id: 'mars_rover', name: 'Xe Tự Hành Sao Hỏa', category: 'space', effectLabel: 'Bụi đỏ hành tinh', bulletLabel: 'Tia quét mẫu đá', killLabel: 'Bão bụi sao Hỏa', soundProfile: 'scifi' },
  { id: 'star_cruiser', name: 'Chiến Hạm Ngôi Sao', category: 'space', effectLabel: 'Vệt ion xanh biếc', bulletLabel: 'Tia Photon', killLabel: 'Siêu tân tinh bùng nổ', soundProfile: 'jet' },
  { id: 'saturn_probe', name: 'Vệ Tinh Sao Thổ', category: 'space', effectLabel: 'Vòng bụi thiên thạch', bulletLabel: 'Thiên thạch vàng', killLabel: 'Vỡ vành đai sao Thổ', soundProfile: 'scifi' },
  { id: 'black_hole', name: 'Hố Đen Vũ Trụ', category: 'space', effectLabel: 'Vòng xoáy chân không', bulletLabel: 'Cầu trọng lực', killLabel: 'Sụp đổ hố đen tím', soundProfile: 'scifi' },
  { id: 'lunar_lander', name: 'Tàu Đổ Bộ Mặt Trăng', category: 'space', effectLabel: 'Bụi bạc ánh trăng', bulletLabel: 'Mảnh thiên thạch', killLabel: 'Pháo sáng mặt trăng', soundProfile: 'scifi' },
  { id: 'comet_glider', name: 'Sao Chổi Băng Giá', category: 'space', effectLabel: 'Đuôi sao chổi xanh', bulletLabel: 'Băng vũ trụ', killLabel: 'Mưa sao băng băng giá', soundProfile: 'santa' },
  { id: 'death_orb', name: 'Trạm Cầu Hành Tinh', category: 'space', effectLabel: 'Sóng xanh hủy diệt', bulletLabel: 'Tia xanh siêu cấp', killLabel: 'Nổ trạm vũ trụ', soundProfile: 'scifi' },
  { id: 'plasma_mech', name: 'Robot Nhện Plasma', category: 'space', effectLabel: 'Chân bước hồ quang', bulletLabel: 'Cầu plasma xanh', killLabel: 'Quá tải lò plasma', soundProfile: 'electric' },
  { id: 'solar_sail', name: 'Thuyền Buồm Mặt Trời', category: 'space', effectLabel: 'Ánh nắng vàng rực', bulletLabel: 'Tia quang tử', killLabel: 'Bùng phát bão mặt trời', soundProfile: 'scifi' },

  // Cổ Trang & Thần Thoại (10)
  { id: 'pirate_ship', name: 'Thuyền Hải Tặc', category: 'mythic', effectLabel: 'Bọt sóng biển trắng', bulletLabel: 'Đạn đại bác đen', killLabel: 'Đắm tàu & kho báu vàng', soundProfile: 'tank' },
  { id: 'viking_drakkar', name: 'Chiến Thuyền Viking', category: 'mythic', effectLabel: 'Sóng băng Bắc Âu', bulletLabel: 'Rìu chiến bay', killLabel: 'Cuồng nộ Valhalla', soundProfile: 'tank' },
  { id: 'magic_carpet', name: 'Thảm Bay Thần Kỳ', category: 'mythic', effectLabel: 'Bụi phép màu tím vàng', bulletLabel: 'Đèn thần phát sáng', killLabel: 'Phép thuật Nghìn Lẻ Một Đêm', soundProfile: 'scifi' },
  { id: 'witch_broom', name: 'Chổi Phù Thủy', category: 'mythic', effectLabel: 'Sao phép thuật tím', bulletLabel: 'Thuốc độc xanh', killLabel: 'Nổ vạc phép Halloween', soundProfile: 'scifi' },
  { id: 'pharaoh_chariot', name: 'Chiến Xa Ai Cập', category: 'mythic', effectLabel: 'Cát vàng kim tự tháp', bulletLabel: 'Đĩa mặt trời Ra', killLabel: 'Lời nguyền Pharaoh', soundProfile: 'tank' },
  { id: 'samurai_kabuto', name: 'Chiến Giáp Samurai', category: 'mythic', effectLabel: 'Cánh hoa anh đào bay', bulletLabel: 'Kiếm khí đỏ', killLabel: 'Trảm phong hoa anh đào', soundProfile: 'kart' },
  { id: 'jade_dragon_boat', name: 'Thuyền Rồng Ngọc Bích', category: 'mythic', effectLabel: 'Sóng ngọc bích lấp lánh', bulletLabel: 'Ngọc rồng xanh', killLabel: 'Pháo hoa lễ hội rồng', soundProfile: 'kart' },
  { id: 'ninja_shuriken', name: 'Phi Tiêu Ninja', category: 'mythic', effectLabel: 'Khói ẩn thân đen trắng', bulletLabel: 'Phi tiêu Shuriken', killLabel: 'Bom khói nhẫn giả', soundProfile: 'f1' },
  { id: 'anubis_jackal', name: 'Thần Anubis', category: 'mythic', effectLabel: 'Hào quang hắc ám vàng', bulletLabel: 'Ankh vàng linh thiêng', killLabel: 'Cổng âm phủ mở ra', soundProfile: 'scifi' },
  { id: 'sun_wukong', name: 'Cân Đẩu Vân', category: 'mythic', effectLabel: 'Mây trắng thần tiên', bulletLabel: 'Gậy Như Ý vàng', killLabel: '72 phép biến hóa vàng', soundProfile: 'kart' },

  // Ẩm Thực Vui Nhộn (10)
  { id: 'pizza_slice', name: 'Miếng Pizza Phô Mai', category: 'food', effectLabel: 'Vệt phô mai kéo sợi', bulletLabel: 'Xúc xích Pepperoni', killLabel: 'Nổ phô mai béo ngậy', soundProfile: 'kart' },
  { id: 'giant_burger', name: 'Bánh Burger Khổng Lồ', category: 'food', effectLabel: 'Vừng rang & sốt cà', bulletLabel: 'Thịt viên nướng', killLabel: 'Tiệc Burger tung tóe', soundProfile: 'kart' },
  { id: 'boba_tea', name: 'Ly Trà Sữa Trân Châu', category: 'food', effectLabel: 'Hạt trân châu đen nảy', bulletLabel: 'Viên trân châu dẻo', killLabel: 'Nổ bọt trà sữa ngọt', soundProfile: 'kart' },
  { id: 'sushi_roll', name: 'Cuộn Sushi Cá Hồi', category: 'food', effectLabel: 'Hạt cơm trắng rơi', bulletLabel: 'Miếng cá hồi tươi', killLabel: 'Văng rong biển & Wasabi', soundProfile: 'kart' },
  { id: 'glazed_donut', name: 'Bánh Donut Dâu', category: 'food', effectLabel: 'Cốm kẹo bảy màu', bulletLabel: 'Viên kẹo cốm', killLabel: 'Mưa cốm ngọt ngào', soundProfile: 'kart' },
  { id: 'chili_pepper', name: 'Ớt Đỏ Siêu Cay', category: 'food', effectLabel: 'Khói cay xé lưỡi', bulletLabel: 'Hạt ớt rực lửa', killLabel: 'Cay xé trời bùng cháy', soundProfile: 'supercar' },
  { id: 'ice_cream', name: 'Kem Ốc Quế Mát Lạnh', category: 'food', effectLabel: 'Vụn kem dâu vani', bulletLabel: 'Viên kem lạnh', killLabel: 'Đông cứng kem cầu vồng', soundProfile: 'santa' },
  { id: 'watermelon', name: 'Dưa Hấu Mùa Hè', category: 'food', effectLabel: 'Nước ép đỏ tươi', bulletLabel: 'Hạt dưa hấu đen', killLabel: 'Vỡ dưa hấu giải nhiệt', soundProfile: 'kart' },
  { id: 'ramen_bowl', name: 'Tô Mì Ramen Nóng', category: 'food', effectLabel: 'Hơi nước thơm lừng', bulletLabel: 'Chả cá Naruto xoắn', killLabel: 'Sôi sục nước dùng mì', soundProfile: 'kart' },
  { id: 'golden_croissant', name: 'Bánh Sừng Bò Vàng', category: 'food', effectLabel: 'Vụn bánh giòn rụm', bulletLabel: 'Viên bơ vàng', killLabel: 'Bùng nổ tiệm bánh Pháp', soundProfile: 'kart' },

  // Công Trình & Biển Khơi (10)
  { id: 'bulldozer', name: 'Xe Ủi Đất Khổng Lồ', category: 'machine', effectLabel: 'Vết xích cày đất', bulletLabel: 'Khối bê tông', killLabel: 'San phẳng công trình', soundProfile: 'tank' },
  { id: 'yellow_submarine', name: 'Tàu Ngầm Vàng', category: 'machine', effectLabel: 'Bong bóng chân vịt', bulletLabel: 'Ngư lôi xanh', killLabel: 'Thủy lôi nổ tung bọt', soundProfile: 'tank' },
  { id: 'hovercraft', name: 'Tàu Đệm Khí', category: 'machine', effectLabel: 'Luồng gió đệm khí', bulletLabel: 'Đạn khí nén', killLabel: 'Sóng xung kích cánh quạt', soundProfile: 'jet' },
  { id: 'hot_balloon', name: 'Khinh Khí Cầu', category: 'machine', effectLabel: 'Lửa đốt khí cầu ấm', bulletLabel: 'Bao cát thả rơi', killLabel: 'Pháo hoa lễ hội bay', soundProfile: 'santa' },
  { id: 'steam_roller', name: 'Xe Lu Mặt Đường', category: 'machine', effectLabel: 'Vệt nhựa đường phẳng', bulletLabel: 'Trống thép nặng', killLabel: 'Nghiền nát mặt đường', soundProfile: 'tank' },
  { id: 'fire_truck', name: 'Xe Cứu Hỏa', category: 'machine', effectLabel: 'Tia nước áp lực cao', bulletLabel: 'Cầu nước xanh', killLabel: 'Vòi rồng phun nước mạnh', soundProfile: 'supercar' },
  { id: 'ambulance_van', name: 'Xe Cấp Cứu 115', category: 'machine', effectLabel: 'Đèn chớp cứu thương', bulletLabel: 'Viên thuốc chữ thập', killLabel: 'Chớp xanh đỏ khẩn cấp', soundProfile: 'supercar' },
  { id: 'excavator_crane', name: 'Xe Máy Xúc', category: 'machine', effectLabel: 'Đất đá công trường', bulletLabel: 'Gầu sắt nặng', killLabel: 'Đổ sập giàn giáo', soundProfile: 'tank' },
  { id: 'jet_ski', name: 'Mô Tô Nước', category: 'machine', effectLabel: 'Sóng rẽ nước trắng', bulletLabel: 'Bong bóng tốc độ', killLabel: 'Cột nước biển tung trời', soundProfile: 'f1' },
  { id: 'zeppelin_air', name: 'Khí Cầu Zeppelin', category: 'machine', effectLabel: 'Khói động cơ tầng mây', bulletLabel: 'Bom khí cầu bạc', killLabel: 'Nổ khinh khí cầu bạc', soundProfile: 'jet' },
];

export type PowerUpType =
  | 'LASER'
  | 'TRIPLE'
  | 'MISSILE'
  | 'GATLING'
  | 'SHIELD'
  | 'MINE'
  | 'PHASE_BOMB'
  | 'SPEED'
  | 'EMP'
  | 'TELEPORT'
  | 'OVERDRIVE';

export interface WallRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MazePoint {
  x: number;
  y: number;
}

export type MazeThemeId =
  | 'classic'
  | 'desert'
  | 'swamp'
  | 'ice'
  | 'factory'
  | 'cyberpunk'
  | 'volcano'
  | 'the_night'
  | 'canyon'
  | 'throne'
  | 'tribute';
export type MazeThemeSelection = 'random' | MazeThemeId;
export type TerrainZoneKind = 'sand' | 'water' | 'ice' | 'boost' | 'lava' | 'wind';

export const MAZE_THEME_OPTIONS: Array<{ id: MazeThemeSelection; label: string }> = [
  { id: 'random', label: 'Ngẫu nhiên (15% hiếm)' },
  { id: 'classic', label: 'Cơ bản' },
  { id: 'volcano', label: 'Núi lửa' },
  { id: 'the_night', label: 'The Night (0.1%)' },
  { id: 'canyon', label: 'Hẻm núi gió' },
  { id: 'desert', label: 'Sa mạc' },
  { id: 'swamp', label: 'Đầm lầy' },
  { id: 'ice', label: 'Băng tuyết' },
  { id: 'factory', label: 'Trạm năng lượng' },
  { id: 'cyberpunk', label: 'Cyberpunk' },
  { id: 'throne', label: 'Ngai vàng (CÂN HẾT)' },
];

export interface TerrainZone {
  kind: TerrainZoneKind;
  x: number;
  y: number;
  w: number;
  h: number;
  radius?: number;
  flowAngle?: number;
}

export type RoyaleDimension = '2d' | '3d';

export interface MazeData {
  cols: number;
  rows: number;
  cellSize: number;
  wallThickness: number;
  width: number;
  height: number;
  hWalls: boolean[][];
  vWalls: boolean[][];
  walls: WallRect[];
  polygonBoundary?: MazePoint[];
  theme?: MazeThemeId;
  zones?: TerrainZone[];
  bushes?: WallRect[];
  is3d?: boolean;
  heightGrid?: number[][];
}

export interface TankState {
  id: string;
  name: string;
  color: TankColorId;
  team?: TeamId;
  avatarId?: AvatarId;
  skinId?: TankSkinId;
  x: number;
  y: number;
  angle: number;
  vx: number;
  vy: number;
  alive: boolean;
  respawnTimer?: number;
  score: number;
  isBot: boolean;
  botDifficulty: 'normal' | 'hard';
  activePowerUp: PowerUpType | null;
  powerUpAmmo: number;
  hasShield: boolean;
  maxBullets: number;
  cooldown: number;
  recoil: number;
  invulnerableTimer: number;
  speedTimer?: number;
  sandSink?: number;
  onThrone?: boolean;
  roundKills?: number;
  disabled?: boolean;
  z?: number;
  cameraYaw?: number;
  cameraPitch?: number;
}

export type BulletKind = 'standard' | 'triple' | 'gatling' | 'missile' | 'mine' | 'phase_bomb';

export interface BulletState {
  id: string;
  ownerId: string;
  color: TankColorId;
  kind: BulletKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  ttl: number;
  maxTtl: number;
  bounces: number;
  selfGrace: number;
  targetId?: string | null;
  superheated?: boolean;
  z?: number;
  vz?: number;
}

export interface PowerUpItem {
  id: string;
  type: PowerUpType;
  x: number;
  y: number;
  bobPhase: number;
}

export interface ClientInputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  fire: boolean;
  joyX?: number;
  joyY?: number;
  aimDeltaX?: number;
  aimDeltaY?: number;
}

export type GameEventType =
  | 'shot'
  | 'bounce'
  | 'explosion'
  | 'laser'
  | 'pickup'
  | 'shield_break'
  | 'capture'
  | 'round_end'
  | 'match_end'
  | 'shot3d';

export interface LaserSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface GameEvent {
  id: string;
  type: GameEventType;
  x: number;
  y: number;
  angle?: number;
  color?: TankColorId;
  skinId?: TankSkinId;
  killerSkinId?: TankSkinId;
  powerUp?: PowerUpType;
  message?: string;
  winnerId?: string | null;
  winnerName?: string | null;
  segments?: LaserSegment[];
  z?: number;
  x2?: number;
  y2?: number;
  z2?: number;
  blockedBy?: 'terrain' | 'wall' | 'tank' | 'bounds';
  hitTankId?: string | null;
}

export type MatchPhase = 'WAITING' | 'PLAYING' | 'ROUND_END' | 'MATCH_END';

export interface MatchConfig {
  targetScore: number;
  powerUpsEnabled: boolean;
  friendlyFire: boolean;
  mazeScale: 'compact' | 'standard' | 'large';
  gameMode?: GameModeId;
  mapTheme?: MazeThemeSelection;
  mode?: RoyaleDimension;
}

export interface ControlZoneState {
  x: number;
  y: number;
  radius: number;
  ownerId: string | null;
  ownerColor: TankColorId | null;
  capturingId: string | null;
  capturingColor: TankColorId | null;
  progress: number;
  contested: boolean;
  tickAccumulator: number;
}

export interface FlagState {
  team: TeamId;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  carrierId: string | null;
  atHome: boolean;
  returnTimer: number;
}

export interface GameWorldState {
  tick: number;
  phase: MatchPhase;
  phaseTimer: number;
  roundNumber: number;
  gameMode: GameModeId;
  config: MatchConfig;
  maze: MazeData;
  tanks: TankState[];
  bullets: BulletState[];
  powerUps: PowerUpItem[];
  powerUpSpawnTimer: number;
  teamScores?: { red: number; blue: number };
  controlZone?: ControlZoneState;
  flags?: FlagState[];
  roundWinnerId: string | null;
  roundWinnerName: string | null;
  matchWinnerId: string | null;
  matchWinnerName: string | null;
  throneTankId?: string | null;
  pendingThroneTankId?: string | null;
}

export type ConnectionRole = 'player' | 'display';

export interface RoomPlayerInfo {
  id: string;
  name: string;
  color: TankColorId;
  team?: TeamId;
  avatarId?: AvatarId;
  skinId?: TankSkinId;
  role?: ConnectionRole;
  isHost: boolean;
  isBot: boolean;
  connected: boolean;
}

export interface RoomSummary {
  id: string;
  code: string;
  name: string;
  hostName: string;
  gameMode: GameModeId;
  playerCount: number;
  maxPlayers: number;
  phase: MatchPhase;
  targetScore: number;
  mazeScale?: MatchConfig['mazeScale'];
  mapTheme?: MazeThemeSelection;
  players: RoomPlayerInfo[];
  sourceUrl?: string;
  isExternalPeer?: boolean;
  isRoyale?: boolean;
  mode?: RoyaleDimension;
  displayConnected?: boolean;
  royaleDisplayClosesAt?: number | null;
}

export interface NetworkInterfaceInfo {
  name: string;
  address: string;
  url: string;
  isHotspotLikely: boolean;
}

export interface LocalDiscoveryPeer {
  instanceId: string;
  hostname: string;
  url: string;
  rooms: RoomSummary[];
  lastSeen: number;
}

export interface NetworkInfoResponse {
  instanceId: string;
  hostname: string;
  port: number;
  urls: NetworkInterfaceInfo[];
  discoveredPeers: LocalDiscoveryPeer[];
}

export type ClientMessage =
  | { type: 'rooms:subscribe' }
  | {
      type: 'room:create';
      roomName: string;
      playerName: string;
      avatarId?: AvatarId;
      skinId?: TankSkinId;
      config: MatchConfig;
    }
  | {
      type: 'room:join';
      roomCode: string;
      playerName: string;
      avatarId?: AvatarId;
      skinId?: TankSkinId;
    }
  | { type: 'room:leave' }
  | { type: 'room:add_bot'; team?: TeamId }
  | { type: 'room:remove_bot'; botId: string }
  | { type: 'room:set_team'; team: TeamId; targetPlayerId?: string }
  | {
      type: 'room:update_profile';
      playerName: string;
      avatarId?: AvatarId;
      skinId?: TankSkinId;
    }
  | { type: 'room:update_config'; config: MatchConfig }
  | { type: 'room:start' }
  | { type: 'room:rematch' }
  | { type: 'input:update'; input: ClientInputState; seq: number }
  | { type: 'ping'; ts: number }
  | { type: 'royale:create_display'; mode?: RoyaleDimension }
  | { type: 'royale:display_reconnect'; token: string; roomCode?: string }
  | {
      type: 'royale:join';
      roomCode: string;
      playerName: string;
      avatarId?: AvatarId;
      skinId?: TankSkinId;
      playerToken?: string;
    }
  | { type: 'royale:become_display' }
  | { type: 'royale:kick'; targetPlayerId: string };

export type ServerMessage =
  | { type: 'welcome'; clientId: string; instanceId: string }
  | { type: 'rooms:list'; rooms: RoomSummary[]; peers: LocalDiscoveryPeer[] }
  | { type: 'room:joined'; room: RoomSummary; playerId: string; world: GameWorldState }
  | { type: 'room:updated'; room: RoomSummary }
  | { type: 'room:redirect'; url: string; code: string }
  | { type: 'room:left' }
  | { type: 'room:error'; message: string }
  | {
      type: 'world:snapshot';
      serverTime: number;
      lastProcessedSeq?: Record<string, number>;
      world: Omit<GameWorldState, 'maze'> & { maze?: MazeData };
      events: GameEvent[];
    }
  | { type: 'pong'; ts: number }
  | {
      type: 'royale:display_joined';
      room: RoomSummary;
      displayToken: string;
      world: GameWorldState;
    }
  | {
      type: 'royale:player_joined';
      room: RoomSummary;
      playerId: string;
      playerToken: string;
      world: GameWorldState;
    }
  | {
      type: 'royale:switched_to_display';
      room: RoomSummary;
      displayToken: string;
      world: GameWorldState;
    }
  | { type: 'royale:kicked'; message: string }
  | { type: 'royale:room_closed'; message: string };
