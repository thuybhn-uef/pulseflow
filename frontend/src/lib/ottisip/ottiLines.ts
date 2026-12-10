/**
 * Otti's speech bubble: many lines per situation, rotated so it never repeats the same sentence.
 * Pure module (no React, no `@/` imports) so `node --test` can load it.
 */
export const GLASS_ML = 250;

export type LineTier = "over" | "fastHard" | "fast" | "steady" | "goal" | "dry" | "thirsty" | "cheer";
export type LineCtx = {
  pct: number;
  effectiveMl: number;
  goalMl: number;
  lastHourMl: number;
  status: "ok" | "pacing_fast" | "overhydration_caution" | "overhydration_high";
};

/** Safety tiers always win; then pace in the last hour; then daily progress. */
export function tierOf(c: LineCtx): LineTier {
  if (c.status === "overhydration_caution" || c.status === "overhydration_high") return "over";
  if (c.status === "pacing_fast" || c.lastHourMl > 1000) return c.lastHourMl > 1500 ? "fastHard" : "fast";
  if (c.lastHourMl >= 2 * GLASS_ML) return "steady"; // 2–4 glasses this hour: fine, keep the rhythm
  if (c.pct >= 100) return "goal";
  if (c.pct < 20) return "dry";
  if (c.pct < 30) return "thirsty";
  return "cheer";
}

type Fill = { hourGlasses: string; hourMl: string; leftGlasses: string; glasses: string };
type Pool = Record<LineTier, Array<(f: Fill) => string>>;

const VI: Pool = {
  over: [
    () => "Hôm nay uống đủ lắm rồi, dừng rót nha 🛑",
    () => "Bụng Otti căng tròn rồi… nghỉ uống chút đi 🫃",
    () => "Uống dư nước cũng mệt đó, mình nghỉ nha 💤",
    () => "Đủ rồi đủ rồi! Để Otti ngâm mình thư giãn thôi 🛁",
  ],
  fastHard: [
    (f) => `Ơ kìa, ${f.hourGlasses} ly trong 1 giờ luôn! Dừng tay chút nha ✋`,
    () => "Uống dồn dập quá, thận chạy không kịp đâu 😵",
    (f) => `${f.hourMl} ml/giờ là nhiều quá rồi, nghỉ 30 phút nha ⏳`,
    () => "Otti sắp thành quả bóng nước rồi nè 🎈 Chậm lại nha!",
  ],
  fast: [
    () => "Uống chậm lại chút nha 🫧",
    (f) => `${f.hourGlasses} ly trong 1 giờ rồi, giãn ra chút nhé ⏳`,
    () => "Từ từ thôi, nước đâu có chạy mất 😄",
    () => "Nhấp từng ngụm thôi, đừng nốc nha 🥤",
    () => "Hơi nhanh rồi đó, đợi một lát rồi uống tiếp nha 🕰️",
  ],
  steady: [
    (f) => `${f.hourGlasses} ly trong giờ này, vẫn ổn nè 👍`,
    () => "Nhịp này đẹp lắm, cứ đều đều vậy nha 🌊",
    () => "Ngon! Nhưng ly sau đợi chút hãy rót nhé 😉",
    () => "Uống đều tay vậy là chuẩn bài luôn ✨",
  ],
  goal: [
    () => "Đạt mục tiêu rồi! 🎉",
    () => "Hồ đầy ắp, Otti bơi sướng quá trời 🏊",
    () => "Hôm nay bạn đỉnh thật sự! Giờ uống theo khát thôi nha 💙",
    () => "Xong nhiệm vụ! Mai mình lại cùng nhau nha 🌙",
  ],
  dry: [
    () => "Rót nước đầy hồ cho mình đi bơi nha! 💧",
    () => "Hồ khô queo, Otti ngồi buồn trên cát nè 🥺",
    (f) => `Mới ${f.glasses} ly thôi… một ly nữa cho Otti nha?`,
    () => "Ly đầu tiên là ly quan trọng nhất đó 💧",
  ],
  thirsty: [
    () => "Cho mình ngụm nước nhé? 💧",
    (f) => `Còn khoảng ${f.leftGlasses} ly nữa là đầy hồ nè`,
    () => "Râu Otti hơi khô rồi… thêm một ly nha 🥤",
    () => "Nước đang lên rồi, cố thêm chút nữa nha 🌊",
  ],
  cheer: [
    (f) => `Được ${f.glasses} ly rồi, giỏi quá! 👏`,
    (f) => `Còn ~${f.leftGlasses} ly nữa là đạt mục tiêu 💪`,
    () => "Nước mát ghê, Otti bơi vui lắm 🫧",
    () => "Nhớ uống đều trong ngày nha, đừng dồn 1 lần 😉",
    () => null as unknown as string, // sometimes Otti just swims quietly
  ],
};

