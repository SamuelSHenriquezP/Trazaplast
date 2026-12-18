import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import type { Entry } from './model';

type Point = [number, number];
type Shape = { type: 'Polygon'; coordinates: Point[][] } | { type: 'LineString'; coordinates: Point[] };
const project = ([lng, lat]: Point) =>
  [Math.round((lng + 75.568) * 14700), Math.round((10.429 - lat) * 15000)] as const;

async function layer(name: string, signal: AbortSignal) {
  const response = await fetch('/data/cartagena-' + name + '.geojson', { signal });
  if (!response.ok) throw Error('Cartografía no disponible');
  const { features }: { features: { geometry: Shape }[] } = await response.json();
  return features
    .map(({ geometry }) => {
      const rings = geometry.type === 'Polygon' ? geometry.coordinates : [geometry.coordinates];
      return rings
        .map((points) => 'M' + points.map(project).join(' ') + (geometry.type === 'Polygon' ? 'Z' : ''))
        .join('');
    })
    .join('');
}

function useCartography() {
  const [paths, setPaths] = useState<string[]>();
  useEffect(() => {
    const controller = new AbortController();
    Promise.all(['land', 'parks', 'water', 'roads'].map((name) => layer(name, controller.signal)))
      .then(setPaths)
      .catch(() => {
        if (!controller.signal.aborted) setPaths([]);
      });
    return () => controller.abort();
  }, []);

  return paths;
}

export function CityArt() {
  const paths = useCartography();
  return (
    <div className="city-art">
      {paths?.length ? (
        <svg viewBox="0 0 450 590" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <path d={paths[0]} fill="#277669" stroke="#8cefc3" strokeWidth="1.5" />
          <path d={paths[1]} fill="#469474" />
          <path d={paths[2]} fill="#123e44" />
          <path d={paths[3]} stroke="#acf0df" strokeWidth=".7" fill="none" />
          {[
            [310, 123],
            [246, 345],
            [195, 468],
          ].map(([x, y]) => (
            <g key={x} transform={'translate(' + x + ',' + y + ')'}>
              <circle r="13" fill="#aff4c9" opacity=".25" />
              <circle r="5" fill="#a5efcd" stroke="#fff" />
            </g>
          ))}
        </svg>
      ) : null}
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
        © OpenStreetMap
      </a>
    </div>
  );
}

export function Territory({ rows, roots }: { rows: Entry[]; roots: Entry[] }) {
  const paths = useCartography();
  const origins = new Set(roots.map((r) => r.parent ?? r.id));
  const places = rows.filter((r) => origins.has(r.id) || r.kind === 'acopio');
  return (
    <section className="record territory">
      <header>
        <h2>Cartagena de Indias</h2>
        <Link to="/mapa">
          Mapa 3D <ArrowUpRight size={15} />
        </Link>
      </header>
      <div className="map-preview">
        {paths?.length ? (
          <svg viewBox="0 0 450 260" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
            <path d={paths[0]} fill="#f7f5eb" stroke="#fff" strokeWidth="4" />
            <path d={paths[1]} fill="#a9dab1" />
            <path d={paths[2]} fill="#a7dbe6" />
            <path d={paths[3]} stroke="white" strokeWidth="3" fill="none" />
            <path d={paths[3]} stroke="#c9cfca" strokeWidth=".9" fill="none" />
            <g
              fill="#40565e"
              textAnchor="middle"
              fontSize="12"
              fontWeight="600"
              stroke="#fffc"
              paintOrder="stroke"
              strokeWidth="3"
            >
              <text x="203" y="99">
                Centro
              </text>
              <text x="349" y="146">
                Getsemaní
              </text>
              <text x="371" y="70">
                Chambacú
              </text>
              <text x="110" y="184" fontStyle="italic" stroke="none" fill="#34738a">
                Mar Caribe
              </text>
            </g>
            {places.map((r) => {
              const [x, y] = project([Number(r.data.lng), Number(r.data.lat)]);
              if (!(x >= 0 && x <= 450 && y >= 8 && y <= 268)) return null;
              const color = r.kind === 'acopio' ? '#08766a' : '#bc602a';
              return (
                <g key={r.id} transform={'translate(' + x + ',' + y + ')'} fill={color}>
                  <circle r="21" opacity=".2" />
                  <circle r="11" stroke="white" strokeWidth="3" />
                  <circle r="3" fill="white" />
                </g>
              );
            })}
          </svg>
        ) : (
          <span>{paths ? 'Vista previa no disponible' : 'Cargando mapa…'}</span>
        )}
        <Link
          to="/mapa"
          className="absolute inset-0 focus-visible:-outline-offset-4"
          aria-label="Abrir mapa 3D de Cartagena"
        />
      </div>
      <footer>
        <span>Sector Centro</span>
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          © OpenStreetMap
        </a>
      </footer>
    </section>
  );
}
