import type { Metadata } from "next";
import { Cheatsheets } from "../../_lab/Cheatsheets";

export const metadata: Metadata = { title: "Cheatsheets" };

export default function Page() {
  return <Cheatsheets />;
}
