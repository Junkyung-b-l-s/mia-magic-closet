// The hand, shoulders, brows and crown are separately articulated.
export function King({ safe }: { safe: boolean }) {
  return (
    <svg className="rc-king-figure" viewBox="0 0 180 220" aria-hidden="true">
      <defs>
        <linearGradient id="royal-cape" x2=".32" y2="1">
          <stop stopColor="#ff9170" />
          <stop offset=".52" stopColor="#e02e4e" />
          <stop offset="1" stopColor="#731644" />
        </linearGradient>
        <linearGradient id="royal-gold" x2=".24" y2="1">
          <stop stopColor="#fffad9" />
          <stop offset=".38" stopColor="#ffdf52" />
          <stop offset=".76" stopColor="#ffad24" />
          <stop offset="1" stopColor="#bd5b22" />
        </linearGradient>
        <radialGradient id="royal-face" cx=".44" cy=".43" r=".6">
          <stop stopColor="#ffeec9" />
          <stop offset="1" stopColor="#f69873" />
        </radialGradient>
        <linearGradient id="royal-hair" y2="1" x2=".3">
          <stop stopColor="#ffcd89" />
          <stop offset=".53" stopColor="#d47232" />
          <stop offset="1" stopColor="#773030" />
        </linearGradient>
      </defs>
      <g stroke="#692844" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round">
        <path d="M47 122L31 194Q90 214 158 193L132 118Z" fill="url(#royal-cape)" />
        <path d="M35 188Q86 206 155 187" stroke="#fff3d9" strokeWidth="8" fill="none" />
        {[56, 108].map((x) => (
          <g transform={"translate(" + x + " 0)"} key={x}>
            <path fill="#482d51" d="M0 178H23L26 207Q24 214 -10 211Q-15 201 0 196Z" />
            <path fill="url(#royal-gold)" d="M-5 182H26V192H-4Z" />
          </g>
        ))}
        <path d="M45 125Q92 99 136 122L144 179Q98 194 42 181Z" fill="#326ab3" />
        <path d="M43 159Q88 165 140 158L142 173Q89 184 42 171Z" fill="#46234c" />
        <rect x="80" y="158" width="26" height="20" rx="5" fill="url(#royal-gold)" />
        <path d="M87 164h12v8H87Z" fill="#45d7bf" stroke="none" />
        <g className="rc-king-hand">
          <path fill="url(#royal-cape)" d="M70 119Q49 111 34 125L28 102L7 111Q15 169 60 151Z" />
          <path fill="url(#royal-face)" d="M13 110C-2 99 3 69 12 73Q18 71 20 85Q29 77 31 83Q34 90 28 105Z" />
          <path d="M4 111L31 98L38 113L9 126Z" fill="#fff3d9" />
        </g>
        <g fill="url(#royal-face)" className="rc-king-arm">
          <path d="M126 123Q158 118 157 164H135L115 141Z" fill="url(#royal-cape)" />
          <ellipse cx="147" cy="167" rx="13" ry="15" />
          <rect x="130" y="147" width="32" height="14" rx="6" fill="#fff3d9" />
        </g>
        <path d="M44 107Q23 119 41 132Q99 167 145 122Q163 108 132 102Z" fill="#fff8dc" />
        <g className="rc-king-face">
          <path d="M39 92Q21 39 71 41Q105 23 134 52Q154 66 134 98Z" fill="url(#royal-hair)" />
          <circle cx="132" cy="89" r="14" fill="url(#royal-face)" />
          <circle cx="44" cy="88" r="13" fill="url(#royal-face)" />
          <rect x="45" y="51" width="85" height="73" rx="32" fill="url(#royal-face)" />
          <path
            d="M47 90Q31 104 46 118Q44 126 59 128Q69 146 81 138Q90 157 117 130Q140 123 124 89Q88 121 47 90"
            fill="url(#royal-hair)"
          />
          {[65, 103].map((x) => (
            <g key={x}>
              <g className="rc-eyes" stroke="none">
                <ellipse cx={x} cy="85" rx="10" ry="13" fill="white" />
                <ellipse cx={x - 2} cy="86" rx="7.4" ry="10" fill="#402434" />
                <circle cx={x - 3.5} cy="82" r="3.1" fill="white" />
              </g>
              <path
                d={"M" + (x - 8) + " 69q6 -6 14 -2"}
                fill="none"
                stroke="#913e20"
                strokeWidth="5"
                transform={"rotate(" + (safe ? 0 : x < 90 ? -25 : 25) + " " + x + " 67)"}
              />
            </g>
          ))}
          <path d={safe ? "M72 107Q84 132 98 106Z" : "M79 113Q83 101 91 112Q94 119 82 119Z"} fill="#692844" />
          <path d="M74 116q10 8 19 0" stroke="#ff98a0" strokeWidth="3" fill="none" opacity={safe ? 1 : 0} />
          <path
            d="M83 97Q73 91 61 101Q48 111 41 103Q41 121 58 119Q72 118 83 106Q106 126 126 107Q117 109 107 99Q97 91 83 97Z"
            fill="#ffce8a"
          />
          <ellipse cx="82" cy="95" rx="11" ry="8" fill="#ff9d71" strokeWidth="1.6" />
          <g transform="rotate(-7 86 45)">
            <path d="M44 54L34 14L64 31L84 8L105 30L133 12L126 54Z" fill="url(#royal-gold)" />
            <path d="M40 50Q83 43 131 50L129 60Q81 55 42 61Z" fill="url(#royal-gold)" />
            <path d="M84 22L95 35L84 48L73 35Z" fill="#32dcdb" />
            <path d="M84 26L78 35L84 34Z" fill="white" stroke="none" />
            {[34, 84, 133].map((x, i) => (
              <circle cx={x} cy={i === 1 ? 8 : 13} r="6" key={x} fill="url(#royal-gold)" />
            ))}
          </g>
        </g>
      </g>
    </svg>
  );
}
