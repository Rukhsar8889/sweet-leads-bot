"use client";

import { useRouter } from "next/navigation";
import { SpotlightNavbar, type NavItem } from "@/components/ui/spotlight-navbar";

const NAV_ITEMS: NavItem[] = [
  { label: "Home", href: "#home" },
  { label: "About", href: "#about" },
  { label: "Contact", href: "#contact" },
  { label: "FAQs", href: "#faqs" },
  { label: "Start Chat With Agent", href: "/chat-with-bot" },
];

export function Header() {
  const router = useRouter();

  const handleItemClick = (item: NavItem) => {
    if (item.href.startsWith("#")) {
      document.querySelector(item.href)?.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      router.push(item.href);
    }
  };

  return (
    <header className="absolute inset-x-0 top-0 z-50">
      <SpotlightNavbar items={NAV_ITEMS} onItemClick={handleItemClick} className="pt-6" />
    </header>
  );
}

export default Header;
