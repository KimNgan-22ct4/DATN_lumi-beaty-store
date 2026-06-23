"use client";

import { useEffect, useState } from "react";
import { Sparkles, ArrowRight } from "lucide-react";
import Link from "next/link";

interface PromoCountdownProps {
  targetDate: string; // ISO format: e.g., "2026-07-01T00:00:00"
  title?: string;
  subtitle?: string;
  ctaText?: string;
  ctaLink?: string;
}

export function PromoCountdown({
  targetDate,
  title = "Lễ Hội Làm Đẹp — Ưu Đãi Đặc Biệt",
  subtitle = "Giảm tới 50% cho tất cả các sản phẩm skincare cao cấp. Đừng bỏ lỡ!",
  ctaText = "Mua Ngay",
  ctaLink = "/shop",
}: PromoCountdownProps) {
  const [timeLeft, setTimeLeft] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    isExpired: false,
  });

  useEffect(() => {
    const target = new Date(targetDate).getTime();

    const updateCountdown = () => {
      const now = new Date().getTime();
      const difference = target - now;

      if (difference <= 0) {
        setTimeLeft({
          days: 0,
          hours: 0,
          minutes: 0,
          seconds: 0,
          isExpired: true,
        });
        return;
      }

      const days = Math.floor(difference / (1000 * 60 * 60 * 24));
      const hours = Math.floor(
        (difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)
      );
      const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((difference % (1000 * 60)) / 1000);

      setTimeLeft({
        days,
        hours,
        minutes,
        seconds,
        isExpired: false,
      });
    };

    updateCountdown(); // Run initially
    const interval = setInterval(updateCountdown, 1000);

    return () => clearInterval(interval);
  }, [targetDate]);

  if (timeLeft.isExpired) {
    return null; // Don't show the promo if expired
  }

  const formatNumber = (num: number) => String(num).padStart(2, "0");

  return (
    <div className="promo-countdown-wrapper">
      <div className="promo-countdown-bg-shapes">
        <div className="promo-shape shape-1" />
        <div className="promo-shape shape-2" />
      </div>
      
      <div className="promo-countdown-container">
        <div className="promo-countdown__badge">
          <Sparkles size={14} className="animate-pulse" />
          <span>Thời gian có hạn</span>
        </div>
        
        <h3 className="promo-countdown__title">{title}</h3>
        <p className="promo-countdown__subtitle">{subtitle}</p>
        
        <div className="countdown-timer" role="timer" aria-label="Countdown timer">
          <div className="countdown-time-block">
            <span className="countdown-number">{formatNumber(timeLeft.days)}</span>
            <span className="countdown-label">Ngày</span>
          </div>
          <span className="countdown-separator">:</span>
          <div className="countdown-time-block">
            <span className="countdown-number">{formatNumber(timeLeft.hours)}</span>
            <span className="countdown-label">Giờ</span>
          </div>
          <span className="countdown-separator">:</span>
          <div className="countdown-time-block">
            <span className="countdown-number">{formatNumber(timeLeft.minutes)}</span>
            <span className="countdown-label">Phút</span>
          </div>
          <span className="countdown-separator">:</span>
          <div className="countdown-time-block">
            <span className="countdown-number">{formatNumber(timeLeft.seconds)}</span>
            <span className="countdown-label">Giây</span>
          </div>
        </div>
        
        <Link href={ctaLink} className="promo-countdown__cta-btn">
          {ctaText}
          <ArrowRight size={16} />
        </Link>
      </div>

      <style jsx>{`
        .promo-countdown-wrapper {
          position: relative;
          background: linear-gradient(135deg, #fde8f0 0%, #fff0f5 100%);
          border: 1px solid var(--line);
          border-radius: var(--radius-lg);
          padding: 3rem 2rem;
          margin: 2rem 0;
          overflow: hidden;
          box-shadow: var(--shadow-soft);
          text-align: center;
        }

        .promo-countdown-bg-shapes {
          position: absolute;
          inset: 0;
          pointer-events: none;
          z-index: 0;
        }

        .promo-shape {
          position: absolute;
          border-radius: 50%;
          filter: blur(60px);
          opacity: 0.15;
        }

        .shape-1 {
          width: 300px;
          height: 300px;
          background: var(--brand);
          top: -150px;
          left: -50px;
        }

        .shape-2 {
          width: 250px;
          height: 250px;
          background: var(--accent);
          bottom: -100px;
          right: -50px;
        }

        .promo-countdown-container {
          position: relative;
          z-index: 1;
          max-width: 600px;
          margin: 0 auto;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 1.25rem;
        }

        .promo-countdown__badge {
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          background: rgba(192, 78, 130, 0.1);
          color: var(--brand);
          font-size: 0.7rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.15em;
          padding: 0.5rem 1rem;
          border-radius: 20px;
          border: 1px solid rgba(192, 78, 130, 0.2);
        }

        .promo-countdown__title {
          font-size: clamp(1.5rem, 3vw, 2.25rem);
          font-weight: 900;
          color: var(--ink);
          text-transform: uppercase;
          letter-spacing: -0.02em;
          line-height: 1.2;
          margin: 0;
        }

        .promo-countdown__subtitle {
          font-size: 0.95rem;
          color: var(--ink-soft);
          line-height: 1.6;
          margin: 0;
        }

        .countdown-timer {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.75rem;
          margin: 1rem 0;
        }

        .countdown-time-block {
          background: rgba(255, 255, 255, 0.85);
          backdrop-filter: blur(8px);
          border: 1px solid var(--line);
          border-radius: var(--radius);
          width: 70px;
          height: 80px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          box-shadow: var(--shadow-card);
          transition: transform 0.2s ease;
        }

        .countdown-time-block:hover {
          transform: translateY(-2px);
          border-color: var(--brand);
        }

        .countdown-number {
          font-size: 1.75rem;
          font-weight: 800;
          color: var(--brand);
          line-height: 1.1;
        }

        .countdown-label {
          font-size: 0.65rem;
          font-weight: 600;
          color: var(--muted);
          text-transform: uppercase;
          letter-spacing: 0.05em;
          margin-top: 0.25rem;
        }

        .countdown-separator {
          font-size: 1.5rem;
          font-weight: 800;
          color: var(--brand);
          opacity: 0.8;
          animation: blink 1s infinite;
        }

        @keyframes blink {
          0%, 100% { opacity: 0.2; }
          50% { opacity: 0.8; }
        }

        .promo-countdown__cta-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.75rem;
          background: var(--brand);
          color: #fff;
          font-size: 0.75rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.15em;
          padding: 1rem 2rem;
          border-radius: var(--radius);
          box-shadow: 0 4px 15px rgba(192, 78, 130, 0.3);
          transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
        }

        .promo-countdown__cta-btn:hover {
          background: var(--ink);
          box-shadow: 0 6px 20px rgba(44, 26, 36, 0.4);
          transform: translateY(-1px);
        }

        @media (max-width: 480px) {
          .countdown-time-block {
            width: 55px;
            height: 65px;
          }
          .countdown-number {
            font-size: 1.25rem;
          }
          .countdown-label {
            font-size: 0.55rem;
          }
          .countdown-timer {
            gap: 0.35rem;
          }
          .promo-countdown-wrapper {
            padding: 2rem 1rem;
          }
        }
      `}</style>
    </div>
  );
}
