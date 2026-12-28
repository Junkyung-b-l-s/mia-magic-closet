import { useId } from "react";
import { dragonLevel } from "./journey";

// Each hatchling has its own crest, freckles, horns and wing membrane.
const colors = [
  ["#ffc03f", "#ee6046", "#ffdb74", "#984131"],
  ["#c490ff", "#8043cc", "#ff9fcb", "#4f2b76"],
  ["#fff7ed", "#e69bba", "#89cfff", "#904979"],
  ["#5c7dd0", "#35367b", "#ff7691", "#292452"],
  ["#67eaca", "#299fa6", "#ffd762", "#155374"],
  ["#ffeba0", "#e9a323", "#6bdac2", "#884e2d"],
];
export function Dragon({ which = 0, hearts = 0 }: { which?: number; hearts?: number }) {
  const level = dragonLevel(hearts);
  const id = useId().replace(/:/g, "");
  const [top, low, accent, ink] = colors[which] ?? colors[0];
  const coat = "url(#" + id + ")";
  return (
    <svg viewBox="0 0 180 152" className="q-hatchling" data-growth={level} aria-hidden="true">
      <defs>
        <radialGradient id={id} cx=".35" cy=".24" r=".79">
          <stop stopColor={top} />
          <stop offset=".7" stopColor={top} />
          <stop offset="1" stopColor={low} />
        </radialGradient>
      </defs>
      <ellipse cx="92" cy="141" rx="58" ry="6" fill="#3d1b6628" />
      <g stroke={ink} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
        <g className="d-tail">
          <path d="M88 132C152 158 172 109 151 100C157 116 130 128 104 104Z" fill={coat} />
          <path d="M151 103Q145 88 161 79L159 88Q169 88 172 100Q157 97 151 103Z" fill={accent} />
        </g>
        <g className="d-wings" fill={accent}>
          <path d="M75 113Q37 72 12 83Q20 88 17 99Q33 98 30 112Q50 108 48 123Z" />
          <path d="M98 113Q121 62 162 60Q157 75 164 78Q142 80 146 93Q134 89 132 108Z" />
          <path d="M106 109Q120 82 148 69M107 108L142 83M61 110Q49 94 25 88" strokeWidth="1.4" fill="none" />
        </g>
        <ellipse cx="86" cy="108" rx="40" ry="34" fill={coat} />
        <ellipse cx="80" cy="114" rx="23" ry="26" fill="#fff3cd" />
        <path d="M67 117Q80 124 95 117M70 128Q81 133 91 128" strokeWidth="1.3" stroke="#daa66a" fill="none" />
        <path d="M64 101Q40 95 50 114Q60 122 66 109M104 102Q126 96 119 115Q105 122 102 108" fill={coat} />
        {[57, 110].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy="134" rx="17" ry="10" fill={coat} />
            <path d={"M" + (x - 8) + " 142v-4m8 5v-5"} opacity=".6" />
          </g>
        ))}
        {level >= 1 && (
          <g className="d-scarf" fill="#ff5c77">
            <path d="M54 88Q83 100 114 88L118 101Q89 119 50 101Z" />
            <path d="M97 102L113 97Q114 116 141 119L130 125L132 136Q103 133 97 102Z" />
            <path d="M57 98Q82 109 104 99M118 118l-7 8" stroke="#ffe7a8" strokeWidth="4" fill="none" />
            <circle cx="102" cy="101" r="7" fill="#ffcf47" />
          </g>
        )}
        <g className="d-head">
          <path
            fill="#ffe095"
            d={
              which % 2
                ? "M50 47Q30 33 39 9Q44 24 66 29ZM98 29Q126 24 134 5Q139 32 112 45Z"
                : "M44 44Q30 29 37 13Q46 28 60 28ZM98 32L132 9Q133 32 113 43Z"
            }
          />
          <path
            fill={accent}
            d={
              [
                "M64 25Q45 1 75 14L84 3L96 27Z",
                "M64 30Q59 9 75 18Q91 -7 90 16Q111 12 97 30Z",
                "M65 33Q51 19 65 14Q82 -5 92 16Q111 23 97 34Z",
              ][which % 3]
            }
          />
          <path
            fill={coat}
            d="M41 52Q31 36 12 39Q16 54 35 66L30 72Q41 97 79 98Q129 101 133 67Q152 60 154 34Q139 34 124 48Q106 20 77 23Q49 24 41 52Z"
          />
          <path d="M40 53L23 45M127 53L144 43" opacity=".55" />
          <path d="M58 41L68 36M94 36L104 41" strokeWidth={3} fill="none" />
          <g className="d-eyes">
            {[58, 103].map((x) => (
              <g key={x} stroke="none">
                <ellipse cx={x} cy="59" rx="12.5" ry="16" fill="white" />
                <ellipse cx={x - 1} cy="60" rx="10.7" ry="14" fill="#39203e" />
                <path d={"M" + (x - 9) + " 65q8 7 16 0q-7 14-16 0"} fill={accent} />
                <circle cx={x - 4} cy="54" r="4.5" fill="white" />
                <circle cx={x + 4} cy="59" r="1.8" fill="white" />
              </g>
            ))}
          </g>
          <g fill="#ff8e95" stroke="none" opacity=".75">
            <ellipse cx="44" cy="76" rx="8" ry="4" />
            <ellipse cx="116" cy="76" rx="8" ry="4" />
          </g>
          <path
            d="M55 83Q56 69 80 70Q103 69 105 83Q104 97 80 97Q55 95 55 83Z"
            fill="#fff5da"
            strokeWidth="1.2"
          />
          <path d="M71 77l-1-1M89 77l1-1M72 84Q80 93 89 84" fill="none" />
          <path
            d={which < 3 ? "M80 27l5 7-5 6-5-6Z" : "M80 24l3 5 6 1-5 5 1 6-5-3-6 3 1-6-5-5 6-1Z"}
            fill={accent}
            strokeWidth="1.3"
          />
        </g>
        {level >= 2 && (
          <g transform="translate(54 -6) rotate(-6 28 20)" className="d-tiny-crown">
            <path d="M6 31L0 5L16 15L28 1L40 15L56 5L50 31Z" fill="#ffcf39" />
            <path d="M8 25H49" fill="none" stroke="#fff5b3" strokeWidth="5" />
            <path d="M28 9L35 18L28 26L21 18Z" fill="#ff6b93" strokeWidth="1.5" />
          </g>
        )}
        {level >= 3 && (
          <g className="d-sparkles" fill="#ffde37" stroke="#fff0a9" strokeWidth="2">
            <path d="M10 5L14 17L25 22L14 26L10 40L6 26L-5 22L6 17Z" />
            <path d="M161 5L164 16L173 20L164 23L161 35L157 23L148 20L157 16Z" />
            <path d="M9 99L14 112L22 116L14 119L9 132L5 119L-3 116L5 112Z" />
          </g>
        )}
      </g>
    </svg>
  );
}
