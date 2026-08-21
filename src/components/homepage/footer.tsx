"use client";

import { Radar, BrainCircuit, Workflow } from "lucide-react";
import {
  FaLinkedin,
  FaFacebook,
  FaInstagram,
  FaPinterest,
  FaGlobe,
  FaGithub,
} from "react-icons/fa";
import { StaggeredGrid, type BentoItem, type FillerTile } from "@/components/ui/staggered-grid";

const SOCIAL_LINKS = [
  { label: "LinkedIn", href: "#https://www.linkedin.com/in/rukhsar-nasir/", icon: FaLinkedin },
  { label: "Facebook", href: "https://web.facebook.com/rukhsarportfolio", icon: FaFacebook },
  { label: "Instagram", href: "https://www.instagram.com/rukhsarnasr/", icon: FaInstagram },
  { label: "Pinterest", href: "https://www.pinterest.com/rukhsar327/uiux-design/", icon: FaPinterest },
  { label: "Website", href: "https://rukhsarnasir.com/",icon: FaGlobe },
  { label: "GitHub", href: "https://github.com/Rukhsar8889", icon: FaGithub },
] as const;

// The bento hover-expand group is built for 5 slots (20% width each = 100%),
// so it features the 5 most "visual" social platforms; all 7 links still
// live in the standard icon row below for full accessibility.
// Card backgrounds live in public/background/ (e.g. public/background/linkedin.jpg).
const BENTO_SOCIALS: BentoItem[] = SOCIAL_LINKS.slice(0, 5).map(({ label, icon: Icon }, i) => ({
  id: i,
  title: label,
  subtitle: "Follow us",
  description: `Sweet Leads Bot on ${label}`,
  icon: <Icon className="size-6" />,
  image: `/background/${label.toLowerCase()}.jpg`,
}));

const FILLER_TILES: FillerTile[] = [
  { icon: <Radar className="size-8" />, label: "24/7 Active", eyebrow: "Always" },
  { icon: <BrainCircuit className="size-8" />, label: "AI-Qualified", eyebrow: "Every Lead" },
  { icon: <Workflow className="size-8" />, label: "CRM-Synced", eyebrow: "Instantly" },
];

// Never rendered as real <img> sources — StaggeredGrid only uses this
// array's length to cycle filler tiles.
const FILLER_SLOTS = Array.from({ length: 7 }, (_, i) => `slot-${i}`);

export function Footer() {
  return (
    <footer className="relative isolate w-full overflow-hidden bg-[#0B0F17] pt-8">
      {/* Ambient red glow */}
      <div
        className="pointer-events-none absolute left-1/2 top-0 -z-0 h-[420px] w-[720px] -translate-x-1/2 -translate-y-1/3 rounded-full opacity-20 blur-3xl"
        style={{ background: "radial-gradient(circle, rgba(253,71,102,0.35) 0%, transparent 70%)" }}
      />

      {/* Vengeance UI Staggered Grid showcase */}
      <StaggeredGrid
        images={FILLER_SLOTS}
        bentoItems={BENTO_SOCIALS}
        centerText="SWEET LEADS"
        fillerTiles={FILLER_TILES}
        showFooter={false}
        className="relative z-10"
      />

    </footer>
  );
}

export default Footer;
