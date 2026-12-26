import { memo } from "react";

// Orthographic view of the chassis, electronics and glass in the same local plane.
const plane = "matrix(.866 -.205 .5 .355 0 0)";
const pins = Array.from({ length: 14 }, (_, i) => i * 4 - 26);
const corners = [
  [-151, -63],
  [-151, 63],
  [151, -63],
  [151, 63],
];
function CircuitBoard() {
  return (
    <g strokeWidth="1.2" stroke="#43c5ff" fill="none">
      <rect
        x="-166"
        y="-76"
        width="332"
        height="152"
        rx="22"
        fill="#052457"
        strokeWidth="2.4"
      />
      <rect
        x="-161"
        y="-71"
        width="322"
        height="142"
        rx="19"
        fill="url(#circuit-mesh)"
      />
      <path d="M-135 -61H85L112 -34H143M-141 57H84L109 32H156M-145 -35H-85L-73 -47H64L94 -16H150M-150 45H-70L-59 34H82L109 7H146" />
      {pins.map((p, i) => (
        <g key={p}>
          <path
            d={`M-125 ${p}h${15 + i * 2}l21 21H82l25 -25h24`}
            opacity=".65"
          />
          <circle cx="-128" cy={p} r="1" />
        </g>
      ))}
      {[-137, -118, 97, 119].map((x) => (
        <g key={x}>
          <rect x={x} y="-55" width="15" height="25" rx="2" fill="#082052" />
          <rect x={x} y="35" width="14" height="16" rx="2" fill="#104493" />
        </g>
      ))}
      <g transform="translate(-56)">
        <rect
          x="-49"
          y="-61"
          width="112"
          height="122"
          rx="9"
          fill="#081c4e"
          stroke="#4488ff"
          strokeWidth="3"
        />
        {Array.from({ length: 10 }, (_, i) => (
          <circle
            key={i}
            r={46 - i * 2.3}
            stroke={i % 3 ? "#3694ff" : "#75faff"}
          />
        ))}
        <circle r="17" fill="#075fba" strokeWidth="2" />
        <path d="M-9 0H9M0 -9V9" stroke="#d6ffff" />
      </g>
      <g transform="translate(53 0)">
        <rect
          x="-36"
          y="-36"
          width="72"
          height="72"
          rx="6"
          fill="#040f2c"
          strokeWidth="3"
        />
        {pins.map((p) => (
          <path
            key={p}
            d={`M${p} -43v9M${p} 34v9M-43 ${p}h9M34 ${p}h9`}
            strokeWidth="2.5"
            stroke="#94f8ff"
          />
        ))}
        <rect
          x="-29"
          y="-29"
          width="58"
          height="58"
          rx="4"
          fill="url(#chip-face)"
        />
        <path
          d="M-22 0h10l6-16 9 32 6-22 4 6h10"
          strokeWidth="4"
          stroke="white"
        />
      </g>
      {[
        [119, -6],
        [140, 13],
        [140, -25],
      ].map(([x, y]) => (
        <g key={y} transform={`translate(${x} ${y})`}>
          <circle r="15" fill="#041236" strokeWidth="3" />
          <circle r="10" fill="url(#lens)" stroke="#4164dc" />
          <circle cx="-3" cy="-2" r="2.4" fill="white" />
        </g>
      ))}
    </g>
  );
}

function Phone() {
  return (
    <>
      <g transform="translate(0 42)">
        <g transform={plane}>
          <rect
            x="-174"
            y="-82"
            width="348"
            height="164"
            rx="27"
            stroke="#159bff"
            strokeWidth="4"
            fill="#08246e"
          />
        </g>
      </g>
      {Array.from({ length: 12 }, (_, i) => (
        <g key={i} transform={`translate(0 ${41 - i}) ${plane}`}>
          <rect
            x="-175"
            y="-83"
            width="350"
            height="166"
            rx="27"
            fill="url(#metal-rim)"
          />
        </g>
      ))}
      <g transform={`translate(0 29) ${plane}`}>
        <rect
          x="-175"
          y="-83"
          width="350"
          height="166"
          rx="27"
          stroke="#7aeeff"
          strokeWidth="2"
          fill="#0b2760"
        />
        <rect
          x="-168"
          y="-76"
          width="336"
          height="152"
          rx="23"
          stroke="#2a7aff"
          strokeWidth="3"
          fill="url(#circuit-mesh)"
        />
        {corners.map(([x, y]) => (
          <circle key={x + ":" + y} cx={x} cy={y} r={5} fill="#77dfff" />
        ))}
      </g>
      <path
        d="m-171 37 14 10m3 2 3 2m2 1 3 2m2 1 3 2m2 2 3 2m3 2 3 2m2 1 3 2m3 2 3 2m2 2 3 2m3 2 3 2"
        strokeWidth="4"
        stroke="#000d36"
        strokeLinecap="round"
      />
      <path
        d="m26 67 23-5m10-2 19-4"
        stroke="#83dfff"
        strokeWidth="4"
        strokeLinecap="round"
      />
      {corners.map(([x, y]) => (
        <path
          key={x + ":" + y}
          d={`M${x * 0.866 + y * 0.5} ${-x * 0.205 + y * 0.355 + 29}v-64`}
          stroke="#6deaff"
          strokeWidth=".85"
          strokeDasharray="2 3"
        />
      ))}
      <g className="projection-board">
        <g transform={`translate(0 4) ${plane}`}>
          <rect
            x="-166"
            y="-76"
            width="332"
            height="152"
            rx="22"
            stroke="#256cff"
            strokeWidth="6"
            fill="#1b61ce"
          />
        </g>
        <g transform={plane}>
          <CircuitBoard />
        </g>
      </g>
      <g className="projection-glass">
        <g transform={`translate(0 -27) ${plane}`}>
          <rect
            x="-175"
            y="-83"
            width="350"
            height="166"
            rx="27"
            fill="url(#optical-glass)"
            stroke="#078dff"
            strokeWidth="4"
          />
        </g>
        <g transform={`translate(0 -32) ${plane}`}>
          <rect
            x="-175"
            y="-83"
            width="350"
            height="166"
            rx="27"
            stroke="#9bfbff"
            strokeWidth="2.6"
            fill="url(#optical-glass)"
          />
          <rect
            x="-168"
            y="-76"
            width="336"
            height="152"
            rx="22"
            stroke="#31eaff"
            strokeWidth="1.8"
            fill="none"
          />
          <path
            d="M-135 -76h18l-52 103V-9ZM-88 -76h64L-102 76h-54ZM-15 -76H-6L-84 76h-9Z"
            fill="#77dbff"
            opacity=".13"
          />
          <rect
            x="145"
            y="-24"
            width="12"
            height="48"
            rx="6"
            fill="#041d48"
            stroke="#61c6ff"
          />
          <path
            stroke="#aeffff"
            strokeWidth="3"
            strokeLinecap="round"
            d="M-156 -23v46"
          />
        </g>
      </g>
    </>
  );
}

