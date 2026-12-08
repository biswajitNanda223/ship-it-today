/* Small looping illustrations for the home page. Pure SVG + CSS, no JavaScript. */

export function HeroScene() {
  // paths are drawn once and reused by the animated packets
  const requests = [
    "M126 190H172",
    "M254 178L336 96",
    "M254 190H336",
    "M254 202L336 284",
    "M420 96L470 176",
    "M420 190H470",
    "M420 284L470 204",
  ];
  return (
    <svg
      className="hm-scene"
      viewBox="0 0 560 380"
      role="img"
      aria-label="A load balancer spreading requests across three servers and a database, with packets moving between them"
    >
      <defs>
        <pattern id="hm-dots" width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.2" className="hm-dot" />
        </pattern>
      </defs>
      <rect width="560" height="380" fill="url(#hm-dots)" />
      {requests.map((d) => (
        <path key={d} d={d} className="hm-wire" />
      ))}
      {/* tiles */}
      {[
        { x: 84, y: 190, l: "You", k: "user" },
        { x: 213, y: 190, l: "Balancer", k: "lb" },
        { x: 378, y: 90, l: "Server 1", k: "srv" },
        { x: 378, y: 190, l: "Server 2", k: "srv" },
        { x: 378, y: 290, l: "Server 3", k: "srv" },
        { x: 500, y: 190, l: "Database", k: "db" },
      ].map((n, i) => (
        <g key={n.l} transform={`translate(${n.x} ${n.y})`}>
          <g className="hm-node" style={{ animationDelay: `${i * 90}ms` }}>
            <rect
              className="hm-tile-shadow"
              x="-36"
              y="-26"
              width="84"
              height="56"
              rx="10"
              transform="translate(6 6)"
            />
            <rect className="hm-tile-body" x="-42" y="-30" width="84" height="56" rx="10" />
            <g className="hm-glyph">
              {n.k === "user" && (
                <>
                  <circle cx="0" cy="-8" r="6" />
                  <path d="M-13 14a13 11 0 0 1 26 0z" />
                </>
              )}
              {n.k === "lb" && <path d="M-16 0h10M-6 0l10-10h10M-6 0h20M-6 0l10 10h10" />}
              {n.k === "srv" && (
                <>
                  <rect x="-15" y="-14" width="30" height="9" rx="2" />
                  <rect x="-15" y="-2" width="30" height="9" rx="2" />
                  <rect x="-15" y="10" width="30" height="9" rx="2" />
                </>
              )}
              {n.k === "db" && (
                <>
                  <ellipse cx="0" cy="-12" rx="14" ry="5" />
                  <path d="M-14 -12v22c0 3 6 5 14 5s14-2 14-5v-22" />
                </>
              )}
            </g>
            <text y="54" textAnchor="middle" className="hm-label">
              {n.l}
            </text>
          </g>
        </g>
      ))}
      {/* packets */}
      {requests.map((d, i) => (
        <circle key={`p${d}`} r="5.5" className={`hm-packet${i % 3 === 2 ? " alt" : ""}`}>
          <animateMotion
            dur="2.2s"
            begin={`${(i * 0.31).toFixed(2)}s`}
            repeatCount="indefinite"
            path={d}
            keyPoints="0;1"
            keyTimes="0;1"
            calcMode="linear"
          />
          <animate
            attributeName="opacity"
            dur="2.2s"
            begin={`${(i * 0.31).toFixed(2)}s`}
            repeatCount="indefinite"
            values="0;1;1;0"
            keyTimes="0;0.1;0.85;1"
          />
        </circle>
      ))}
    </svg>
  );
}

export function ArtScale() {
  return (
    <svg className="hm-art" viewBox="0 0 200 140" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => (
        <rect
          key={i}
          className="hm-bar"
          x={20 + i * 34}
          y="30"
          width="22"
          height="90"
          rx="4"
          style={{ animationDelay: `${i * 0.18}s` }}
        />
      ))}
      <path className="hm-art-line" d="M14 124H186" />
    </svg>
  );
}

export function ArtPackets() {
  return (
    <svg className="hm-art" viewBox="0 0 200 140" aria-hidden="true">
      <path className="hm-art-line" d="M30 70H170" />
      {[30, 100, 170].map((x) => (
        <circle key={x} className="hm-art-node" cx={x} cy="70" r="13" />
      ))}
      {[0, 1, 2].map((i) => (
        <rect key={i} className="hm-art-pkt" x="-8" y="-6" width="16" height="12" rx="3">
          <animateMotion dur="3s" begin={`${i}s`} repeatCount="indefinite" path="M30 70H170" />
        </rect>
      ))}
    </svg>
  );
}

export function ArtCards() {
  return (
    <svg className="hm-art" viewBox="0 0 200 140" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <rect
          key={i}
          className="hm-card"
          x="52"
          y="26"
          width="96"
          height="88"
          rx="9"
          style={{ ["--r" as string]: `${(i - 1) * 11}deg`, animationDelay: `${i * 0.25}s` }}
        />
      ))}
      <path className="hm-art-line" d="M72 56h56M72 72h40M72 88h50" />
    </svg>
  );
}

export function ArtCluster() {
  const nodes: [number, number][] = [
    [14, 56],
    [78, 20],
    [78, 92],
    [142, 56],
  ];
  const paths = ["M46 70L78 34", "M46 70L78 106", "M110 34L142 70", "M110 106L142 70"];
  return (
    <svg className="hm-art" viewBox="0 0 200 140" aria-hidden="true">
      {paths.map((d) => (
        <path key={d} className="hm-art-line" d={d} />
      ))}
      {nodes.map(([x, y], i) => (
        <rect
          key={i}
          className="hm-bar"
          x={x}
          y={y}
          width="44"
          height="28"
          rx="6"
          style={{ animationDelay: `${i * 0.22}s` }}
        />
      ))}
      {paths.map((d, i) => (
        <circle key={`p${d}`} r="4.5" className="hm-packet">
          <animateMotion
            dur="2s"
            begin={`${(i * 0.4).toFixed(2)}s`}
            repeatCount="indefinite"
            path={d}
            keyPoints="0;1"
            keyTimes="0;1"
            calcMode="linear"
          />
        </circle>
      ))}
    </svg>
  );
}

export function ArtApi() {
  return (
    <svg className="hm-art" viewBox="0 0 200 140" aria-hidden="true">
      <text x="14" y="86" className="hm-brace">
        {"{"}
      </text>
      <text x="150" y="86" className="hm-brace">
        {"}"}
      </text>
      <path className="hm-art-line" d="M62 56h60M62 70h44M62 84h66" />
      <rect className="hm-caret" x="132" y="76" width="9" height="14" rx="2" />
      <path className="hm-art-arrow" d="M40 116h120m-10-8 10 8-10 8" />
    </svg>
  );
}
