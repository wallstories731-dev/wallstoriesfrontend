import studioWall from "../imports/studio-wall.webp";
import { Link } from "react-router";
import { useSiteContent } from "../context/SiteContentContext";
import { DEFAULT_COPY } from "../data/siteContent";
import ArtworkImage from "./ArtworkImage";
import { useEffect, useState, type CSSProperties } from "react";
import { formatMoney, priceFor, type Poster } from "../data/shop";
import { useStore } from "../context/StoreContext";

const walls = [
  { name: "Logo yellow", color: "#ffe719" },
  { name: "Logo purple", color: "#51316d" },
  { name: "Logo pink", color: "#ce0076" },
  { name: "Soft lilac", color: "#e6d5f5" },
];
export default function PosterPlayground({
  featured,
  onOpen,
}: {
  featured: Poster | null;
  onOpen: (p: Poster) => void;
}) {
  const { posters } = useStore();
  const { content } = useSiteContent();
  const copy = { ...DEFAULT_COPY, ...content.copy };
  const [wall, setWall] = useState({ name: "Studio wall", color: "#ffffff" });
  const [pick, setPick] = useState<Poster | null>(null);
  const [announce, setAnnounce] = useState("");
  const current = pick || featured;
  useEffect(() => {
    if (pick && !posters.some((p) => p.id === pick.id && p.status !== "draft"))
      setPick(null);
  }, [posters, pick]);
  function paint(next: typeof wall) {
    setWall(next);
    setAnnounce("Wall colour changed to " + next.name + ".");
  }
  function surprise() {
    const list = posters.filter(
      (p) => p.status !== "draft" && p.id !== current?.id,
    );
    if (!list.length) return;
    const chosen = list[Math.floor(Math.random() * list.length)];
    setPick(chosen);
    setAnnounce("Meet " + chosen.title + ". A fresh pick for your wall.");
  }
  return (
    <section className="studio-hero" aria-labelledby="shop-heading">
      <div className="studio-intro">
        <p className="studio-material">{copy.heroKicker}</p>
        <h1 id="shop-heading">{copy.heroTitle} <em>{copy.heroHighlight}</em></h1>
        <p className="studio-description">{copy.heroIntro}</p>
        <div className="studio-actions">
          <a href="#catalogue" className="shop-primary">{copy.heroCta} <span aria-hidden="true">→</span></a>
          <Link to="/custom-poster" className="shop-secondary">Create a custom poster</Link>
        </div>
        <div className="studio-information">
          <Link to="/shipping">Shipping &amp; returns</Link>
          <Link to="/track">Track an order</Link>
        </div>
      </div>
      <div className="studio-display">
        <div className="studio-room" style={{ "--wall-colour": wall.color } as CSSProperties}>
          <img className="studio-room-photo" src={studioWall} alt="" fetchPriority="high" />
          {current ? <button className="studio-print" onClick={() => onOpen(current)} aria-label={"View wall preview of " + current.title}>
            <ArtworkImage src={current.image} alt={current.alt} />
          </button> : <Link to="/custom-poster" className="studio-print studio-custom" aria-label="Preview your own artwork on a custom poster"><span aria-hidden="true">Aa</span></Link>}
        </div>
        <div className="studio-caption">
          {current ? <button onClick={() => onOpen(current)} className="studio-name">{current.title}<small>From {formatMoney(Math.min(...current.sizes.map(size => priceFor(current, size))))}</small></button> : <Link className="studio-name" to="/custom-poster">Custom poster preview</Link>}
          <div className="studio-swatches" role="group" aria-label="Wall colour">
            <span>Wall colour</span>
            {[{name:"Studio wall", color:"#ffffff"}, ...walls].map(w => <button type="button" key={w.name} aria-label={w.name} title={w.name} aria-pressed={wall.name === w.name} onClick={() => paint(w)} style={{"--swatch":w.color} as CSSProperties} />)}
            <label title="Custom wall colour"><input type="color" aria-label="Custom wall colour" value={wall.color} onChange={e => paint({name:"Custom colour", color:e.target.value})} /><span aria-hidden="true">+</span></label>
          </div>
        </div>
        {posters.filter(p => p.status !== "draft").length > 1 && <button className="studio-next" onClick={surprise}>Try another print <span aria-hidden="true">→</span></button>}
      </div>
      <span role="status" className="sr-only">{announce}</span>
    </section>
  );
}