export const DeviceProjection = memo(function DeviceProjection() {
  return (
    <svg
      className="projection"
      aria-hidden="true"
      viewBox="-540 -104 1080 208"
      fill="none"
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <linearGradient id="metal-rim">
          <stop stopColor="#1251ad" />
          <stop offset=".14" stopColor="#58c4ff" />
          <stop offset=".19" stopColor="#1274ff" />
          <stop offset=".22" stopColor="#b6ffff" />
          <stop offset=".28" stopColor="#0b60eb" />
          <stop offset=".7" stopColor="#0d289a" />
          <stop offset=".97" stopColor="#61d5ff" />
          <stop offset="1" stopColor="#203ca5" />
        </linearGradient>
        <linearGradient id="optical-glass" x2=".9" y2=".25">
          <stop stopColor="#2ceaff" stopOpacity=".27" />
          <stop offset=".43" stopColor="#088bff" stopOpacity=".08" />
          <stop offset=".7" stopColor="#3940f4" stopOpacity=".19" />
          <stop offset="1" stopColor="#2cdbff" stopOpacity=".38" />
        </linearGradient>
        <linearGradient id="chip-face" x2="1" y2="1">
          <stop stopColor="#0af" />
          <stop offset="1" stopColor="#3338dd" />
        </linearGradient>
        <radialGradient id="lens">
          <stop stopColor="#466dff" />
          <stop offset="1" stopColor="#02071a" />
        </radialGradient>
        <pattern
          id="circuit-mesh"
          width="7"
          height="7"
          patternUnits="userSpaceOnUse"
        >
          <path d="M7 0H0V7" stroke="#248dfb" strokeWidth=".75" />
        </pattern>
        <linearGradient id="signal-path">
          <stop stopColor="#327eff" stopOpacity=".05" />
          <stop offset=".6" stopColor="#147aff" />
          <stop offset="1" stopColor="#65faff" />
        </linearGradient>
      </defs>
      {[-1, 1].map((side) => (
        <g key={side} transform={`scale(${side} ${side})`}>
          {Array.from({ length: 9 }, (_, i) => (
            <path
              key={i}
              d={`M-540 ${-80 + i * 9}h${158 + i * 5}l35 35h104l44 44h47`}
              stroke="url(#signal-path)"
              opacity={i === 4 ? 1 : 0.28}
              strokeWidth={i === 4 ? 2 : 1}
            />
          ))}
          <path
            className="signal-flare"
            d="M-540 -44h178l35 35h104l44 44h47"
            pathLength="100"
            stroke="#94fbff"
            strokeWidth="2"
            strokeDasharray="6 94"
          />
          <path
            d="M-540 66h190l39-39h77M-392 103h95l41-41h83M-342 -78h88l18 18h95"
            stroke="url(#signal-path)"
            opacity=".7"
          />
          {[-272, -408, -310].map((x, i) => (
            <g key={x} transform={`translate(${x} ${[-9, -44, 27][i]})`}>
              <circle r="10" fill="#168bff" opacity=".25" />
              <circle r="3" fill="#6defff" />
            </g>
          ))}
        </g>
      ))}
      <g transform="translate(0 22) scale(1 .302)" stroke="#338aff">
        <circle r="265" opacity=".48" />
        <circle r="244" strokeWidth="6" strokeDasharray="1.4 7" opacity=".86" />
        <circle
          r="223"
          strokeWidth="2.5"
          strokeDasharray="155 20 66 44 24 54"
          stroke="#4adfff"
          opacity=".8"
        />
        <circle r="202" opacity=".52" />
      </g>
      <g className="projection-device">
        <Phone />
      </g>
    </svg>
  );
});
