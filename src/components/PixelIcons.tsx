import React from 'react';

interface IconProps {
  name: string;
  className?: string;
  color?: string;
}

// Original 16x16 pixel-block SVG icons (no copyrighted game textures)
export const PixelIcon: React.FC<IconProps> = ({ name, className = 'w-7 h-7', color }) => {
  const fill = color ?? 'currentColor';
  switch (name) {
    case 'star':
      return (
        <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges" aria-hidden="true">
          <path
            fill={fill}
            d="M7 1h2v3h1v1h4v2h-2v1h-1v2h1v4h-2v-1H9v-1H7v1H6v1H4v-4h1V8H4V7H2V5h4V4h1V1z"
          />
        </svg>
      );
    case 'heart':
      return (
        <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges" aria-hidden="true">
          <path
            fill={fill}
            d="M3 2h3v1h1v1h2V3h1V2h3v1h1v4h-1v2h-1v1h-1v1h-1v1H9v1H7v-1H6v-1H5v-1H4V9H3V7H2V3h1V2z"
          />
        </svg>
      );
    case 'chest':
      return (
        <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges" aria-hidden="true">
          <rect x="1" y="3" width="14" height="11" fill="#78350F" />
          <rect x="2" y="4" width="12" height="4" fill="#B45309" />
          <rect x="2" y="9" width="12" height="4" fill="#92400E" />
          <rect x="1" y="7" width="14" height="2" fill="#1E293B" />
          <rect x="6" y="6" width="4" height="4" fill="#F59E0B" />
          <rect x="7" y="7" width="2" height="2" fill="#FEF3C7" />
        </svg>
      );
    case 'crescent':
      return (
        <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges" aria-hidden="true">
          <path fill={fill} d="M6 2h4v1H8v1H7v2H6v4h1v2h1v1h2v1H6v-1H4v-2H3V5h1V3h2V2z" />
          <rect x="11" y="5" width="2" height="2" fill={fill} />
        </svg>
      );
    case 'shield':
      return (
        <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges" aria-hidden="true">
          <path fill={fill} d="M3 2h10v6h-1v2h-1v2H9v1H7v-1H5v-2H4V8H3V2z" />
          <rect x="7" y="5" width="2" height="4" fill="#FFFFFF" />
          <rect x="6" y="6" width="4" height="2" fill="#FFFFFF" />
        </svg>
      );
    case 'quill':
      return (
        <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges" aria-hidden="true">
          <path fill={fill} d="M10 2h4v4h-1v2h-2v2H9v1H7v1H5v1H3v1H2v-2h1v-2h1V8h2V6h2V4h2V2z" />
        </svg>
      );
    case 'grid':
      return (
        <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges" aria-hidden="true">
          <rect x="2" y="2" width="5" height="5" fill={fill} />
          <rect x="9" y="2" width="5" height="5" fill={fill} opacity="0.7" />
          <rect x="2" y="9" width="5" height="5" fill={fill} opacity="0.7" />
          <rect x="9" y="9" width="5" height="5" fill={fill} />
        </svg>
      );
    case 'flask':
      return (
        <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges" aria-hidden="true">
          <path fill={fill} d="M6 2h4v2H9v3l3 4v3H4v-3l3-4V4H6V2z" />
          <rect x="6" y="10" width="4" height="2" fill="#FFFFFF" opacity="0.55" />
        </svg>
      );
    case 'compass':
      return (
        <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges" aria-hidden="true">
          <path fill={fill} d="M5 2h6v1h2v2h1v6h-1v2h-2v1H5v-1H3v-2H2V5h1V3h2V2z" />
          <rect x="7" y="4" width="2" height="4" fill="#FFFFFF" />
          <rect x="7" y="8" width="2" height="4" fill="#FDE68A" />
        </svg>
      );
    case 'speech':
      return (
        <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges" aria-hidden="true">
          <path fill={fill} d="M2 3h12v8H7l-3 3v-3H2V3z" />
          <rect x="4" y="6" width="2" height="2" fill="#FFFFFF" />
          <rect x="7" y="6" width="2" height="2" fill="#FFFFFF" />
          <rect x="10" y="6" width="2" height="2" fill="#FFFFFF" />
        </svg>
      );
    case 'cpu':
      return (
        <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges" aria-hidden="true">
          <rect x="4" y="4" width="8" height="8" fill={fill} />
          <rect x="6" y="6" width="4" height="4" fill="#FFFFFF" opacity="0.7" />
          <path fill={fill} d="M5 1h2v2H5V1zm4 0h2v2H9V1zM5 13h2v2H5v-2zm4 0h2v2H9v-2zM1 5h2v2H1V5zm0 4h2v2H1V9zm12-4h2v2h-2V5zm0 4h2v2h-2V9z" />
        </svg>
      );
    case 'palette':
      return (
        <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges" aria-hidden="true">
          <path fill={fill} d="M5 2h6v1h2v2h1v4h-1v2h-3v1H9v2H5v-1H3v-2H2V5h1V3h2V2z" />
          <rect x="5" y="5" width="2" height="2" fill="#FDE047" />
          <rect x="9" y="5" width="2" height="2" fill="#38BDF8" />
          <rect x="5" y="9" width="2" height="2" fill="#4ADE80" />
        </svg>
      );
    case 'utensils':
      return (
        <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges" aria-hidden="true">
          <path fill={fill} d="M3 2h1v4h1V2h1v4h1V2h1v5H6v7H5V7H3V2zm8 0h2v12h-2V9h-1V4h1V2z" />
        </svg>
      );
    case 'scroll':
      return (
        <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges" aria-hidden="true">
          <path fill={fill} d="M3 2h9v2h2v3h-2v5h1v2H4v-2H2V9h1V2z" />
          <rect x="5" y="5" width="5" height="1" fill="#FFFFFF" />
          <rect x="5" y="8" width="5" height="1" fill="#FFFFFF" />
          <rect x="5" y="10" width="3" height="1" fill="#FFFFFF" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges" aria-hidden="true">
          <rect x="2" y="2" width="12" height="12" fill={fill} />
          <rect x="4" y="4" width="8" height="2" fill="#FFFFFF" opacity="0.7" />
          <rect x="4" y="8" width="6" height="2" fill="#FFFFFF" opacity="0.7" />
        </svg>
      );
  }
};
