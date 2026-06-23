"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

type Slide = {
  src: string;
  alt: string;
  slug: string;
};

type PromoSlideshowProps = {
  slides: Slide[];
};

export function PromoSlideshow({ slides }: PromoSlideshowProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    if (slides.length <= 1 || isHovered) return;

    const timer = setInterval(() => {
      setCurrentIndex((prevIndex) => (prevIndex + 1) % slides.length);
    }, 3500);

    return () => clearInterval(timer);
  }, [slides.length, isHovered]);

  if (!slides || slides.length === 0) {
    return (
      <div className="home-promo__image-container">
        <div className="home-promo-placeholder" />
      </div>
    );
  }

  const handlePrev = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setCurrentIndex((prevIndex) => (prevIndex - 1 + slides.length) % slides.length);
  };

  const handleNext = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setCurrentIndex((prevIndex) => (prevIndex + 1) % slides.length);
  };

  return (
    <div
      className="home-promo__image-container"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      role="region"
      aria-label="Product Showcase"
    >
      {slides.map((slide, index) => {
        const isActive = index === currentIndex;
        return (
          <Link
            key={`${slide.slug}-${index}`}
            href={`/product/${slide.slug}`}
            className={`promo-slide-link ${isActive ? "is-active" : ""}`}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
              opacity: isActive ? 1 : 0,
              visibility: isActive ? "visible" : "hidden",
              transition: "opacity 0.8s ease-in-out, visibility 0.8s ease-in-out",
              zIndex: isActive ? 2 : 1,
            }}
          >
            <div className="relative w-100 h-100 overflow-hidden" style={{ width: "100%", height: "100%" }}>
              <Image
                src={slide.src}
                alt={slide.alt}
                fill
                sizes="(max-width: 768px) 100vw, 40vw"
                style={{ 
                  objectFit: "contain",
                }}
                className="home-promo__featured-img zoomed-promo-img"
                priority={index === 0}
                unoptimized
              />
            </div>
          </Link>
        );
      })}

      {slides.length > 1 && (
        <>
          {/* Controls */}
          <button
            onClick={handlePrev}
            className="promo-slide-nav promo-slide-nav--left"
            aria-label="Previous image"
            style={{ zIndex: 10 }}
          >
            <ChevronLeft size={20} />
          </button>
          <button
            onClick={handleNext}
            className="promo-slide-nav promo-slide-nav--right"
            aria-label="Next image"
            style={{ zIndex: 10 }}
          >
            <ChevronRight size={20} />
          </button>

          {/* Indicators */}
          <div className="promo-slide-dots" style={{ zIndex: 10 }}>
            {slides.map((_, index) => (
              <button
                key={index}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setCurrentIndex(index);
                }}
                className={`promo-slide-dot ${index === currentIndex ? "is-active" : ""}`}
                aria-label={`Go to slide ${index + 1}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
