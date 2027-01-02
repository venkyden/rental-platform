import { ImageResponse } from 'next/og';

export const runtime = 'edge';

export const alt = 'Roomivo - Homes to rent in France';
export const size = {
  width: 1200,
  height: 630,
};

export const contentType = 'image/png';

/** The picture shown when a link to the site is shared: the home page's headline on the logo gold. */
export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          background: '#cb8f1b',
          color: '#09090b',
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '72px 80px',
        }}
      >
        <div style={{ fontSize: '44px', letterSpacing: '-0.03em' }}>Roomivo</div>
        <div style={{ display: 'flex', flexDirection: 'column', fontSize: '124px', letterSpacing: '-0.045em', lineHeight: 1.02 }}>
          <span>Prochain arrêt :</span>
          <span>chez vous.</span>
        </div>
        <div style={{ fontSize: '34px' }}>Chambres, studios et colocations en France</div>
      </div>
    ),
    {
      ...size,
    }
  );
}
