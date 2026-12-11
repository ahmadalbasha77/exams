import type { Metadata, Viewport } from "next";
import { Amiri, Readex_Pro } from "next/font/google";
import { repo } from "@/lib/data";
import "./globals.css";

// خط الواجهة: حديث وواضح على الموبايل
const ui = Readex_Pro({
  variable: "--font-ui",
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "600", "700"],
});

// خط العناوين والأسئلة: نسخ كلاسيكي يناسب مادة التربية الإسلامية ويعرض التشكيل بوضوح
const naskh = Amiri({
  variable: "--font-naskh-ar",
  subsets: ["arabic"],
  weight: ["400", "700"],
});

export async function generateMetadata(): Promise<Metadata> {
  const settings = await repo.getSettings();
  return { title: settings.platformName, description: "اختبارات التربية الإسلامية لطلاب التوجيهي" };
}

export const viewport: Viewport = {
  themeColor: "#13392f",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ar" dir="rtl" className={`${ui.variable} ${naskh.variable} h-full`}>
      {/* إضافات المتصفح (مثل ColorZilla) بتضيف خصائص على body، فبنتجاهل اختلافها */}
      <body className="min-h-full flex flex-col" suppressHydrationWarning>{children}</body>
    </html>
  );
}
