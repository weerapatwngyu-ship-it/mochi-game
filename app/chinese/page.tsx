import LangPage, { langMetadata } from "@/components/LangPage";

export const metadata = langMetadata("chinese");

export default function Page() {
  return <LangPage lang="chinese" />;
}
