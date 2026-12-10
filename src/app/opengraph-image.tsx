import { ImageResponse } from 'next/og';

export const runtime = 'edge';
export const alt = 'Socrate — Il tutor AI italiano per studiare senza copiare';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px',
          background: 'linear-gradient(135deg, #0f172a 0%, #0c4a6e 55%, #312e81 100%)',
          color: '#ffffff',
          fontFamily: 'sans-serif',
        }}
      >
        {/* Top brand bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
            <div
              style={{
                width: '72px',
                height: '72px',
                borderRadius: '22px',
                background: 'linear-gradient(135deg, #38bdf8, #6366f1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '42px',
              }}
            >
              🦉
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '36px', fontWeight: 900, letterSpacing: '-0.02em' }}>
                Socrate
              </span>
              <span style={{ fontSize: '20px', color: '#7dd3fc', fontWeight: 700 }}>
                Il tuo tutor AI per lo studio
              </span>
            </div>
          </div>

          <div
            style={{
              padding: '10px 22px',
              borderRadius: '999px',
              background: 'rgba(16, 185, 129, 0.2)',
              border: '2px solid rgba(52, 211, 153, 0.5)',
              color: '#6ee7b7',
              fontSize: '20px',
              fontWeight: 800,
            }}
          >
            7 giorni gratis • Medie &amp; Superiori
          </div>
        </div>

        {/* Main headline */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', maxWidth: '1000px' }}>
          <div style={{ fontSize: '58px', fontWeight: 900, lineHeight: 1.1, letterSpacing: '-0.03em' }}>
            L’AI per studiare davvero, senza mai copiare i compiti.
          </div>
          <div style={{ fontSize: '26px', color: '#cbd5e1', lineHeight: 1.4 }}>
            Metodo socratico anti-copia • Riassunti PDF, Mappe Mentali e Infografiche dal libro • Verifiche simulate e Pannello Genitori.
          </div>
        </div>

        {/* Footer badges */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: '14px', fontSize: '20px', fontWeight: 700, color: '#e2e8f0' }}>
            <span style={{ padding: '8px 16px', borderRadius: '12px', background: 'rgba(255,255,255,0.1)' }}>
              📐 Medie &amp; Superiori
            </span>
            <span style={{ padding: '8px 16px', borderRadius: '12px', background: 'rgba(255,255,255,0.1)' }}>
              🧠 Ideale anche per DSA / BES
            </span>
          </div>
          <span style={{ fontSize: '22px', fontWeight: 800, color: '#7dd3fc' }}>
            www.socratetutor.it
          </span>
        </div>
      </div>
    ),
    { ...size }
  );
}
