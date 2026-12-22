interface AtmosphereSceneProps {
  theme: 'dark' | 'light';
}

export function AtmosphereScene({ theme }: AtmosphereSceneProps) {
  if (theme === 'dark') {
    return (
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        {/* Rich vivid emerald & mint aurora borealis glows across the night sky */}
        <div
          className="aurora-band-a absolute -left-[18%] -top-[10%] h-[68vh] w-[105vw] rounded-full opacity-75 blur-[72px]"
          style={{
            background:
              'radial-gradient(ellipse 72% 46% at 48% 52%, rgba(34, 232, 152, 0.56) 0%, rgba(16, 185, 129, 0.34) 44%, rgba(20, 184, 166, 0.14) 68%, transparent 80%)',
          }}
        />
        <div
          className="aurora-band-b absolute -right-[16%] top-[2%] h-[60vh] w-[88vw] rounded-full opacity-70 blur-[76px]"
          style={{
            background:
              'radial-gradient(ellipse 68% 42% at 52% 48%, rgba(74, 244, 172, 0.48) 0%, rgba(52, 211, 153, 0.28) 45%, rgba(56, 189, 248, 0.16) 68%, transparent 78%)',
          }}
        />
        <div
          className="aurora-band-c absolute left-[8%] top-[10%] h-[50vh] w-[82vw] rounded-full opacity-65 blur-[64px]"
          style={{
            background:
              'radial-gradient(ellipse 74% 38% at 50% 50%, rgba(16, 240, 160, 0.44) 0%, rgba(5, 150, 105, 0.3) 50%, rgba(167, 139, 250, 0.12) 70%, transparent 82%)',
          }}
        />

        {/* Full-screen widescreen vivid green aurora curtains, moon, stars, and mountains */}
        <svg
          viewBox="0 0 1440 900"
          className="relative h-full w-full"
          preserveAspectRatio="xMidYMax slice"
          fill="none"
        >
          <defs>
            <linearGradient id="aurora-curtain-1" x1="0%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="#26F2A2" stopOpacity="0.48" />
              <stop offset="40%" stopColor="#10B981" stopOpacity="0.34" />
              <stop offset="72%" stopColor="#2DD4BF" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#020407" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="aurora-curtain-2" x1="0%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="#6EE7B7" stopOpacity="0.42" />
              <stop offset="44%" stopColor="#34D399" stopOpacity="0.28" />
              <stop offset="78%" stopColor="#5EB8FF" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#020407" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="aurora-curtain-3" x1="0%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="#00F5A0" stopOpacity="0.36" />
              <stop offset="52%" stopColor="#10B981" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#020407" stopOpacity="0" />
            </linearGradient>
            <filter id="aurora-soft" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="20" />
            </filter>
          </defs>

          {/* Multi-layer flowing green aurora curtains */}
          <g filter="url(#aurora-soft)" className="aurora-wave">
            <path
              d="M-80 430 Q180 230 430 340 T960 220 T1520 320 L1520 10 Q1000 -20 520 110 T-80 75 Z"
              fill="url(#aurora-curtain-1)"
            />
            <path
              d="M-60 495 Q240 295 570 390 T1120 265 T1520 365 L1520 95 Q1060 60 610 170 T-60 155 Z"
              fill="url(#aurora-curtain-2)"
              opacity="0.92"
            />
            <path
              d="M-40 365 Q280 215 620 295 T1220 185 T1500 280 L1500 35 Q1040 15 600 95 T-40 50 Z"
              fill="url(#aurora-curtain-3)"
              opacity="0.88"
            />
          </g>

          {/* Starfield */}
          <circle cx="110" cy="92" r="1.8" fill="#FFFFFF" fillOpacity="0.82" />
          <circle cx="218" cy="144" r="1.3" fill="#FFFFFF" fillOpacity="0.62" />
          <circle cx="326" cy="70" r="1.5" fill="#A7F3D0" fillOpacity="0.66" />
          <circle cx="448" cy="126" r="1.4" fill="#FFFFFF" fillOpacity="0.66" />
          <circle cx="562" cy="58" r="1.6" fill="#FFFFFF" fillOpacity="0.56" />
          <circle cx="690" cy="112" r="1.2" fill="#FFFFFF" fillOpacity="0.62" />
          <circle cx="812" cy="64" r="1.6" fill="#6EE7B7" fillOpacity="0.62" />
          <circle cx="944" cy="138" r="1.5" fill="#FFFFFF" fillOpacity="0.58" />
          <circle cx="1068" cy="78" r="1.8" fill="#FFFFFF" fillOpacity="0.74" />
          <circle cx="1182" cy="158" r="1.2" fill="#FFFFFF" fillOpacity="0.58" />
          <circle cx="1328" cy="96" r="1.6" fill="#FFFFFF" fillOpacity="0.68" />
          <circle cx="88" cy="242" r="1.4" fill="#FFFFFF" fillOpacity="0.52" />
          <circle cx="284" cy="276" r="1.2" fill="#A7F3D0" fillOpacity="0.52" />
          <circle cx="512" cy="228" r="1.3" fill="#34D399" fillOpacity="0.58" />
          <circle cx="892" cy="244" r="1.2" fill="#FFFFFF" fillOpacity="0.48" />
          <circle cx="1120" cy="286" r="1.4" fill="#FFFFFF" fillOpacity="0.5" />
          <circle cx="1364" cy="236" r="1.5" fill="#A7F3D0" fillOpacity="0.58" />

          {/* Glowing crescent moon */}
          <g transform="translate(1210, 148)">
            <circle cx="0" cy="0" r="46" fill="#FFFFFF" fillOpacity="0.94" />
            <circle cx="18" cy="-10" r="39" fill="#071216" />
          </g>

          {/* Subtle green-tinted distant mountain silhouette over midnight black */}
          <path
            d="M0 618 L142 522 L286 588 L468 488 L644 574 L812 496 L1018 584 L1196 476 L1342 558 L1440 508 L1440 900 L0 900 Z"
            fill="#0D191E"
            fillOpacity="0.88"
          />
          {/* Mid mountain range */}
          <path
            d="M0 676 L184 592 L352 652 L548 576 L748 648 L956 566 L1164 646 L1312 586 L1440 638 L1440 900 L0 900 Z"
            fill="#070B11"
            fillOpacity="0.96"
          />
          {/* Foreground midnight black ridge */}
          <path
            d="M0 734 Q240 684 520 726 T1040 718 T1440 708 L1440 900 L0 900 Z"
            fill="#020306"
          />

          {/* Pine tree silhouettes left & right */}
          <g fill="#020306">
            <path d="M46 730 L62 648 L78 730 Z" />
            <path d="M74 726 L94 612 L114 726 Z" />
            <path d="M110 722 L124 662 L138 722 Z" />
            <path d="M148 720 L162 646 L176 720 Z" />
            <path d="M1236 716 L1254 636 L1272 716 Z" />
            <path d="M1268 716 L1290 604 L1312 716 Z" />
            <path d="M1310 716 L1328 648 L1346 716 Z" />
            <path d="M1344 714 L1366 616 L1388 714 Z" />
          </g>
        </svg>
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
      {/* Soft warm peach sun glow aligned with the upper-right sun */}
      <div
        className="absolute right-[8%] top-[6%] h-72 w-72 rounded-full opacity-55 blur-3xl"
        style={{ background: 'radial-gradient(circle, var(--peach) 0%, transparent 70%)' }}
      />

      <svg
        viewBox="0 0 1440 900"
        className="h-full w-full"
        preserveAspectRatio="xMidYMax slice"
        fill="none"
      >
        {/* Warm horizon wave */}
        <path
          d="M0 470 Q720 385 1440 470 L1440 680 L0 680 Z"
          fill="#FFA586"
          fillOpacity="0.22"
        />

        {/* Sun disc positioned identically to the crescent moon in Night mode */}
        <g transform="translate(1210, 148)">
          <circle cx="0" cy="0" r="68" fill="#FFA586" fillOpacity="0.32" />
          <circle cx="0" cy="0" r="54" fill="#FFFFFF" fillOpacity="0.55" />
          <circle cx="0" cy="0" r="46" fill="#FFA586" fillOpacity="0.95" />
        </g>

        {/* Drifting birds */}
        <g stroke="#541A2E" strokeWidth="2.4" strokeLinecap="round" strokeOpacity="0.55" fill="none">
          <path d="M1082 198 Q1091 188 1100 198 Q1109 188 1118 198" />
          <path d="M1126 164 Q1133 156 1140 164 Q1147 156 1154 164" />
          <path d="M622 452 Q631 442 640 452 Q649 442 658 452" />
          <path d="M684 416 Q692 407 700 416 Q708 407 716 416" />
          <path d="M754 440 Q763 430 772 440 Q781 430 790 440" />
        </g>

        {/* Distant warm ridge */}
        <path
          d="M0 612 L182 528 L382 588 L592 504 L824 584 L1038 512 L1242 578 L1440 520 L1440 900 L0 900 Z"
          fill="#B51A2B"
          fillOpacity="0.2"
        />
        {/* Wine sunset ridge */}
        <path
          d="M0 662 L212 578 L428 640 L664 562 L898 636 L1124 566 L1328 628 L1440 594 L1440 900 L0 900 Z"
          fill="#541A2E"
          fillOpacity="0.34"
        />
        {/* Lower navy mountain framing */}
        <path
          d="M0 704 Q280 644 588 696 T1168 684 T1440 676 L1440 900 L0 900 Z"
          fill="#242F49"
          fillOpacity="0.92"
        />
        {/* Lake highlight ribbon */}
        <path
          d="M620 708 Q720 692 804 714 Q712 746 668 784 Q634 824 786 882 L610 882 Q552 820 616 774 Q662 738 620 708 Z"
          fill="#384358"
          fillOpacity="0.6"
        />
        {/* Foreground pine shore */}
        <path
          d="M0 748 Q280 700 620 742 T1440 726 L1440 900 L0 900 Z"
          fill="#161E2F"
        />
        <g fill="#161E2F">
          <path d="M52 742 L74 636 L96 742 Z" />
          <path d="M92 738 L112 658 L132 738 Z" />
          <path d="M132 736 L148 672 L164 736 Z" />
          <path d="M1268 726 L1288 624 L1308 726 Z" />
          <path d="M1308 724 L1334 598 L1360 724 Z" />
          <path d="M1356 724 L1376 646 L1396 724 Z" />
        </g>
      </svg>
    </div>
  );
}
