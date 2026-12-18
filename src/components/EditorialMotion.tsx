'use client';

import { useEffect } from 'react';

export function EditorialMotion() {
  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const revealItems = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
    const showAll = () => {
      for (const el of revealItems) el.dataset.inview = '';
    };
    let observer: IntersectionObserver | null = null;

    if (!prefersReduced && 'IntersectionObserver' in window && revealItems.length > 0) {
      // Chỉ ẩn trước những phần sẽ hiện dần khi chắc chắn có thể cho chúng hiện lại.
      document.documentElement.dataset.motion = 'ready';
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              (entry.target as HTMLElement).dataset.inview = '';
              observer?.unobserve(entry.target);
            }
          }
        },
        { threshold: 0.12, rootMargin: '0px 0px -32px 0px' },
      );
      for (const el of revealItems) observer.observe(el);
    } else {
      showAll();
    }

    const storyFrame = document.getElementById('storyParallaxFrame');
    const storyImg = document.getElementById('storyParallaxImg');
    let ticking = false;

    const updateParallax = () => {
      if (!storyFrame || !storyImg) return;
      const rect = storyFrame.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      if (rect.top < vh && rect.bottom > 0) {
        const progress = (vh - rect.top) / (vh + rect.height);
        const offset = Math.max(-30, Math.min(0, -progress * 30));
        storyImg.style.transform = `translateY(${offset.toFixed(1)}px)`;
      }
      ticking = false;
    };

    const onScroll = () => {
      if (!ticking) {
        requestAnimationFrame(updateParallax);
        ticking = true;
      }
    };

    if (!prefersReduced && storyFrame && storyImg) {
      window.addEventListener('scroll', onScroll, { passive: true });
      updateParallax();
    }

    return () => {
      observer?.disconnect();
      delete document.documentElement.dataset.motion;
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return null;
}
