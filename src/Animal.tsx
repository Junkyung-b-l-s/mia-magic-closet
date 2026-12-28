import { useState } from "react";

/** Each animal keeps its feet on the ground. The same decoded picture feeds
 * the hinge layers, so a second pose never needs another image download. */
export function Animal({ id, name = "", greet }: { id: string; name?: string; greet?: () => void }) {
  const [visit, setVisit] = useState(0);
  const src = "/outfits/" + id + ".webp";
  const art = (
    <span className={"animal " + id} key={visit} data-greeted={visit > 0 || undefined}>
      {id === "pet-puppy" && <img className="tail" alt="" src={src} />}
      <img className="paws" alt={greet ? "" : name} src={src} />
      <span className="pet-head">
        {id === "pet-bunny" && <img className="ear" alt="" src={src} />}
        <img className="muzzle" alt="" src={src} />
      </span>
    </span>
  );
  if (!greet) return art;
  return (
    <button
      className="pet-friend"
      aria-label={"Say hello to the " + name}
      onClick={() => {
        setVisit((n) => n + 1);
        greet();
      }}
    >
      {art}
    </button>
  );
}