const EN: Pool = {
  over: [
    () => "That's plenty for today, let's stop pouring 🛑",
    () => "My tummy is full… time for a water break 🫃",
    () => "Too much water is tiring too, let's rest 💤",
    () => "Enough, enough! I'll just soak and relax 🛁",
  ],
  fastHard: [
    (f) => `Whoa, ${f.hourGlasses} glasses in one hour! Pause a bit ✋`,
    () => "That's a lot at once, your kidneys can't keep up 😵",
    (f) => `${f.hourMl} ml/hr is too much, rest 30 minutes ⏳`,
    () => "I'm turning into a water balloon 🎈 Slow down!",
  ],
  fast: [
    () => "Slow down a little 🫧",
    (f) => `${f.hourGlasses} glasses this hour, let's space them out ⏳`,
    () => "Easy now, the water isn't going anywhere 😄",
    () => "Little sips, no chugging 🥤",
    () => "A bit fast, wait a while before the next one 🕰️",
  ],
  steady: [
    (f) => `${f.hourGlasses} glasses this hour, that's fine 👍`,
    () => "Lovely rhythm, keep it steady 🌊",
    () => "Nice! Give the next glass a little time 😉",
    () => "Nice and even, that's the way ✨",
  ],
  goal: [
    () => "Goal reached! 🎉",
    () => "Full pool, best swim ever 🏊",
    () => "You nailed today! Now just drink when thirsty 💙",
    () => "Mission done! See you tomorrow 🌙",
  ],
  dry: [
    () => "Pour water to fill my pool so I can swim! 💧",
    () => "The pool is dry, I'm sitting sadly on the sand 🥺",
    (f) => `Only ${f.glasses} glasses so far… one more for me?`,
    () => "The first glass matters most 💧",
  ],
  thirsty: [
    () => "A sip, please? 💧",
    (f) => `About ${f.leftGlasses} more glasses to fill the pool`,
    () => "My whiskers feel dry… one more glass 🥤",
    () => "The water's rising, keep going 🌊",
  ],
  cheer: [
    (f) => `${f.glasses} glasses already, great job! 👏`,
    (f) => `~${f.leftGlasses} glasses to go 💪`,
    () => "The water feels great, swimming is fun 🫧",
    () => "Spread your drinks through the day 😉",
    () => null as unknown as string,
  ],
};

const num = (n: number, lang: "vi" | "en") => (Math.round(n * 10) / 10).toLocaleString(lang === "vi" ? "vi-VN" : "en-US");

/** `seed` changes after every drink and every ~15 s, so the bubble rotates instead of repeating. */
export function ottiLine(c: LineCtx, lang: "vi" | "en", seed: number): string | null {
  const pool = (lang === "vi" ? VI : EN)[tierOf(c)];
  const f: Fill = {
    hourGlasses: num(c.lastHourMl / GLASS_ML, lang),
    hourMl: Math.round(c.lastHourMl).toLocaleString(lang === "vi" ? "vi-VN" : "en-US"),
    leftGlasses: String(Math.max(1, Math.ceil((c.goalMl - c.effectiveMl) / GLASS_ML))),
    glasses: num(c.effectiveMl / GLASS_ML, lang),
  };
  const i = ((Math.floor(seed) % pool.length) + pool.length) % pool.length;
  return pool[i](f) ?? null;
}
