import type { Metadata } from "next";
import { DesignLab } from "../../_lab/DesignLab";

export const metadata: Metadata = { title: "Design Lab" };

export default function Page() {
  return <DesignLab />;
}
