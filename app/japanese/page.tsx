import LangPage, { langMetadata } from "@/components/LangPage";

export const metadata = langMetadata("japanese");

export default function Page() {
  return <LangPage lang="japanese" />;
}
