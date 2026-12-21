import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useFinance } from '../context/FinanceContext';

export const SWIPE_TAB_ORDER = ['/dashboard', '/transactions', '/ai-coach'];

const SLIDE_TRANSITION = {
  type: 'tween',
  duration: 0.28,
  ease: [0.22, 1, 0.36, 1],
};

function getNormalizedPath(pathname = '') {
  return pathname.replace(/\/+$/, '') || '/';
}

function getTabIndex(pathname = '') {
  return SWIPE_TAB_ORDER.indexOf(getNormalizedPath(pathname));
}

function shouldIgnoreSwipeStart(target) {
  if (!target || typeof target.closest !== 'function') return true;
  // Ignore interactive form inputs, modals, drawers, voice overlays, and explicit opt-outs
  if (
    target.closest(
      'input, textarea, select, [contenteditable="true"], [role="dialog"], [data-no-swipe="true"], .ac-voice-overlay, .rtl-drawer, .sidebar.mobile-open, .modal-overlay, .ae-backdrop'
    )
  ) {
    return true;
  }
  // Ignore elements inside a genuinely horizontally scrollable container
  let el = target;
  while (el && el !== document.body && el !== document.documentElement) {
    const style = window.getComputedStyle(el);
    const overflowX = style.overflowX;
    if ((overflowX === 'auto' || overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 6) {
      return true;
    }
    el = el.parentElement;
  }
  return false;
}

/**
 * Manages left/right swipe navigation & directional slide transitions between:
 *   Home (/dashboard) <-> Transactions (/transactions) <-> AI Coach (/ai-coach)
 *
 * Swipe LEFT  -> Next tab     (new page slides in from right, old slides left)
 * Swipe RIGHT -> Previous tab (new page slides in from left, old slides right)
 */
export default function SwipeTabPager({ renderTabContent }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { isLoggedIn, isAddExpenseOpen, isMoreDrawerOpen, isSidebarOpenMobile } = useFinance();

  const currentPath = getNormalizedPath(location.pathname);
  const currentIndex = getTabIndex(currentPath);

  const prevIndexRef = useRef(currentIndex);
  const directionRef = useRef(0);
  const panelRef = useRef(null);
  const exitScrollYRef = useRef(0);
  const lastScrollYRef = useRef(0);
  const [, setTransitionTick] = useState(0);

  // Determine slide direction whenever the active tab changes (swipe OR nav click)
  if (currentIndex !== -1 && prevIndexRef.current !== currentIndex) {
    if (prevIndexRef.current !== -1) {
      directionRef.current = currentIndex > prevIndexRef.current ? 1 : -1;
      exitScrollYRef.current = lastScrollYRef.current;
    } else {
      directionRef.current = 0;
    }
    prevIndexRef.current = currentIndex;
  }

  // Track vertical scroll position while on tab pages so exiting panel keeps its visual offset
  useEffect(() => {
    const onScroll = () => {
      lastScrollYRef.current = window.scrollY || 0;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Scroll incoming tab cleanly to top after changing tabs
  useEffect(() => {
    if (currentIndex !== -1 && directionRef.current !== 0) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      lastScrollYRef.current = 0;
    }
  }, [currentPath, currentIndex]);

  // Touch swipe listener for left/right horizontal page switching
  useEffect(() => {
    if (!isLoggedIn || currentIndex === -1) return undefined;

    let tracking = false;
    let axis = null; // 'x' | 'y' | null
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let lastDx = 0;

    const resetPanelTransform = (animated = false) => {
      const el = panelRef.current;
      if (!el) return;
      if (animated) {
        el.style.transition = 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)';
        el.style.transform = 'translate3d(0px, 0px, 0px)';
        window.setTimeout(() => {
          if (panelRef.current === el) {
            el.style.transition = '';
            el.style.transform = '';
          }
        }, 230);
      } else {
        el.style.transition = '';
        el.style.transform = '';
      }
    };

    const onTouchStart = (e) => {
      if (isAddExpenseOpen || isMoreDrawerOpen || isSidebarOpenMobile) return;
      if (!e.touches || e.touches.length !== 1) return;
      if (shouldIgnoreSwipeStart(e.target)) return;

      const touch = e.touches[0];
      tracking = true;
      axis = null;
      startX = touch.clientX;
      startY = touch.clientY;
      startTime = Date.now();
      lastDx = 0;
    };

    const onTouchMove = (e) => {
      if (!tracking || !e.touches || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;

      if (!axis) {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        if (Math.abs(dy) >= Math.abs(dx) * 0.9) {
          axis = 'y';
          tracking = false;
          return;
        }
        if (Math.abs(dx) > Math.abs(dy) * 1.25) {
          axis = 'x';
        } else {
          return;
        }
      }

      if (axis === 'x') {
        lastDx = dx;
        const canGoNext = currentIndex < SWIPE_TAB_ORDER.length - 1;
        const canGoPrev = currentIndex > 0;

        // Dampen movement gently; extra rubber-band resistance at the first/last edge
        const isAtEdge = (dx < 0 && !canGoNext) || (dx > 0 && !canGoPrev);
        const visualOffset = dx * (isAtEdge ? 0.14 : 0.34);

        const el = panelRef.current;
        if (el) {
          el.style.transition = 'none';
          el.style.transform = `translate3d(${visualOffset}px, 0px, 0px)`;
        }
      }
    };

    const onTouchEnd = () => {
      if (!tracking) return;
      tracking = false;

      if (axis !== 'x') return;
      axis = null;

      const dx = lastDx;
      const elapsed = Math.max(1, Date.now() - startTime);
      const velocity = Math.abs(dx) / elapsed; // px/ms

      const triggered = Math.abs(dx) >= 62 || (Math.abs(dx) >= 36 && velocity >= 0.32);
      const canGoNext = currentIndex < SWIPE_TAB_ORDER.length - 1;
      const canGoPrev = currentIndex > 0;

      if (triggered && dx < 0 && canGoNext) {
        // Swipe LEFT -> Next page (slides in from right)
        resetPanelTransform(false);
        directionRef.current = 1;
        exitScrollYRef.current = window.scrollY || 0;
        setTransitionTick((t) => t + 1);
        navigate(SWIPE_TAB_ORDER[currentIndex + 1]);
      } else if (triggered && dx > 0 && canGoPrev) {
        // Swipe RIGHT -> Previous page (slides in from left)
        resetPanelTransform(false);
        directionRef.current = -1;
        exitScrollYRef.current = window.scrollY || 0;
        setTransitionTick((t) => t + 1);
        navigate(SWIPE_TAB_ORDER[currentIndex - 1]);
      } else {
        resetPanelTransform(true);
      }
    };

    const onTouchCancel = () => {
      if (!tracking) return;
      tracking = false;
      axis = null;
      resetPanelTransform(true);
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchCancel, { passive: true });

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchCancel);
      resetPanelTransform(false);
    };
  }, [isLoggedIn, currentIndex, isAddExpenseOpen, isMoreDrawerOpen, isSidebarOpenMobile, navigate]);

  const direction = directionRef.current;

  const variants = {
    enter: (dir) => ({
      x: dir === 0 ? 0 : dir > 0 ? '100%' : '-100%',
      opacity: dir === 0 ? 1 : 0.96,
      zIndex: 2,
    }),
    center: {
      x: 0,
      opacity: 1,
      zIndex: 2,
    },
    exit: (dir) => ({
      x: dir === 0 ? 0 : dir > 0 ? '-100%' : '100%',
      opacity: dir === 0 ? 1 : 0.92,
      zIndex: 1,
    }),
  };

  return (
    <div className="swipe-tab-viewport">
      <AnimatePresence initial={false} mode="popLayout" custom={direction}>
        <motion.div
          key={currentPath}
          ref={panelRef}
          className={`swipe-tab-panel ${currentPath === '/ai-coach' ? 'is-aicoach' : ''}`}
          custom={direction}
          variants={variants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={SLIDE_TRANSITION}
          style={{
            transformOrigin: 'center center',
          }}
        >
          {renderTabContent(currentPath)}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
