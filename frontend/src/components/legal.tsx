"use client";

/** /privacy and /terms: bilingual App Store legal pages on coastal paper. */
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useLanguage, type Lang } from "@/lib/i18n";
import { LangSwitch } from "./ui";

type Doc = { title: string; intro: string; sections: Array<{ h: string; p: string[] }> };

const DOCS: Record<"privacy" | "terms", Record<Lang, Doc>> = {
  privacy: {
    vi: {
      title: "Chính sách quyền riêng tư",
      intro: "PulseFlow chỉ thu thập những gì cần để giữ nhịp làm việc và uống nước của bạn đồng bộ giữa các thiết bị. Không hơn.",
      sections: [
        {
          h: "Chúng tôi thu thập gì",
          p: [
            "Email (và tên hiển thị) để bạn đăng nhập tài khoản. Nếu đăng nhập bằng Google hoặc Facebook, chúng tôi chỉ nhận email và tên công khai.",
            "Nhật ký bạn tự ghi: lượt uống nước, caffeine, đường, nghỉ mắt, phiên tập trung và việc trong ngày, cùng cài đặt và tiến trình của Otti — để đồng bộ giữa các thiết bị.",
            "Khi dùng thử ở chế độ Khách, dữ liệu gắn với một phiên ẩn danh và tự dọn sau một thời gian không dùng.",
          ],
        },
        {
          h: "Chúng tôi không làm gì",
          p: [
            "Chúng tôi KHÔNG bao giờ bán dữ liệu của bạn, không chia sẻ cho bên quảng cáo và không chạy quảng cáo xâm phạm quyền riêng tư.",
            "Không theo dõi bạn ngoài ứng dụng và không dùng dữ liệu sức khỏe của bạn để lập hồ sơ quảng cáo.",
          ],
        },
        {
          h: "Quyền của bạn: xuất và xóa dữ liệu",
          p: [
            "Xuất dữ liệu: vào Cài đặt → Tài khoản → “Tải dữ liệu cá nhân (JSON)” để tải toàn bộ dữ liệu của bạn trong một tệp.",
            "Xóa tài khoản: vào Cài đặt → Tài khoản → “Xóa tài khoản” để xóa vĩnh viễn tài khoản cùng toàn bộ dữ liệu ngay trong ứng dụng. Thao tác này không thể hoàn tác.",
          ],
        },
        {
          h: "Không phải lời khuyên y khoa",
          p: [
            "Các ước tính về nước và caffeine là công cụ hỗ trợ lối sống lành mạnh, không phải thiết bị y tế hay lời khuyên y khoa. Hãy hỏi ý kiến bác sĩ nếu bạn có bệnh lý hoặc nhu cầu đặc biệt.",
          ],
        },
      ],
    },
    en: {
      title: "Privacy Policy",
      intro: "PulseFlow collects only what it needs to keep your desk and hydration rhythm in sync across your devices. Nothing more.",
      sections: [
        {
          h: "What we collect",
          p: [
            "Your email (and display name) so you can sign in. If you sign in with Google or Facebook, we receive only your email and public name.",
            "The logs you record yourself: water, caffeine, sugar, eye breaks, focus sessions and daily tasks, plus your settings and Otti's progress, so they sync across devices.",
            "In Guest mode, data is tied to an anonymous session and is cleaned up automatically after a period of inactivity.",
          ],
        },
        {
          h: "What we never do",
          p: [
            "We NEVER sell your data, never share it with advertisers and never run invasive ads.",
            "We don't track you outside the app or use your wellness data to build advertising profiles.",
          ],
        },
        {
          h: "Your rights: export and delete",
          p: [
            "Export: open Settings → Account → “Download my data (JSON)” to download everything we hold about you in one file.",
            "Delete: open Settings → Account → “Delete account” to permanently erase your account and all its data right inside the app. This cannot be undone.",
          ],
        },
        {
          h: "Not medical advice",
          p: [
            "Hydration and caffeine estimates are lifestyle wellness tools, not a medical device or medical advice. Talk to a doctor if you have a health condition or special needs.",
          ],
        },
      ],
    },
  },
  terms: {
    vi: {
      title: "Điều khoản sử dụng",
      intro: "PulseFlow là người bạn đồng hành giữ nhịp bàn làm việc và uống nước một cách bình tĩnh — không phải thiết bị y tế, cũng không phải trò chơi thi uống nước.",
      sections: [
        {
          h: "Sứ mệnh của PulseFlow",
          p: [
            "Giúp bạn uống đủ nước, dùng caffeine có chừng mực, nghỉ mắt và tập trung theo nhịp nhẹ nhàng mỗi ngày.",
            "PulseFlow không chẩn đoán, điều trị hay phòng ngừa bất kỳ bệnh nào và không thay thế lời khuyên của chuyên gia y tế.",
          ],
        },
        {
          h: "Uống nước an toàn",
          p: [
            "Đa số người trưởng thành cần khoảng 1.500–2.500 ml nước mỗi ngày; nhu cầu thực tế thay đổi theo cơ thể, thời tiết và vận động.",
            "Tránh uống quá 1.000 ml trong một giờ và tránh uống dư nước trong ngày — uống quá nhiều có thể làm loãng điện giải (hạ natri máu). PulseFlow sẽ nhắc bạn giãn nhịp và tạm dừng thưởng khi bạn uống quá nhanh hoặc quá nhiều.",
          ],
        },
        {
          h: "Vỏ sò ảo miễn phí",
          p: [
            "Vỏ sò là phần thưởng ảo miễn phí trong ứng dụng, không có giá trị tiền thật, không thể mua bằng tiền, đổi ra tiền hay dùng để cá cược.",
          ],
        },
        {
          h: "Tài khoản và quyền của bạn",
          p: [
            "Bạn chịu trách nhiệm giữ an toàn thông tin đăng nhập của mình và sử dụng ứng dụng đúng mục đích.",
            "Bạn có thể xuất toàn bộ dữ liệu hoặc xóa vĩnh viễn tài khoản bất cứ lúc nào trong phần Cài đặt. Xem thêm tại Chính sách quyền riêng tư.",
          ],
        },
      ],
    },
    en: {
      title: "Terms of Use",
      intro: "PulseFlow is a calm desk rhythm and hydration companion — not a medical device and not a competitive drinking game.",
      sections: [
        {
          h: "Our mission",
          p: [
            "Help you drink enough water, keep caffeine in check, rest your eyes and focus in a gentle daily rhythm.",
            "PulseFlow does not diagnose, treat or prevent any condition and does not replace advice from a healthcare professional.",
          ],
        },
        {
          h: "Safe hydration",
          p: [
            "Most adults need roughly 1,500–2,500 ml of water a day; your actual needs vary with your body, the weather and activity.",
            "Avoid drinking more than 1,000 ml in an hour and avoid overhydrating over the day — too much water can dilute electrolytes (hyponatremia). PulseFlow nudges you to slow down and pauses rewards when you drink too fast or too much.",
          ],
        },
        {
          h: "Free virtual shells",
          p: [
            "Shells are free virtual rewards inside the app. They have no real-money value and cannot be bought, cashed out or used for gambling.",
          ],
        },
        {
          h: "Your account and rights",
          p: [
            "You're responsible for keeping your sign-in details safe and using the app as intended.",
            "You can export all your data or permanently delete your account at any time from Settings. See the Privacy Policy for details.",
          ],
        },
      ],
    },
  },
};

