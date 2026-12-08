/** Companion catalog: species, habitats, mates, behaviour pills, display moods (bilingual copy). */
import type { AccessoryId, CompanionSpecies, CompanionViewModel, HabitatId, OttiMood } from "@/lib/types";
import type { Aquarium3DAction } from "../scene3d/Aquarium3D";

/** UI-only moods: `resting` during an eye/stretch break, `focusing` during deep work, `thirsty` when the glass is low. */
export type OttiDisplayMood = OttiMood | "resting" | "focusing" | "thirsty";

export const FALLBACK_COMPANION: CompanionViewModel = {
  name: "Otti",
  species: "sea_otter",
  mood: "chill",
  level: 1,
  xp: 0,
  nextLevelXp: 40,
  shells: 20,
  equippedAccessory: "none",
  unlockedAccessories: ["none"],
  accessories: [],
  speechBubble: "",
};

/* ---------------- V8 catalog: 5 companions + 5 habitats ---------------- */

type Bi = { vi: string; en: string };
export const SPECIES_ORDER: CompanionSpecies[] = ["sea_otter", "capybara", "axolotl", "seal", "penguin"];
export const SPECIES_INFO: Record<CompanionSpecies, { name: string; kind: Bi; tagline: Bi; cost: number }> = {
  sea_otter: { name: "Otti", kind: { vi: "Rái cá biển", en: "Sea otter" }, tagline: { vi: "Mê lặn ngụp · khăn thủy thủ xanh ngọc, mặt sò vàng", en: "Playful diver · teal sailor neckerchief & gold scallop" }, cost: 0 },
  capybara: { name: "Capi", kind: { vi: "Chuột lang nước", en: "Capybara" }, tagline: { vi: "Chill suối nóng · khăn tắm Onsen, quả yuzu, khăn cổ xanh lá", en: "Zen onsen · towel & yuzu hat, sage neck wrap" }, cost: 45 },
  axolotl: { name: "Loti", kind: { vi: "Kỳ nhông nước hồng", en: "Axolotl" }, tagline: { vi: "Cười tươi · vương miện sao biển, chuỗi ngọc trai", en: "Big smile · starfish tiara & pearl necklace" }, cost: 60 },
  seal: { name: "Mochi", kind: { vi: "Hải cẩu tròn", en: "Baby seal" }, tagline: { vi: "Tròn ủm · mũ len xanh pom-pom, khăn len sọc", en: "Round & rosy · pom-pom beanie & striped scarf" }, cost: 75 },
  penguin: { name: "Pino", kind: { vi: "Chim cánh cụt nhỏ", en: "Baby penguin" }, tagline: { vi: "Lạch bạch · nơ đỏ, mũ nồi thủy thủ mỏ neo vàng", en: "Waddly · crimson bow tie & anchor sailor beret" }, cost: 90 },
};
export const HABITAT_ORDER: HabitatId[] = ["sunlit_cove", "onsen_bamboo", "coral_reef", "koi_pond", "aurora_lagoon"];
export const HABITAT_INFO: Record<HabitatId, { name: Bi; tagline: Bi; cost: number }> = {
  sunlit_cove: { name: { vi: "Vịnh nắng trong", en: "Sunlit Cove" }, tagline: { vi: "Rong biển, cá hề, cát vàng", en: "Kelp, clownfish, golden sand" }, cost: 0 },
  onsen_bamboo: { name: { vi: "Suối nóng Onsen", en: "Bamboo Onsen" }, tagline: { vi: "Hơi ấm, tre xanh, quýt nổi", en: "Steam, bamboo, floating yuzu" }, cost: 50 },
  coral_reef: { name: { vi: "Rạn san hô", en: "Coral Reef" }, tagline: { vi: "San hô rực rỡ, cá đuôi xanh", en: "Bright corals & blue tangs" }, cost: 65 },
  koi_pond: { name: { vi: "Hồ sen cá Koi", en: "Koi Lotus Pond" }, tagline: { vi: "Lá sen, hoa sen, cá Koi", en: "Lily pads, lotus & koi" }, cost: 80 },
  aurora_lagoon: { name: { vi: "Đầm cực quang", en: "Aurora Lagoon" }, tagline: { vi: "Sao đêm, cực quang, bọt phát sáng", en: "Stars, aurora & glowing bubbles" }, cost: 100 },
};
export const speciesName = (s?: CompanionSpecies) => SPECIES_INFO[s ?? "sea_otter"]?.name ?? "Otti";

/** V11 one-tap behaviours, shared by the tank & the Dream World HUD (labels stay short so 390px phones wrap cleanly). */
export const BEHAVIOR_ACTIONS: Array<{ id: Aquarium3DAction; icon: string; vi: string; en: string }> = [
  { id: "pet", icon: "🤲", vi: "Vuốt ve", en: "Pet" },
  { id: "glide", icon: "🌊", vi: "Lượn sóng", en: "Glide" },
  { id: "backstroke", icon: "🐚", vi: "Bơi ngửa", en: "Float" },
  { id: "shore", icon: "🏖️", vi: "Lên bờ cát", en: "Shore" },
  { id: "dock", icon: "🤸", vi: "Nhảy cầu", en: "Dock jump" },
];
/** V11 companion mates (§8.1) — static fallback when the BFF sends no `pairCatalog`. */
export const PAIR_INFO: Record<CompanionSpecies, { mate: string; cost: number }> = {
  sea_otter: { mate: "Mây", cost: 50 },
  capybara: { mate: "Mít", cost: 55 },
  axolotl: { mate: "Bông", cost: 65 },
  seal: { mate: "Kem", cost: 75 },
  penguin: { mate: "Bi", cost: 85 },
};

export const ACCESSORY_ORDER: Array<{ id: AccessoryId; cost: number }> = [
  { id: "none", cost: 0 },
  { id: "sunglasses", cost: 15 },
  { id: "headphones", cost: 25 },
  { id: "bucket_hat", cost: 35 },
  { id: "leaf_crown", cost: 50 },
  { id: "boba_float", cost: 70 },
];
