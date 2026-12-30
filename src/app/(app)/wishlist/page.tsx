import type { Metadata } from "next";
import { requireBusinessContext } from "@/modules/identity/server/context";
import { WishlistView } from "@/modules/wishlist/ui/wishlist-view";

export const metadata: Metadata = { title: "Wishlist" };

export default async function Page() {
  await requireBusinessContext();
  return <WishlistView />;
}
