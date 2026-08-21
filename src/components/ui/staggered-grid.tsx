'use client'
import React, { useEffect, useRef, useState, useId } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import imagesLoaded from 'imagesloaded'
import { cn } from '@/lib/utils'
import { FaGithub, FaSlack, FaTwitter } from 'react-icons/fa'

gsap.registerPlugin(ScrollTrigger)

export interface BentoItem {
    id: number | string
    title: string
    subtitle: string
    description: string
    icon: React.ReactNode
    content?: React.ReactNode
    image?: string
}

export interface FillerTile {
    icon: React.ReactNode
    label: string
    eyebrow?: string
}

const DEFAULT_FILLER_TILES: FillerTile[] = [
    { icon: <FaGithub className="w-8 h-8" />, label: "Github", eyebrow: "Build with" },
    { icon: <FaSlack className="w-8 h-8" />, label: "Slack", eyebrow: "Build with" },
    { icon: <FaTwitter className="w-8 h-8" />, label: "Twitter", eyebrow: "Build with" },
]

export interface StaggeredGridProps {
    images: string[]
    bentoItems: BentoItem[]
    centerText?: string
    /** Small icon+label cards cycled across the filler grid slots.
     * Defaults to the original Github/Slack/Twitter demo tiles, unchanged
     * from before this prop existed. */
    fillerTiles?: FillerTile[]
    credits?: {
        madeBy: { text: string; href: string }
        moreDemos: { text: string; href: string }
    }
    className?: string
    showFooter?: boolean
    scroller?: string | Element | Window | null
}