export function LegalPage({ doc }: { doc: "privacy" | "terms" }) {
  const { lang } = useLanguage();
  const d = DOCS[doc][lang];
  const isVi = lang === "vi";
  return (
    <main className="min-h-dvh overflow-x-hidden bg-paper">
      <div className="mx-auto max-w-2xl px-5 py-6 sm:py-10">
        <nav className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Link href="/" className="flex items-center gap-1 font-medium text-ink-2 hover:text-ink">
              <ArrowLeft size={15} /> {isVi ? "Trang chủ" : "Home"}
            </Link>
            <Link href="/app" className="font-medium text-teal-ink hover:underline">
              {isVi ? "Mở ứng dụng" : "Open the app"}
            </Link>
          </div>
          <LangSwitch />
        </nav>
        <h1 className="mt-8 font-display text-3xl font-semibold text-ink">{d.title}</h1>
        <p className="mt-3 leading-relaxed text-ink-2">{d.intro}</p>
        {d.sections.map((s) => (
          <section key={s.h} className="mt-7">
            <h2 className="font-display text-lg font-semibold text-ink">{s.h}</h2>
            {s.p.map((p) => (
              <p key={p} className="mt-2 text-[15px] leading-relaxed text-ink-2">{p}</p>
            ))}
          </section>
        ))}
        <footer className="mt-10 flex flex-wrap gap-x-3 gap-y-1 border-t border-line pt-5 text-xs text-muted">
          <Link href={doc === "privacy" ? "/terms" : "/privacy"} className="hover:text-ink hover:underline">
            {DOCS[doc === "privacy" ? "terms" : "privacy"][lang].title}
          </Link>
          <span aria-hidden>·</span>
          <span>PulseFlow</span>
        </footer>
      </div>
    </main>
  );
}
