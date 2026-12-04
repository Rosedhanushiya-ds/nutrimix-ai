import React from 'react';
import { motion, MotionConfig } from 'motion/react';

interface LogoCowAnimationProps {
  variant?: 'crest' | 'scene';
  className?: string;
}

/**
 * Vector cartoon animation inspired directly by the NutriMix logo cow,
 * golden millet stalk, feed bowl, and twin sprout leaves.
 * Uses GPU-composited transforms and opacity only.
 */
export const LogoCowAnimation: React.FC<LogoCowAnimationProps> = ({
  variant = 'scene',
  className = '',
}) => {
  if (variant === 'crest') {
    return (
      <MotionConfig reducedMotion="user">
        <div
          className={`relative inline-flex items-center justify-center rounded-full bg-[#F2F7F0] border border-emerald-200/80 overflow-hidden select-none shrink-0 ${
            className || 'w-12 h-12'
          }`}
          aria-hidden="true"
        >
        <svg viewBox="0 0 120 120" className="w-full h-full">
          {/* Top sweeping green logo arc */}
          <motion.path
            d="M22 46 C34 16, 86 16, 98 46"
            fill="none"
            stroke="#58B012"
            strokeWidth="5"
            strokeLinecap="round"
            animate={{ opacity: [0.8, 1, 0.8] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
          />

          {/* Subtle golden millet leaf on left */}
          <motion.g
            style={{ originX: '24px', originY: '92px' }}
            animate={{ rotate: [-3, 3, -3] }}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          >
            <path
              d="M24 88 Q18 68 28 48"
              fill="none"
              stroke="#F3B71A"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <ellipse cx="22" cy="66" rx="4.5" ry="2.6" transform="rotate(-35 22 66)" fill="#F3B71A" />
            <ellipse cx="28" cy="58" rx="4.5" ry="2.6" transform="rotate(28 28 58)" fill="#F3B71A" />
            <ellipse cx="25" cy="49" rx="4" ry="2.4" transform="rotate(-15 25 49)" fill="#F3B71A" />
          </motion.g>

          {/* Animated Cow Head Group */}
          <motion.g
            style={{ originX: '64px', originY: '72px' }}
            animate={{ rotate: [0, -2, 1.2, 0], y: [0, 1.4, 0] }}
            transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
          >
            {/* Neck & shoulder base */}
            <path
              d="M42 104 C44 84, 52 76, 64 76 C77 76, 84 85, 86 104 Z"
              fill="#0B4F19"
            />

            {/* Left Ear (with gentle wiggle) */}
            <motion.path
              d="M46 53 C34 48, 28 54, 33 61 C38 65, 45 61, 48 58 Z"
              fill="#0B4F19"
              style={{ originX: '47px', originY: '56px' }}
              animate={{ rotate: [0, -7, 2, 0] }}
              transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
            />

            {/* Right Ear (with staggered wiggle) */}
            <motion.path
              d="M82 53 C94 48, 100 54, 95 61 C90 65, 83 61, 80 58 Z"
              fill="#0B4F19"
              style={{ originX: '81px', originY: '56px' }}
              animate={{ rotate: [0, 7, -2, 0] }}
              transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
            />

            {/* Horns */}
            <path
              d="M52 44 C49 35, 53 31, 56 35 C56 39, 55 42, 56 44 Z"
              fill="#0B4F19"
            />
            <path
              d="M76 44 C79 35, 75 31, 72 35 C72 39, 73 42, 72 44 Z"
              fill="#0B4F19"
            />

            {/* Main Cow Head */}
            <path
              d="M46 54 C46 42, 82 42, 82 54 C84 64, 80 76, 75 84 C71 91, 57 91, 53 84 C48 76, 44 64, 46 54 Z"
              fill="#0B4F19"
            />

            {/* Classic NutriMix Logo White Forehead & Nose Blaze */}
            <path
              d="M64 46 C69 46, 73 51, 70 59 C68 65, 69 72, 73 78 C75 82, 72 88, 64 88 C56 88, 53 82, 55 78 C59 72, 60 65, 58 59 C55 51, 59 46, 64 46 Z"
              fill="#FFFFFF"
            />

            {/* Eyes with gentle natural blink */}
            <motion.g
              style={{ originY: '60px' }}
              animate={{ scaleY: [1, 1, 0.12, 1, 1] }}
              transition={{
                duration: 4.5,
                times: [0, 0.44, 0.48, 0.52, 1],
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            >
              <circle cx="55" cy="60" r="2.7" fill="#FFFFFF" />
              <circle cx="55.4" cy="60" r="1.4" fill="#0B4F19" />
              <circle cx="73" cy="60" r="2.7" fill="#FFFFFF" />
              <circle cx="72.6" cy="60" r="1.4" fill="#0B4F19" />
            </motion.g>

            {/* Muzzle / Chew Motion */}
            <motion.g
              style={{ originX: '64px', originY: '82px' }}
              animate={{ y: [0, 0.9, 0], scaleX: [1, 1.03, 1] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            >
              <ellipse cx="64" cy="82" rx="10" ry="6.2" fill="#E8F3E5" stroke="#0B4F19" strokeWidth="1.5" />
              <circle cx="60" cy="81.5" r="1.4" fill="#0B4F19" />
              <circle cx="68" cy="81.5" r="1.4" fill="#0B4F19" />
              <path
                d="M61 84.8 Q64 86.6 67 84.8"
                fill="none"
                stroke="#0B4F19"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            </motion.g>
          </motion.g>

          {/* Bottom Leaf Green Swoosh */}
          <path
            d="M14 97 Q58 88 106 101"
            fill="none"
            stroke="#58B012"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </svg>
        </div>
      </MotionConfig>
    );
  }

  // 'scene': Clean, sorted horizontal NutriMix cow + millet + feed bowl scene
  return (
    <MotionConfig reducedMotion="user">
      <div
        className={`relative select-none flex items-center justify-center ${className || 'w-32 h-16'}`}
        aria-hidden="true"
      >
      <svg viewBox="0 0 240 120" className="w-full h-full overflow-visible">
        {/* Top Green Logo Arc */}
        <motion.path
          d="M58 44 C78 10, 148 10, 168 42"
          fill="none"
          stroke="#58B012"
          strokeWidth="4.5"
          strokeLinecap="round"
          animate={{ opacity: [0.78, 1, 0.78] }}
          transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* Golden Bajra / Millet Stalk (left) */}
        <motion.g
          style={{ originX: '44px', originY: '98px' }}
          animate={{ rotate: [-2.5, 2.5, -2.5] }}
          transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
        >
          <path
            d="M44 96 C34 72, 40 44, 58 24"
            fill="none"
            stroke="#F3B71A"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <ellipse cx="38" cy="64" rx="7" ry="3.5" transform="rotate(-35 38 64)" fill="#F3B71A" />
          <ellipse cx="48" cy="58" rx="7" ry="3.5" transform="rotate(28 48 58)" fill="#F3B71A" />
          <ellipse cx="41" cy="48" rx="6.5" ry="3.4" transform="rotate(-32 41 48)" fill="#F3B71A" />
          <ellipse cx="52" cy="42" rx="6.5" ry="3.4" transform="rotate(28 52 42)" fill="#F3B71A" />
          <ellipse cx="48" cy="32" rx="6" ry="3.2" transform="rotate(-24 48 32)" fill="#F3B71A" />
          <ellipse cx="58" cy="25" rx="5.5" ry="3" transform="rotate(15 58 25)" fill="#F3B71A" />
          {/* Fresh green base leaf */}
          <path
            d="M44 96 C28 84, 24 66, 28 52 C32 66, 36 80, 48 94 Z"
            fill="#58B012"
          />
        </motion.g>

        {/* Animated Cartoon Cow Character */}
        <motion.g
          style={{ originX: '98px', originY: '92px' }}
          animate={{ rotate: [0, 2.2, 0, -1, 0], y: [0, 1.5, 0] }}
          transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
        >
          {/* Cow Neck / Shoulder */}
          <path
            d="M66 102 C68 80, 78 70, 92 70 C106 70, 114 82, 118 100 Z"
            fill="#0B4F19"
          />
          <path
            d="M84 99 C86 87, 91 81, 98 81 C103 81, 108 87, 109 98 Z"
            fill="#FFFFFF"
          />

          {/* Left Ear */}
          <motion.path
            d="M78 46 C64 40, 56 48, 62 56 C68 61, 77 56, 80 52 Z"
            fill="#0B4F19"
            style={{ originX: '79px', originY: '49px' }}
            animate={{ rotate: [0, -7, 2, 0] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
          />

          {/* Right Ear */}
          <motion.path
            d="M116 46 C129 40, 136 48, 130 56 C124 61, 117 56, 114 52 Z"
            fill="#0B4F19"
            style={{ originX: '115px', originY: '49px' }}
            animate={{ rotate: [0, 8, -2, 0] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut', delay: 0.35 }}
          />

          {/* Horns */}
          <path d="M84 36 C81 26, 86 22, 89 27 C89 31, 88 34, 89 36 Z" fill="#0B4F19" />
          <path d="M110 36 C113 26, 108 22, 105 27 C105 31, 106 34, 105 36 Z" fill="#0B4F19" />

          {/* Cow Head Contour */}
          <path
            d="M78 46 C78 33, 118 33, 118 46 C121 58, 119 72, 113 80 C108 86, 92 86, 86 80 C80 72, 76 58, 78 46 Z"
            fill="#0B4F19"
          />

          {/* White Blaze & Face Highlight */}
          <path
            d="M99 36 C106 36, 111 43, 107 52 C104 59, 106 66, 111 73 C114 78, 110 84, 101 84 C93 84, 90 78, 92 73 C95 66, 96 58, 93 51 C90 43, 93 36, 99 36 Z"
            fill="#FFFFFF"
          />

          {/* Eyes (Blink animation) */}
          <motion.g
            style={{ originY: '53px' }}
            animate={{ scaleY: [1, 1, 0.1, 1, 1] }}
            transition={{
              duration: 4.4,
              times: [0, 0.45, 0.49, 0.53, 1],
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          >
            <circle cx="88.5" cy="53" r="3" fill="#FFFFFF" />
            <circle cx="89.2" cy="53" r="1.6" fill="#0B4F19" />
            <circle cx="109.5" cy="53" r="3" fill="#FFFFFF" />
            <circle cx="108.8" cy="53" r="1.6" fill="#0B4F19" />
          </motion.g>

          {/* Muzzle / Gentle Chew */}
          <motion.g
            style={{ originX: '103px', originY: '75px' }}
            animate={{ y: [0, 1, 0], scaleX: [1, 1.04, 1] }}
            transition={{ duration: 1.7, repeat: Infinity, ease: 'easeInOut' }}
          >
            <ellipse
              cx="103"
              cy="76"
              rx="12.5"
              ry="7.5"
              fill="#F3F8F2"
              stroke="#0B4F19"
              strokeWidth="1.6"
            />
            <circle cx="98.5" cy="75.2" r="1.6" fill="#0B4F19" />
            <circle cx="107.5" cy="75.2" r="1.6" fill="#0B4F19" />
            <path
              d="M99.5 79 Q103 81.2 106.5 79"
              fill="none"
              stroke="#0B4F19"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </motion.g>
        </motion.g>

        {/* NutriMix Feed Bowl with Golden Pellets (right) */}
        <g>
          {/* Floating Nutrition Badge / Tablet motif from logo */}
          <motion.g
            animate={{ y: [0, -2.2, 0] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
          >
            <rect
              x="148"
              y="36"
              width="48"
              height="28"
              rx="5"
              fill="#FFFFFF"
              stroke="#0B4F19"
              strokeWidth="2.2"
            />
            <rect x="155" y="51" width="4" height="7" rx="1" fill="#4E9F14" />
            <rect x="161" y="48" width="4" height="10" rx="1" fill="#4E9F14" />
            <rect x="167" y="44" width="4" height="14" rx="1" fill="#4E9F14" />
            <circle cx="183" cy="50" r="6.5" fill="#4E9F14" />
            <path
              d="M179.8 50 L182 52.3 L186.2 47.8"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </motion.g>

          {/* Feed Pellet Mound */}
          <path
            d="M144 76 C152 63, 192 63, 200 76 Z"
            fill="#C88221"
          />
          <circle cx="162" cy="71" r="2.2" fill="#F3B71A" />
          <circle cx="171" cy="68.5" r="2.3" fill="#F3B71A" />
          <circle cx="180" cy="71" r="2.1" fill="#F3B71A" />
          <circle cx="154" cy="73" r="1.9" fill="#E39D23" />
          <circle cx="188" cy="73.5" r="2" fill="#E39D23" />

          {/* Dark Green Feed Bowl */}
          <path
            d="M136 74 L208 74 C206 91, 194 97, 172 97 C150 97, 138 91, 136 74 Z"
            fill="#0B4F19"
          />
          <ellipse cx="172" cy="74" rx="36" ry="3.2" fill="none" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.7" />
        </g>

        {/* Twin Sprout Leaves (right) */}
        <motion.g
          style={{ originX: '216px', originY: '94px' }}
          animate={{ rotate: [-3, 3, -3] }}
          transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
        >
          <path
            d="M216 94 C216 80, 224 72, 232 68 C230 82, 224 90, 216 94 Z"
            fill="#58B012"
          />
          <path
            d="M216 94 C212 83, 206 78, 201 76 C203 86, 208 91, 216 94 Z"
            fill="#0B4F19"
          />
        </motion.g>

        {/* Sweeping Green Base Swash */}
        <path
          d="M38 98 Q125 83 220 103"
          fill="none"
          stroke="#0B4F19"
          strokeWidth="4"
          strokeLinecap="round"
        />
        </svg>
      </div>
    </MotionConfig>
  );
};
