import React, { useEffect, useRef } from 'react';
import { motion, AnimatePresence, PanInfo, useMotionValue, animate } from 'motion/react';
import { Trash2, Check } from 'lucide-react';

interface SwipeableMobileRowProps {
  id: string;
  isExpanded: boolean;
  isSwipedOpen: boolean;
  onSwipeOpenChange: (id: string | null) => void;
  selectionMode: boolean;
  isSelected: boolean;
  onToggleSelect: () => void;
  onEnterSelectionWithSelf: () => void;
  onTapRow: () => void;
  onDelete: () => void;
  deleteLabel: string;
  rowBgStyle?: React.CSSProperties;
  children: React.ReactNode;
  expandedContent?: React.ReactNode;
}

const SNAP_OPEN_X = -78;
const INSTANT_DELETE_X = -132;

export const SwipeableMobileRow: React.FC<SwipeableMobileRowProps> = ({
  id,
  isExpanded,
  isSwipedOpen,
  onSwipeOpenChange,
  selectionMode,
  isSelected,
  onToggleSelect,
  onEnterSelectionWithSelf,
  onTapRow,
  onDelete,
  deleteLabel,
  rowBgStyle,
  children,
  expandedContent,
}) => {
  const x = useMotionValue(0);
  const isDraggingRef = useRef(false);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressFiredRef = useRef(false);

  const swipeDisabled = selectionMode || isExpanded;

  useEffect(() => {
    if (swipeDisabled || !isSwipedOpen) {
      animate(x, 0, { type: 'spring', stiffness: 460, damping: 38 });
    } else {
      animate(x, SNAP_OPEN_X, { type: 'spring', stiffness: 460, damping: 38 });
    }
  }, [isSwipedOpen, swipeDisabled, x]);

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handlePointerDown = () => {
    if (selectionMode || isSwipedOpen) return;
    longPressFiredRef.current = false;
    clearLongPress();
    longPressTimerRef.current = window.setTimeout(() => {
      if (!isDraggingRef.current) {
        longPressFiredRef.current = true;
        onEnterSelectionWithSelf();
      }
    }, 480);
  };

  const handleDragStart = () => {
    isDraggingRef.current = true;
    clearLongPress();
  };

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const currentX = x.get();
    if (currentX <= INSTANT_DELETE_X || (info.velocity.x < -550 && info.offset.x < -55)) {
      onSwipeOpenChange(null);
      animate(x, 0, { duration: 0.14 });
      onDelete();
    } else if (currentX <= -36 || (info.velocity.x < -220 && info.offset.x < -20)) {
      onSwipeOpenChange(id);
      animate(x, SNAP_OPEN_X, { type: 'spring', stiffness: 460, damping: 38 });
    } else {
      if (isSwipedOpen) onSwipeOpenChange(null);
      animate(x, 0, { type: 'spring', stiffness: 460, damping: 38 });
    }
    window.setTimeout(() => {
      isDraggingRef.current = false;
    }, 60);
  };

  const handleClick = () => {
    clearLongPress();
    if (isDraggingRef.current || longPressFiredRef.current) {
      longPressFiredRef.current = false;
      return;
    }
    if (selectionMode) {
      onToggleSelect();
      return;
    }
    if (isSwipedOpen) {
      onSwipeOpenChange(null);
      return;
    }
    onTapRow();
  };

  return (
    <div
      className="relative overflow-hidden transition-colors"
      style={
        isSelected
          ? { backgroundColor: 'var(--app-surface-subtle)' }
          : rowBgStyle
      }
    >
      {/* Revealed right-edge red delete action behind the sliding row */}
      {!swipeDisabled && (
        <div
          className="absolute inset-y-0 right-0 w-[136px] flex items-center justify-end"
          style={{ backgroundColor: 'var(--app-clay)' }}
          aria-hidden={!isSwipedOpen}
        >
          <button
            type="button"
            tabIndex={isSwipedOpen ? 0 : -1}
            onClick={(e) => {
              e.stopPropagation();
              onSwipeOpenChange(null);
              onDelete();
            }}
            className="w-[78px] h-full flex flex-col items-center justify-center gap-0.5 text-white font-bold text-[11px] cursor-pointer active:opacity-85"
            aria-label={deleteLabel}
          >
            <Trash2 className="w-4 h-4 shrink-0" />
            <span className="leading-none">{deleteLabel}</span>
          </button>
        </div>
      )}

      {/* Draggable foreground row */}
      <motion.div
        style={{
          x,
          touchAction: 'pan-y',
          backgroundColor: isSelected
            ? 'var(--app-surface-subtle)'
            : rowBgStyle?.backgroundColor || 'var(--app-surface)',
        }}
        drag={swipeDisabled ? false : 'x'}
        dragDirectionLock
        dragConstraints={{ left: -148, right: 0 }}
        dragElastic={{ left: 0.22, right: 0.04 }}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onPointerDown={handlePointerDown}
        onPointerUp={clearLongPress}
        onPointerCancel={clearLongPress}
        className="relative z-10"
      >
        <button
          type="button"
          onClick={handleClick}
          aria-expanded={selectionMode ? undefined : isExpanded}
          aria-pressed={selectionMode ? isSelected : undefined}
          className="w-full text-left px-3.5 py-2.5 flex items-center gap-2.5 hover:bg-[var(--app-surface-subtle)] active:bg-[var(--app-surface-muted)] transition-colors cursor-pointer"
        >
          <AnimatePresence initial={false}>
            {selectionMode && (
              <motion.span
                initial={{ width: 0, opacity: 0, scale: 0.8 }}
                animate={{ width: 20, opacity: 1, scale: 1 }}
                exit={{ width: 0, opacity: 0, scale: 0.8 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
                className="shrink-0 flex items-center justify-center overflow-hidden"
              >
                <span
                  className={`w-[18px] h-[18px] rounded-md border flex items-center justify-center transition-colors ${
                    isSelected
                      ? 'bg-[var(--app-accent)] border-[var(--app-accent)] text-[var(--app-accent-text)]'
                      : 'bg-[var(--app-surface)] border-[var(--app-border-strong)]'
                  }`}
                >
                  {isSelected && <Check className="w-3 h-3" strokeWidth={3} />}
                </span>
              </motion.span>
            )}
          </AnimatePresence>

          <div className="min-w-0 flex-1 flex items-center justify-between gap-2.5">
            {children}
          </div>
        </button>
      </motion.div>

      {/* Expandable detail drawer (only when not in selection mode) */}
      <AnimatePresence initial={false}>
        {!selectionMode && isExpanded && expandedContent && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden relative z-10"
          >
            {expandedContent}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
