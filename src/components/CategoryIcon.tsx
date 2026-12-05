import { Smartphone, Zap, Wifi, Tv, Wallet, Car, type LucideProps } from "lucide-react";
import type { CategoryId } from "@/lib/providers";

const ICONS: Record<CategoryId, React.ComponentType<LucideProps>> = {
  mobile: Smartphone,
  utilities: Zap,
  internet: Wifi,
  tv: Tv,
  wallet: Wallet,
  driver: Car,
};

export function CategoryIcon({ id, ...props }: { id: CategoryId } & LucideProps) {
  const Icon = ICONS[id];
  return <Icon {...props} />;
}
