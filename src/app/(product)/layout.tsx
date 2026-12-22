import type { ReactNode } from "react";
import { ProductRoot } from "@/components/product/product-root.tsx";

export default function ProductLayout({ children }: { children: ReactNode }) {
  return <ProductRoot>{children}</ProductRoot>;
}
