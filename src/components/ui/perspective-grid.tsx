"use client";

import React, { useEffect, useState, useMemo } from "react";
import { cn } from "@/lib/utils";

interface PerspectiveGridProps {
    /** Additional CSS classes for the grid container */
    className?: string;
    /** Number of tiles per row/column (default: 40) */
    gridSize?: number;
    /** Whether to show the gradient overlay (default: true) */
    showOverlay?: boolean;
    /** Fade radius percentage for the gradient overlay (default: 80) */
    fadeRadius?: number;
    /** Complete Tailwind hover classes (e.g. "hover:bg-blue-300/40 dark:hover:bg-blue-300/30")
     * cycled across tiles for a multi-color effect. Defaults to a single
     * brand-color hover, unchanged from before this prop existed. */
    tileHoverColors?: string[];
    /** Tile border color classes. Defaults to a light/dark pair, but this app
     * never toggles a `.dark` class, so callers on a dark background should
     * pass a fixed grey (e.g. "border-gray-700") instead of relying on it. */
    tileBorderClassName?: string;
}

const DEFAULT_TILE_HOVER_COLORS = ["hover:bg-primary/40 dark:hover:bg-primary/30"];

export function PerspectiveGrid({
    className,
    gridSize = 40,
    showOverlay = true,
    fadeRadius = 80,
    tileHoverColors = DEFAULT_TILE_HOVER_COLORS,
    tileBorderClassName = "border-gray-300 dark:border-gray-700",
}: PerspectiveGridProps) {
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        // One-time mount correction (grid tiles only ever render client-side
        // to avoid an SSR/hydration mismatch), not a render loop.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setMounted(true);
    }, []);

    // Memoize tiles array to prevent unnecessary re-renders
    const tiles = useMemo(() => Array.from({ length: gridSize * gridSize }), [gridSize]);

    return (
        <div
            className={cn(
                "relative w-full h-full overflow-hidden bg-white dark:bg-black",
                "[--fade-stop:#ffffff] dark:[--fade-stop:#000000]",
                className
            )}
            style={{
                perspective: "2000px",
                transformStyle: "preserve-3d",
            }}
        >
            <div
                className="absolute w-[220vmax] h-[220vmax] grid origin-center"
                style={{
                    left: "50%",
                    top: "50%",
                    transform:
                        "translate(-50%, -50%) rotateX(30deg) rotateY(-5deg) rotateZ(20deg) scale(1.4)",
                    transformStyle: "preserve-3d",
                    gridTemplateColumns: `repeat(${gridSize}, 1fr)`,
                    gridTemplateRows: `repeat(${gridSize}, 1fr)`,
                }}
            >
                {/* Tiles */}
                {mounted &&
                    tiles.map((_, i) => (
                        <div
                            key={i}
                            className={cn(
                                "tile min-h-[1px] min-w-[1px] border bg-transparent transition-colors duration-[1500ms] hover:duration-0",
                                tileBorderClassName,
                                tileHoverColors[i % tileHoverColors.length],
                            )}
                        />
                    ))}
            </div>

            {/* Radial Gradient Mask (Overlay) */}
            {showOverlay && (
                <div
                    className="absolute inset-0 pointer-events-none z-10"
                    style={{
                        background: `radial-gradient(circle, transparent 25%, var(--fade-stop) ${fadeRadius}%)`,
                    }}
                />
            )}
        </div>
    );
}

export default PerspectiveGrid;