export function StaggeredGrid({
    images,
    bentoItems,
    centerText = "Halcyon",
    fillerTiles = DEFAULT_FILLER_TILES,
    credits = {
        madeBy: { text: "@codrops", href: "https://x.com/codrops" },
        moreDemos: { text: "More demos", href: "https://tympanus.net/codrops/demos" }
    },
    className,
    showFooter = true,
    scroller
}: StaggeredGridProps) {
    const [isLoaded, setIsLoaded] = useState(false)
    const gridFullRef = useRef<HTMLDivElement>(null)
    const textRef = useRef<HTMLDivElement>(null)

    // Bento Grid State
    const [activeBento, setActiveBento] = useState<number>(0);

    const splitText = (text: string) => {
        return text.split('').map((char, i) => (
            <span key={i} className="char inline-block" style={{ willChange: 'transform' }}>{char === ' ' ? '\u00A0' : char}</span>
        ))
    }

    useEffect(() => {
        const handleLoad = () => {
            document.body.classList.remove('loading')
            setIsLoaded(true)
        }

        // Wait for background images to load
        // Note: we target both regular images and bento images if possible
        const imgLoad = imagesLoaded(document.querySelectorAll('.grid__item-img'), { background: true }, handleLoad)

        return () => {
            // Cleanup
        }
    }, [])

    useEffect(() => {
        if (!isLoaded) return

        const timelines: gsap.core.Timeline[] = []

        // Animate Text Element
        if (textRef.current) {
            const chars = textRef.current.querySelectorAll('.char')
            timelines.push(
                gsap.timeline({
                    scrollTrigger: {
                        trigger: textRef.current,
                        scroller: scroller || undefined,
                        start: 'top bottom',
                        end: 'center center-=25%',
                        scrub: 1,
                    }
                })
                    .from(chars, {
                        ease: 'sine.out',
                        yPercent: 300,
                        autoAlpha: 0,
                        stagger: {
                            each: 0.05,
                            from: 'center'
                        }
                    })
            )
        }

        // Animate Full Grid
        if (gridFullRef.current) {
            const gridFullItems = gridFullRef.current.querySelectorAll('.grid__item')
            const numColumns = getComputedStyle(gridFullRef.current).getPropertyValue('grid-template-columns').split(' ').length
            const middleColumnIndex = Math.floor(numColumns / 2)

            const columns: Element[][] = Array.from({ length: numColumns }, () => [])
            gridFullItems.forEach((item: any) => {
                const colAttr = item.getAttribute('data-col');
                // Use data-col if available, fallback to a safe index calculation
                const columnIndex = colAttr !== null ? parseInt(colAttr, 10) : 0;
                if (columns[columnIndex]) {
                    columns[columnIndex].push(item)
                }
            })

            columns.forEach((columnItems, columnIndex) => {
                const delayFactor = Math.abs(columnIndex - middleColumnIndex) * 0.2

                timelines.push(
                    gsap.timeline({
                        scrollTrigger: {
                            trigger: gridFullRef.current,
                            scroller: scroller || undefined,
                            start: 'top bottom',
                            end: 'center center',
                            scrub: 1.5,
                        }
                    })
                        .from(columnItems, {
                            yPercent: 450,
                            autoAlpha: 0,
                            delay: delayFactor,
                            ease: 'sine.out',
                        })
                        .from(columnItems.map(item => item.querySelector('.grid__item-img')).filter(Boolean), {
                            transformOrigin: '50% 0%',
                            ease: 'sine.out',
                        }, 0)
                )
            })

            // Specific animation for Bento Container
            const bentoContainer = gridFullRef.current.querySelector('.bento-container')

            if (bentoContainer) {
                const tl = gsap.timeline({
                    scrollTrigger: {
                        trigger: gridFullRef.current,
                        scroller: scroller || undefined,
                        start: 'top top+=15%',
                        end: 'bottom center',
                        scrub: 1,
                        invalidateOnRefresh: true,
                    }
                })

                // Animate Bento Container to move down and scale
                tl.to(bentoContainer, {
                    y: window.innerHeight * 0.1, // Move down relative to grid
                    scale: 1.5, // Scale up the whole group
                    zIndex: 1000,
                    ease: 'power2.out', // Smooth easing
                    duration: 1,
                    force3D: true // Force hardware acceleration
                }, 0)

                timelines.push(tl)
            }
        }

        return () => {
            timelines.forEach(tl => {
                tl.scrollTrigger?.kill()
                tl.kill()
            })
        }
    }, [isLoaded])

    // Prepare grid items: fill up to the end of Row 2 (14 slots)
    // This perfectly balances the 2nd row with 2 filler cards on each side of the bento container.
    const mixedGridItems: (string | 'BENTO_GROUP')[] = Array.from({ length: 14 }, (_, i) => images[i % images.length]);

    // Replace the slot where we want the bento group
    // Position at index 9 = Row 2 (bottom row), spanning columns 3-5 (center)
    mixedGridItems[9] = 'BENTO_GROUP';

    return (
        <div
            className={cn("shadow relative overflow-hidden w-full", className)}
            style={{
                '--grid-item-translate': '0px',
            } as React.CSSProperties}
        >
            <section className="grid place-items-center w-full relative mt-[10vh]">
                <div ref={textRef} className="text font-heading uppercase flex content-center text-[clamp(3rem,14vw,10rem)] leading-[0.7] text-white">
                    {splitText(centerText)}
                </div>
            </section>

            <section className="grid place-items-center w-full relative">
                <div ref={gridFullRef} className="grid--full relative w-full h-auto max-w-none p-4 pb-[10vh] grid gap-4 grid-cols-7 auto-rows-min">
                    <div className="grid-overlay absolute inset-0 z-[15] pointer-events-none opacity-0 bg-white/80 dark:bg-black/80 rounded-lg transition-opacity duration-500" />
                    {mixedGridItems.map((item, i) => {
                        if (item === 'BENTO_GROUP') {
                            // Render the HoverExpand Group using passed bentoItems
                            if (!bentoItems || bentoItems.length === 0) return null;

                            return (
                                <div key="bento-group" data-col={2} className="grid__item bento-container col-span-3 row-span-1 self-center relative z-30 flex items-center justify-center gap-2 w-full aspect-[9/4] scale-110 will-change-transform">
                                    {bentoItems.map((bentoItem, index) => {
                                        const isActive = activeBento === index;
                                        return (
                                            <div
                                                key={bentoItem.id}
                                                className={cn(
                                                    "relative cursor-pointer overflow-hidden rounded-2xl h-full transition-all duration-700 ease-[cubic-bezier(0.25,1,0.5,1)]",
                                                    isActive
                                                        ? "bg-zinc-900/10 shadow-2xl"
                                                        : "bg-zinc-950"
                                                )}
                                                style={{ width: isActive ? "60%" : "20%" }}
                                                onMouseEnter={() => setActiveBento(index)}
                                                onClick={() => setActiveBento(index)}
                                            >
                                                {/* Background Image - Full Coverage, always present */}
                                                <div className="absolute inset-0 bg-zinc-900 overflow-hidden z-0 group/img">
                                                    {bentoItem.image && (
                                                        <img
                                                            src={bentoItem.image}
                                                            alt={bentoItem.title}
                                                            className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 opacity-90 group-hover/img:opacity-100"
                                                        />
                                                    )}
                                                    {/* Dark scrim so icon/label/title stay legible over the photo */}
                                                    <div className={cn(
                                                        "absolute inset-0 transition-colors duration-700",
                                                        isActive ? "bg-black/40" : "bg-black/65"
                                                    )} />
                                                    {/* Text Protection Gradient - Shadow peaking from bottom */}
                                                    <div className="absolute bottom-0 left-0 w-full h-40 bg-gradient-to-t from-black via-black/50 to-transparent pointer-events-none" />
                                                </div>

                                                {/* Border Overlay - Fixes edge artifacts by sitting on top */}
                                                <div className={cn(
                                                    "absolute inset-0 rounded-2xl border z-50 pointer-events-none transition-colors duration-700",
                                                    isActive
                                                        ? "border-primary/50 shadow-[0_0_30px_rgba(253,71,102,0.2)]"
                                                        : "border-zinc-800/50 group-hover:border-primary/40"
                                                )} />

                                                {/* Content Container */}
                                                <div className="relative z-10 w-full h-full flex flex-col p-0">
                                                    {/* Active State Content */}
                                                    <div className={cn(
                                                        "absolute inset-0 flex flex-col transition-all duration-500 ease-in-out",
                                                        isActive ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4 pointer-events-none"
                                                    )}>
                                                        {/* Footer Row - Full Width with Shadow */}
                                                        <div className="absolute bottom-0 left-0 w-full h-20 flex items-center justify-between px-5 z-20">


                                                            <div className="flex flex-col relative z-10">
                                                                <h3 className="font-heading text-sm font-bold text-white drop-shadow-md leading-none tracking-tight">{bentoItem.title}</h3>
                                                            </div>
                                                            <div className="text-white/90 transition-colors hover:text-white drop-shadow-md relative z-10">
                                                                {bentoItem.icon}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Inactive State - Icon + Title - Centered */}
                                                <div className={cn(
                                                    "absolute inset-0 flex flex-col items-center justify-center gap-2 transition-all duration-500",
                                                    isActive ? "opacity-0 scale-90 pointer-events-none" : "opacity-100 scale-100"
                                                )}>
                                                    <div className="text-white/80 drop-shadow-md group-hover:text-primary transition-colors">
                                                        {bentoItem.icon}
                                                    </div>
                                                    <span className="text-[10px] font-medium text-white/70 drop-shadow-md group-hover:text-zinc-100 transition-colors uppercase tracking-wider">{bentoItem.title}</span>
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            )
                        }

                        // Skip rendering for the slots that the group takes up
                        // Group starts at 9, takes 10, 11.
                        if (i === 10 || i === 11) return null;

                        if (typeof item === 'string') {
                            const tile = fillerTiles[i % fillerTiles.length];

                            return (
                                <figure key={`img-${i}`} data-col={i % 7} className="grid__item self-center m-0 relative z-10 [perspective:800px] will-change-[transform,opacity] group cursor-pointer">
                                    <div className="grid__item-img w-full aspect-[3/4] [backface-visibility:hidden] will-change-transform rounded-xl overflow-hidden shadow-sm border border-zinc-200 dark:border-zinc-900 bg-zinc-100 dark:bg-zinc-950 flex items-center justify-center transition-all duration-500 ease-out group-hover:scale-105 group-hover:shadow-[0_0_30px_rgba(253,71,102,0.25)] group-hover:border-primary/40">

                                        {/* Gradient Overlay for Hover */}
                                        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/80 to-black backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-opacity duration-500 z-0" />

                                        {/* Content Container */}
                                        <div className="relative z-10 flex flex-col items-center justify-center gap-3">
                                            {/* Icon */}
                                            <span className="text-zinc-400 dark:text-zinc-500 transition-all duration-300 group-hover:text-primary group-hover:scale-110 [&_svg]:w-8 [&_svg]:h-8">
                                                {tile.icon}
                                            </span>

                                            {/* Text Reveal */}
                                            <div className="text-center opacity-0 group-hover:opacity-100 transform translate-y-2 group-hover:translate-y-0 transition-all duration-300 delay-75">
                                                {tile.eyebrow && (
                                                    <span className="block text-[10px] font-medium text-white/90 uppercase tracking-wider mb-0.5">{tile.eyebrow}</span>
                                                )}
                                                <span className="block text-sm font-bold text-white tracking-tight">{tile.label}</span>
                                            </div>
                                        </div>
                                    </div>
                                </figure>
                            )
                        }
                        return null;
                    })}
                </div>
            </section >

            {showFooter && (
                <footer className="frame__footer w-full p-8 flex justify-between items-center relative z-50 text-neutral-900 dark:text-white uppercase font-medium text-xs tracking-wider">
                    <a href={credits.madeBy.href} className="hover:opacity-60 transition-opacity">{credits.madeBy.text}</a>
                    <a href={credits.moreDemos.href} className="hover:opacity-60 transition-opacity">{credits.moreDemos.text}</a>
                </footer>
            )}
        </div >
    )
}

export default StaggeredGrid
