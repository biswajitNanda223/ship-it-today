import type { Metadata } from "next";
import { Practice } from "../../_lab/Practice";

export const metadata: Metadata = { title: "Practice" };

export default function Page() {
  return <Practice />;
}
