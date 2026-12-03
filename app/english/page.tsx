import LangPage, { langMetadata } from "@/components/LangPage";

export const metadata = langMetadata("english");

export default function Page() {
  return <LangPage lang="english" />;
}
