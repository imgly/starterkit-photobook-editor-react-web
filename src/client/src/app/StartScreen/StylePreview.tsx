/**
 * CE.SDK Photobook Editor - Style Preview
 */

import React, { useState, type PointerEvent } from 'react';

import type { LayoutFormat, PhotobookStyleId } from '../../imgly';
import {
  stylePreviewURL,
  type PreviewScheme,
  type PreviewView
} from '../style-previews';

import styles from './StylePreview.module.css';

const VIEW_LABELS: Record<PreviewView, string> = {
  closed: 'Closed',
  front: 'Front',
  open: 'Open',
  lying: 'Lying',
  detail: 'Detail'
};

interface StylePreviewProps {
  styleId: PhotobookStyleId;
  label: string;
  format: LayoutFormat;
  thumb?: string;
  views: PreviewView[];
  schemes: PreviewScheme[];
  scheme: number;
  selected: boolean;
  onSelect: () => void;
  onSchemeChange: (scheme: number) => void;
}

export default function StylePreview({
  styleId,
  label,
  format,
  thumb,
  views,
  schemes,
  scheme,
  selected,
  onSelect,
  onSchemeChange
}: StylePreviewProps) {
  const [hovered, setHovered] = useState<PreviewView | null>(null);
  const view = hovered ?? views[0];

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || views.length === 0) return;
    const box = event.currentTarget.getBoundingClientRect();
    const index = Math.min(
      views.length - 1,
      Math.max(
        0,
        Math.floor(((event.clientX - box.x) / box.width) * views.length)
      )
    );
    setHovered(views[index] ?? null);
  };
  const handlePointerEnter = () => {
    for (const v of views) {
      new Image().src = stylePreviewURL(styleId, format, scheme, v);
    }
  };
  const handlePointerLeave = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse') return;
    setHovered(null);
  };

  return (
    <article className={styles.tile} data-selected={selected || undefined}>
      <div
        className={styles.picture}
        onClick={(event) => {
          if (!(event.target as Element).closest('button')) onSelect();
        }}
        onPointerMove={handlePointerMove}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
      >
        {view != null ? (
          <img
            className={styles.image}
            src={stylePreviewURL(styleId, format, scheme, view)}
            alt=""
            decoding="async"
          />
        ) : (
          thumb != null && <img className={styles.image} src={thumb} alt="" />
        )}
        <div className={styles.bars} role="group" aria-label={`${label} views`}>
          {views.map((v) => (
            <button
              key={v}
              type="button"
              className={styles.bar}
              aria-label={VIEW_LABELS[v]}
              aria-pressed={v === view}
              onClick={() => {
                setHovered(v);
                onSelect();
              }}
              onFocus={() => setHovered(v)}
              onBlur={() => setHovered(null)}
            />
          ))}
        </div>
      </div>
      <div className={styles.row}>
        <button
          type="button"
          className={styles.name}
          title={label}
          aria-pressed={selected}
          onClick={onSelect}
        >
          {label}
        </button>
        <div className={styles.schemes}>
          {schemes.map((option, index) => (
            <button
              key={option.name}
              type="button"
              className={styles.scheme}
              title={option.name}
              aria-label={`Color: ${option.name}`}
              aria-pressed={index === scheme}
              onClick={() => {
                onSchemeChange(index);
                onSelect();
              }}
            >
              <span
                className={styles.swatch}
                style={{ background: option.accent }}
                aria-hidden="true"
              />
            </button>
          ))}
        </div>
      </div>
    </article>
  );
}
