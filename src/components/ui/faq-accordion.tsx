"use client";

import React, { useState } from "react";
import { cn } from "@/lib/utils";

export interface FaqItem {
  question: string;
  answer: React.ReactNode;
}

export interface FaqAccordionProps extends React.HTMLAttributes<HTMLDivElement> {
  items?: FaqItem[];
  title?: string;
}

const DEFAULT_ITEMS: FaqItem[] = [
  { question: "What is Vengeance UI?", answer: "Vengeance UI is a high-performance, dark-mode first component library designed for the next generation of web applications." },
  { question: "Can I use it with Tailwind CSS?", answer: "Yes! All components are built on top of Tailwind CSS and highly customizable using utility classes." },
  { question: "Are the components accessible?", answer: "Accessibility is a core focus. We ensure proper ARIA attributes, keyboard navigation, and semantic HTML structure." },
  { question: "Do I need to install a heavy npm package?", answer: "No. Vengeance UI provides a CLI that lets you copy and paste only the components you need directly into your project." },
  { question: "Is it compatible with React and Next.js?", answer: "Absolutely. The library is built with React in mind and perfectly supports Next.js Server Components and client-side rendering." },
];

export function FaqAccordion({
  items = DEFAULT_ITEMS,
  title = "Vengeance UI FAQs",
  className,
  ...props
}: FaqAccordionProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const toggleItem = (index: number) => {
    setActiveIndex(activeIndex === index ? null : index);
  };

  return (
    <div className={cn("w-full max-w-3xl mx-auto py-8 relative font-sans", className)} {...props}>
      {title && (
        <h2 className="font-heading text-center font-bold text-2xl md:text-3xl mb-10 text-white">
          {title}
        </h2>
      )}

      <ul className="w-full mx-auto list-none p-0 flex flex-col gap-3">
        {items.map((item, index) => {
          const isActive = activeIndex === index;
          return (
            <li
              key={index}
              className={cn(
                "w-full relative rounded-xl border transition-all duration-300 ease-in overflow-hidden",
                isActive
                  ? "border-primary/50 bg-white/[0.04] shadow-[0_0_30px_rgba(253,71,102,0.15)]"
                  : "border-white/10 bg-white/[0.02] hover:border-white/20"
              )}
            >
              <button
                className="flex flex-row items-center justify-between w-full min-h-[64px] py-4 px-5 md:px-6 gap-4 cursor-pointer text-left outline-none"
                onClick={() => toggleItem(index)}
                aria-expanded={isActive}
              >
                <span className="flex items-center gap-4">
                  {/* Plus/Minus Icon */}
                  <span
                    className={cn(
                      "flex size-7 shrink-0 items-center justify-center rounded-full text-lg font-normal leading-none transition-colors duration-200",
                      isActive
                        ? "bg-primary/15 text-primary"
                        : "bg-white/[0.04] text-slate-500"
                    )}
                  >
                    {isActive ? "−" : "+"}
                  </span>

                  <span
                    className={cn(
                      "text-base md:text-lg transition-colors duration-200",
                      isActive ? "text-white font-semibold" : "text-slate-200 font-medium"
                    )}
                  >
                    {item.question}
                  </span>
                </span>

                {/* Chevron */}
                <span
                  className={cn(
                    "shrink-0 block w-2 h-2 border-t-[2px] border-r-[2px] transition-transform duration-200 ease-in-out",
                    isActive ? "rotate-[135deg] border-primary" : "rotate-[45deg] border-slate-500"
                  )}
                />
              </button>

              <div
                className={cn(
                  "grid transition-all duration-300 ease-in-out w-full",
                  isActive ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                )}
              >
                <div className="overflow-hidden">
                  <div className="w-full px-5 md:px-6 pb-5 pl-[3.75rem] md:pl-[4.25rem] text-sm md:text-base leading-relaxed text-slate-400">
                    {item.answer}
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default FaqAccordion;
