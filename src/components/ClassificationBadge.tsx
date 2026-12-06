import React from 'react';
import { BookOpen, Check, Star, ThumbsUp } from 'lucide-react';
import type { ClassificationConfigItem } from '../types/chess';

interface ClassificationBadgeProps {
  item: ClassificationConfigItem;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES = {
  xs: 'w-4 h-4 text-[9px]',
  sm: 'w-5 h-5 text-[10px]',
  md: 'w-6 h-6 text-[11px]',
  lg: 'w-7 h-7 text-xs',
};

const ICON_SIZES = {
  xs: 10,
  sm: 12,
  md: 14,
  lg: 16,
};

/**
 * Renders the circular move classification badge using the user's configured
 * color & symbol (falling back to crisp vector icons for default glyph symbols
 * like ★, 👍, ✓, 📖, or rendering custom text symbols directly).
 */
export const ClassificationBadge: React.FC<ClassificationBadgeProps> = ({
  item,
  size = 'md',
  className = '',
}) => {
  const iconSize = ICON_SIZES[size];

  const renderGlyph = () => {
    const sym = item.symbol.trim();
    if (sym === '★') {
      return <Star size={iconSize} fill="currentColor" strokeWidth={1.5} />;
    }
    if (sym === '👍') {
      return <ThumbsUp size={iconSize - 1} fill="currentColor" strokeWidth={1.7} />;
    }
    if (sym === '✓') {
      return <Check size={iconSize} strokeWidth={3} />;
    }
    if (sym === '📖') {
      return <BookOpen size={iconSize - 1} strokeWidth={2.2} />;
    }
    return <span className="font-display font-extrabold leading-none tracking-tight">{sym}</span>;
  };

  return (
    <span
      title={`${item.label}: ${item.description}`}
      style={{ backgroundColor: item.color, color: item.textColor }}
      className={`inline-flex items-center justify-center rounded-full shrink-0 select-none shadow-sm ${SIZE_CLASSES[size]} ${className}`}
    >
      {renderGlyph()}
    </span>
  );
};
