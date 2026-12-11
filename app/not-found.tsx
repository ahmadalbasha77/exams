import { Octagram } from "@/components/octagram";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-5 py-10 text-center">
      <Octagram size={48} className="text-line" />
      <h1 className="mt-4 font-naskh text-2xl font-bold text-ink">الصفحة غير موجودة</h1>
      <p className="mt-2 text-sm text-muted">تأكد من الرابط، أو اطلب الرابط الصحيح من المعلم.</p>
    </main>
  );
}
