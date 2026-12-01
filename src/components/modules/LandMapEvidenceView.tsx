import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  CheckCircle2,
  Compass,
  Crosshair,
  Download,
  FileCheck2,
  Layers,
  MapPin,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Undo2,
} from 'lucide-react';
import type {
  FarmerProfile,
  LandParcelPoint,
  LandParcelRecord,
  Language,
} from '../../types/agri';
import { INDIAN_LOCATIONS } from '../../data/agriReferenceData';
import { apiFetch } from '../../utils/apiClient';
import {
  buildLandEvidenceId,
  computeGeodesicPolygonAreaSqMeters,
  computePolygonCentroid,
  computePolygonPerimeterMeters,
  computeSegmentLengthsMeters,
  convertSqMetersToUnits,
} from '../../utils/landMapLogic';

interface LandMapEvidenceViewProps {
  user: FarmerProfile;
  language: Language;
  parcels: LandParcelRecord[];
  mapsQuotaExceeded?: boolean;
  onAddParcel: (parcel: LandParcelRecord) => void;
  onDeleteParcel: (id: string) => void;
}

interface PolygonLayerProps {
  points: LandParcelPoint[];
}

const PolygonOverlayLayer: React.FC<PolygonLayerProps> = ({ points }) => {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const polyRef = useRef<{ setMap: (m: unknown) => void } | null>(null);

  useEffect(() => {
    if (!map || !mapsLib) return;
    if (polyRef.current) {
      polyRef.current.setMap(null);
      polyRef.current = null;
    }
    if (points.length >= 2) {
      const polygon = new mapsLib.Polygon({
        paths: points,
        strokeColor: '#E5C77B',
        strokeOpacity: 0.98,
        strokeWeight: 3,
        fillColor: '#2E7D5B',
        fillOpacity: 0.36,
        clickable: false,
      });
      polygon.setMap(map);
      polyRef.current = polygon;
    }
    return () => {
      if (polyRef.current) {
        polyRef.current.setMap(null);
        polyRef.current = null;
      }
    };
  }, [map, mapsLib, points]);

  return null;
};

function renderLandEvidenceCertificateCanvas(
  canvas: HTMLCanvasElement,
  params: {
    parcelName: string;
    surveyNumber: string;
    cropPlanned: string;
    farmerName: string;
    locationLabel: string;
    points: LandParcelPoint[];
    areaSqMeters: number;
    areaAcres: number;
    areaHectares: number;
    areaBigha: number;
    perimeterMeters: number;
    centroid: LandParcelPoint;
    segmentLengths: number[];
    evidenceId: string;
    timestampLabel: string;
  },
) {
  const W = 1400;
  const H = 980;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Base background (Deep Evergreen & Parchment Certificate Frame)
  ctx.fillStyle = '#0C241C';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#FAF9F4';
  ctx.fillRect(28, 28, W - 56, H - 56);

  ctx.strokeStyle = '#C89F47';
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 42, W - 84, H - 84);

  // Header bar
  ctx.fillStyle = '#133427';
  ctx.fillRect(42, 42, W - 84, 114);

  ctx.fillStyle = '#E5C77B';
  ctx.font = 'bold 14px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText('SURVEYOR-GRADE GPS BOUNDARY EVIDENCE CERTIFICATE', 74, 78);

  ctx.fillStyle = '#FAF9F4';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText('KISAN SETU — Land Parcel Boundary Record', 74, 120);

  ctx.fillStyle = '#E5C77B';
  ctx.textAlign = 'right';
  ctx.font = 'bold 15px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(`EVIDENCE ID: ${params.evidenceId}`, W - 74, 88);
  ctx.fillStyle = '#DCE8D5';
  ctx.font = '13px sans-serif';
  ctx.fillText(`Captured: ${params.timestampLabel}`, W - 74, 114);
  ctx.fillText('Founder: OM Prasad · o5934492@gmail.com', W - 74, 136);
  ctx.textAlign = 'left';

  // Left Plot Canvas Box (Scaled Geodetic Polygon Blueprint)
  const plotX = 72;
  const plotY = 188;
  const plotW = 730;
  const plotH = 520;

  ctx.fillStyle = '#0E291F';
  ctx.fillRect(plotX, plotY, plotW, plotH);
  ctx.strokeStyle = '#C89F47';
  ctx.lineWidth = 2;
  ctx.strokeRect(plotX, plotY, plotW, plotH);

  // Blueprint Coordinate Grid
  ctx.strokeStyle = 'rgba(229, 199, 123, 0.14)';
  ctx.lineWidth = 1;
  for (let gx = plotX + 60; gx < plotX + plotW; gx += 60) {
    ctx.beginPath();
    ctx.moveTo(gx, plotY);
    ctx.lineTo(gx, plotY + plotH);
    ctx.stroke();
  }
  for (let gy = plotY + 60; gy < plotY + plotH; gy += 60) {
    ctx.beginPath();
    ctx.moveTo(plotX, gy);
    ctx.lineTo(plotX + plotW, gy);
    ctx.stroke();
  }

  // Compass Rose top-right of plot box
  const compX = plotX + plotW - 54;
  const compY = plotY + 54;
  ctx.strokeStyle = '#E5C77B';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(compX, compY, 24, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#E5C77B';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', compX, compY - 8);
  ctx.font = '10px sans-serif';
  ctx.fillText('GPS', compX, compY + 14);
  ctx.textAlign = 'left';

  // Project lat/lng polygon inside plot box preserving metric aspect ratio
  if (params.points.length >= 3) {
    const lats = params.points.map((p) => p.lat);
    const lngs = params.points.map((p) => p.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);

    const cosLat = Math.cos((params.centroid.lat * Math.PI) / 180) || 1;
    const spanX = Math.max((maxLng - minLng) * cosLat, 0.00015);
    const spanY = Math.max(maxLat - minLat, 0.00015);
    const pad = 76;
    const scale = Math.min((plotW - pad * 2) / spanX, (plotH - pad * 2) / spanY);

    const cxBox = plotX + plotW / 2;
    const cyBox = plotY + plotH / 2;
    const midLat = (minLat + maxLat) / 2;
    const midLng = (minLng + maxLng) / 2;

    const projected = params.points.map((pt) => ({
      x: cxBox + (pt.lng - midLng) * cosLat * scale,
      y: cyBox - (pt.lat - midLat) * scale,
    }));

    // Polygon Fill & Border
    ctx.beginPath();
    projected.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.fillStyle = 'rgba(94, 234, 212, 0.20)';
    ctx.fill();
    ctx.strokeStyle = '#E5C77B';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Edge distance callouts
    ctx.font = 'bold 12px ui-monospace, monospace';
    projected.forEach((p1, idx) => {
      const p2 = projected[(idx + 1) % projected.length];
      const mx = (p1.x + p2.x) / 2;
      const my = (p1.y + p2.y) / 2;
      const dist = params.segmentLengths[idx] ?? 0;
      const label = `${dist.toFixed(1)} m`;
      const tw = ctx.measureText(label).width + 12;
      ctx.fillStyle = '#0C241C';
      ctx.fillRect(mx - tw / 2, my - 10, tw, 20);
      ctx.strokeStyle = '#5EEAD4';
      ctx.lineWidth = 1;
      ctx.strokeRect(mx - tw / 2, my - 10, tw, 20);
      ctx.fillStyle = '#5EEAD4';
      ctx.textAlign = 'center';
      ctx.fillText(label, mx, my + 4);
    });

    // Corner Vertex Markers
    projected.forEach((p, idx) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
      ctx.fillStyle = '#C89F47';
      ctx.fill();
      ctx.strokeStyle = '#FAF9F4';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#0C241C';
      ctx.font = 'bold 11px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`P${idx + 1}`, p.x, p.y + 4);
    });
    ctx.textAlign = 'left';

    ctx.fillStyle = '#FAF9F4';
    ctx.font = '12px ui-monospace, monospace';
    ctx.fillText(
      `Centroid: ${params.centroid.lat.toFixed(6)}° N, ${params.centroid.lng.toFixed(6)}° E · WGS84 Geodesic Projection`,
      plotX + 18,
      plotY + plotH - 16,
    );
  }

  // Right Metadata & Area Evidence Card
  const cardX = 830;
  const cardY = 188;
  const cardW = W - 72 - cardX;
  const cardH = 520;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.strokeStyle = '#133427';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(cardX, cardY, cardW, cardH);

  let yCursor = cardY + 34;
  const writeField = (label: string, value: string, highlight = false) => {
    ctx.fillStyle = '#8B674A';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText(label.toUpperCase(), cardX + 24, yCursor);
    yCursor += 22;
    ctx.fillStyle = highlight ? '#133427' : '#1E2822';
    ctx.font = highlight ? 'bold 20px Georgia, serif' : '600 15px sans-serif';
    ctx.fillText(value.slice(0, 42), cardX + 24, yCursor);
    yCursor += 26;
  };

  writeField('Field / Parcel Name', params.parcelName || 'Marked Farm Field', true);
  writeField('Recorded Owner / Farmer', params.farmerName || 'Verified Farmer');
  writeField('Location / District', params.locationLabel || 'India');
  writeField('Survey / Khasra / Plot No.', params.surveyNumber || 'Self-Surveyed GPS Boundary');
  writeField('Planned Crop', params.cropPlanned || 'Seasonal Crop');

  // Geodesic Area Metrics Box inside right panel
  ctx.fillStyle = '#133427';
  ctx.fillRect(cardX + 20, yCursor + 4, cardW - 40, 174);
  ctx.fillStyle = '#E5C77B';
  ctx.font = 'bold 12px ui-monospace, monospace';
  ctx.fillText('COMPUTED GEODESIC LAND MEASUREMENTS', cardX + 36, yCursor + 30);

  const metrics = [
    ['AREA (ACRES)', `${params.areaAcres.toFixed(3)} ac`],
    ['AREA (HECTARES)', `${params.areaHectares.toFixed(3)} ha`],
    ['AREA (BIGHA)', `${params.areaBigha.toFixed(2)} bigha`],
    ['AREA (SQ METERS)', `${Math.round(params.areaSqMeters).toLocaleString('en-IN')} m²`],
    ['BOUNDARY PERIMETER', `${params.perimeterMeters.toFixed(1)} meters`],
  ];
  metrics.forEach(([k, v], idx) => {
    const my = yCursor + 58 + idx * 24;
    ctx.fillStyle = '#DCE8D5';
    ctx.font = '12px sans-serif';
    ctx.fillText(k, cardX + 36, my);
    ctx.fillStyle = '#FAF9F4';
    ctx.font = 'bold 13px ui-monospace, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(v, cardX + cardW - 36, my);
    ctx.textAlign = 'left';
  });

  // Bottom GPS Coordinates Table & Declaration
  const footY = 736;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(72, footY, W - 144, 186);
  ctx.strokeStyle = 'rgba(19, 52, 39, 0.25)';
  ctx.strokeRect(72, footY, W - 144, 186);

  ctx.fillStyle = '#133427';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(`GPS BOUNDARY VERTEX COORDINATES (${params.points.length} CORNERS)`, 92, footY + 28);

  const maxDisplay = Math.min(params.points.length, 9);
  ctx.font = '12px ui-monospace, monospace';
  for (let i = 0; i < maxDisplay; i++) {
    const pt = params.points[i];
    const col = Math.floor(i / 3);
    const row = i % 3;
    const tx = 92 + col * 410;
    const ty = footY + 56 + row * 24;
    ctx.fillStyle = '#8B674A';
    ctx.fillText(`P${i + 1}:`, tx, ty);
    ctx.fillStyle = '#1E2822';
    ctx.fillText(`${pt.lat.toFixed(6)}, ${pt.lng.toFixed(6)}`, tx + 36, ty);
  }
  if (params.points.length > 9) {
    ctx.fillStyle = '#8B674A';
    ctx.fillText(`+ ${params.points.length - 9} additional boundary vertices recorded`, 92, footY + 132);
  }

  ctx.fillStyle = '#5B6A61';
  ctx.font = '11px sans-serif';
  ctx.fillText(
    'Note: Digital GPS field evidence generated on KISAN SETU ("Apne Khet Se Bhavishya Tak, AI ka Saath!"). Useful for farm planning, crop loan records, KVK documentation & insurance verification; official revenue mutation requires Patwari/state cadastral verification.',
    92,
    footY + 165,
  );
}

export const LandMapEvidenceView: React.FC<LandMapEvidenceViewProps> = ({
  user,
  language,
  parcels,
  mapsQuotaExceeded = false,
  onAddParcel,
  onDeleteParcel,
}) => {
  const defaultLoc = useMemo(() => {
    return (
      INDIAN_LOCATIONS.find(
        (l) => l.district.toLowerCase() === (user.district || '').toLowerCase(),
      ) || INDIAN_LOCATIONS[0]
    );
  }, [user.district]);

  const [mapsApiKey, setMapsApiKey] = useState<string>(
    () => import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '',
  );
  const [keyChecked, setKeyChecked] = useState(Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY));
  const [mapCenter, setMapCenter] = useState<LandParcelPoint>({
    lat: defaultLoc.lat,
    lng: defaultLoc.lon,
  });
  const [zoom, setZoom] = useState<number>(17);
  const [mapTypeId, setMapTypeId] = useState<'hybrid' | 'satellite' | 'roadmap'>('hybrid');

  // Interactive Boundary Points
  const [points, setPoints] = useState<LandParcelPoint[]>([]);
  const [parcelName, setParcelName] = useState('North Canal Field');
  const [surveyNumber, setSurveyNumber] = useState('Khasra-104/2');
  const [cropPlanned, setCropPlanned] = useState(user.mainCrops?.[0] || 'Wheat');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [evidencePreviewUrl, setEvidencePreviewUrl] = useState<string | null>(null);
  const [lastEvidenceId, setLastEvidenceId] = useState<string | null>(null);
  const evidenceCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (mapsApiKey) {
      setKeyChecked(true);
      return;
    }
    let mounted = true;
    apiFetch<{ apiKey?: string }>('/api/config/maps')
      .then((res) => {
        if (!mounted) return;
        if (res?.apiKey) setMapsApiKey(res.apiKey);
      })
      .catch(() => {
        // non-blocking fallback to coordinate planner
      })
      .finally(() => {
        if (mounted) setKeyChecked(true);
      });
    return () => {
      mounted = false;
    };
  }, [mapsApiKey]);

  const areaSqMeters = useMemo(() => computeGeodesicPolygonAreaSqMeters(points), [points]);
  const units = useMemo(() => convertSqMetersToUnits(areaSqMeters), [areaSqMeters]);
  const perimeterMeters = useMemo(() => computePolygonPerimeterMeters(points), [points]);
  const segmentLengths = useMemo(() => computeSegmentLengthsMeters(points), [points]);
  const centroid = useMemo(() => computePolygonCentroid(points), [points]);

  const handleAddPoint = useCallback((pt: LandParcelPoint) => {
    setStatusMsg(null);
    setPoints((prev) => [
      ...prev,
      { lat: Number(pt.lat.toFixed(6)), lng: Number(pt.lng.toFixed(6)) },
    ]);
  }, []);

  const handleLoadSampleBoundary = () => {
    const c = mapCenter;
    const dLat = 0.00055;
    const dLng = 0.00072;
    setPoints([
      { lat: Number((c.lat + dLat).toFixed(6)), lng: Number((c.lng - dLng).toFixed(6)) },
      { lat: Number((c.lat + dLat * 0.95).toFixed(6)), lng: Number((c.lng + dLng).toFixed(6)) },
      { lat: Number((c.lat - dLat).toFixed(6)), lng: Number((c.lng + dLng * 0.9).toFixed(6)) },
      { lat: Number((c.lat - dLat * 0.9).toFixed(6)), lng: Number((c.lng - dLng).toFixed(6)) },
    ]);
    setStatusMsg({
      type: 'ok',
      text: 'Sample 4-corner field boundary placed. Drag markers or click on the map to adjust corners.',
    });
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setStatusMsg({ type: 'err', text: 'GPS geolocation is not supported in this browser.' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        setMapCenter(next);
        setZoom(18);
        setStatusMsg({ type: 'ok', text: `Centered map at your live GPS (${next.lat}, ${next.lng}).` });
      },
      () => {
        setStatusMsg({
          type: 'err',
          text: 'Could not read GPS position. Allow location access or choose a district from the list.',
        });
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const handleGenerateAndDownloadEvidence = () => {
    if (points.length < 3) {
      setStatusMsg({
        type: 'err',
        text: 'Mark at least 3 boundary corners on the map before generating a Land Evidence Image.',
      });
      return;
    }
    const canvas = evidenceCanvasRef.current || document.createElement('canvas');
    evidenceCanvasRef.current = canvas;
    const nowIso = new Date().toISOString();
    const evId = buildLandEvidenceId(parcelName, nowIso);
    setLastEvidenceId(evId);

    renderLandEvidenceCertificateCanvas(canvas, {
      parcelName: parcelName.trim() || 'Marked Farm Field',
      surveyNumber: surveyNumber.trim() || 'Self-Surveyed GPS Boundary',
      cropPlanned: cropPlanned.trim() || 'Wheat',
      farmerName: user.name,
      locationLabel: `${user.village ? `${user.village}, ` : ''}${user.district}, ${user.state}`,
      points,
      areaSqMeters: units.areaSqMeters,
      areaAcres: units.areaAcres,
      areaHectares: units.areaHectares,
      areaBigha: units.areaBigha,
      perimeterMeters,
      centroid,
      segmentLengths,
      evidenceId: evId,
      timestampLabel: new Date(nowIso).toLocaleString('en-IN'),
    });

    const dataUrl = canvas.toDataURL('image/png');
    setEvidencePreviewUrl(dataUrl);

    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `${evId.toLowerCase()}-land-evidence.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setStatusMsg({
      type: 'ok',
      text: `Land Boundary Evidence PNG (${evId}) generated and downloaded.`,
    });
  };

  const handleSaveParcel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (points.length < 3) {
      setStatusMsg({ type: 'err', text: 'Please mark at least 3 corners on the map first.' });
      return;
    }
    if (!parcelName.trim()) {
      setStatusMsg({ type: 'err', text: 'Please enter a field or parcel name.' });
      return;
    }
    setSaving(true);
    setStatusMsg(null);
    try {
      const evId = lastEvidenceId || buildLandEvidenceId(parcelName.trim(), new Date().toISOString());
      const res = await apiFetch<{ item: LandParcelRecord }>('/api/land-parcels', {
        method: 'POST',
        body: JSON.stringify({
          name: parcelName.trim(),
          surveyNumber: surveyNumber.trim(),
          cropPlanned: cropPlanned.trim(),
          points,
          evidenceId: evId,
        }),
      });
      onAddParcel(res.item);
      setStatusMsg({
        type: 'ok',
        text: `Saved land parcel "${res.item.name}" (${res.item.areaAcres} acres) to your KISAN SETU records.`,
      });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'Unable to save land parcel.' });
    } finally {
      setSaving(false);
    }
  };

  const handleLoadSavedParcel = (p: LandParcelRecord) => {
    setParcelName(p.name);
    setSurveyNumber(p.surveyNumber || '');
    setCropPlanned(p.cropPlanned || '');
    setPoints(p.points);
    setMapCenter(p.centroid);
    setZoom(18);
    setLastEvidenceId(p.evidenceId);
    setStatusMsg({ type: 'ok', text: `Loaded saved boundary "${p.name}".` });
  };

  const handleRemoveSavedParcel = async (id: string) => {
    try {
      await apiFetch(`/api/land-parcels/${id}`, { method: 'DELETE' });
      onDeleteParcel(id);
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'Could not remove saved parcel.' });
    }
  };

  const canRenderGoogleMap = Boolean(mapsApiKey) && !mapsQuotaExceeded;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#9E7827]">
            <Compass className="w-3.5 h-3.5" />
            <span>Google Maps Boundary Survey &amp; Proof Export</span>
          </div>
          <h1 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold text-[#133427]">
            Mark Land Field Area &amp; Download Evidence
          </h1>
          <p className="text-xs sm:text-sm text-[#1E2822]/75 max-w-2xl">
            Tap corners around your field perimeter directly on Google Satellite Maps. Drag corner pins to refine borders, compute geodesic Acre/Hectare/Bigha area, and download an official-style PNG boundary evidence certificate.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Jump to Indian district"
            onChange={(e) => {
              const found = INDIAN_LOCATIONS.find((l) => l.district === e.target.value);
              if (found) {
                setMapCenter({ lat: found.lat, lng: found.lon });
                setZoom(16);
              }
            }}
            defaultValue={defaultLoc.district}
            className="rounded-xl border border-[#133427]/20 bg-white px-3 py-2 text-xs font-semibold text-[#133427] cursor-pointer"
          >
            {INDIAN_LOCATIONS.map((loc) => (
              <option key={loc.district} value={loc.district}>
                {loc.district}, {loc.state}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleUseMyLocation}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#133427]/20 bg-white px-3 py-2 text-xs font-semibold text-[#133427] hover:bg-[#DCE8D5]/55 cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5 text-[#2E7D5B]" />
            <span>My GPS Location</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          role={statusMsg.type === 'err' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
            statusMsg.type === 'ok'
              ? 'border-[#2E7D5B]/35 bg-[#DCE8D5]/55 text-[#133427]'
              : 'border-[#C86D44]/40 bg-[#C86D44]/12 text-[#8B4722]'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Map Toolbar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#133427]/15 bg-white px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['hybrid', 'satellite', 'roadmap'] as const).map((tMode) => (
                <button
                  key={tMode}
                  type="button"
                  onClick={() => setMapTypeId(tMode)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold capitalize cursor-pointer ${
                    mapTypeId === tMode
                      ? 'bg-[#133427] text-[#E5C77B]'
                      : 'bg-[#FAF9F4] text-[#133427]/80 hover:bg-[#DCE8D5]/55'
                  }`}
                >
                  <Layers className="w-3 h-3" />
                  <span>{tMode}</span>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleLoadSampleBoundary}
                className="inline-flex items-center gap-1 rounded-lg border border-[#C89F47]/50 bg-[#FAF9F4] px-2.5 py-1.5 text-xs font-semibold text-[#133427] hover:bg-[#E5C77B]/20 cursor-pointer"
              >
                <Sparkles className="w-3 h-3 text-[#9E7827]" />
                <span>Quick 4-Corner Plot</span>
              </button>
              <button
                type="button"
                disabled={points.length === 0}
                onClick={() => setPoints((prev) => prev.slice(0, -1))}
                className="inline-flex items-center gap-1 rounded-lg border border-[#133427]/20 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#133427] disabled:opacity-45 hover:bg-[#FAF9F4] cursor-pointer"
              >
                <Undo2 className="w-3 h-3" />
                <span>Undo Corner</span>
              </button>
              <button
                type="button"
                disabled={points.length === 0}
                onClick={() => {
                  setPoints([]);
                  setEvidencePreviewUrl(null);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[#C86D44]/35 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#8B4722] disabled:opacity-45 hover:bg-[#C86D44]/10 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Clear</span>
              </button>
            </div>
          </div>

          {/* Interactive Map Canvas */}
          <div className="relative rounded-2xl overflow-hidden border border-[#133427]/20 bg-[#0C241C] shadow-sm">
            {canRenderGoogleMap ? (
              <APIProvider
                apiKey={mapsApiKey}
                libraries={['geometry', 'marker']}
                language={language}
                region="IN"
              >
                <GoogleMap
                  mapId="DEMO_MAP_ID"
                  center={mapCenter}
                  zoom={zoom}
                  onCenterChanged={(e) => {
                    const c = e.detail.center;
                    if (c) setMapCenter({ lat: c.lat, lng: c.lng });
                  }}
                  onZoomChanged={(e) => {
                    if (typeof e.detail.zoom === 'number') setZoom(e.detail.zoom);
                  }}
                  onClick={(e) => {
                    const ll = e.detail.latLng;
                    if (ll) handleAddPoint({ lat: ll.lat, lng: ll.lng });
                  }}
                  mapTypeId={mapTypeId}
                  gestureHandling="greedy"
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  style={{ width: '100%', height: '460px' }}
                >
                  <PolygonOverlayLayer points={points} />
                  {points.map((pt, idx) => (
                    <AdvancedMarker
                      key={`corner-${idx}`}
                      position={pt}
                      draggable
                      title={`Boundary Corner P${idx + 1} (Drag to adjust)`}
                      onDragEnd={(ev) => {
                        if (!ev.latLng) return;
                        const lat = Number(ev.latLng.lat().toFixed(6));
                        const lng = Number(ev.latLng.lng().toFixed(6));
                        setPoints((prev) =>
                          prev.map((item, i) => (i === idx ? { lat, lng } : item)),
                        );
                      }}
                    >
                      <Pin
                        background="#C89F47"
                        borderColor="#133427"
                        glyphColor="#0C241C"
                        glyphText={`${idx + 1}`}
                      />
                    </AdvancedMarker>
                  ))}
                </GoogleMap>
              </APIProvider>
            ) : (
              /* Graceful interactive survey grid fallback if API key not yet loaded or quota exceeded */
              <div
                data-testid="land-map-fallback-canvas"
                className="relative w-full h-[460px] bg-[#0E291F] flex flex-col justify-between p-5 text-[#FAF9F4]"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-[#E5C77B]">
                    {!keyChecked
                      ? 'Initializing Google Maps Platform...'
                      : mapsQuotaExceeded
                        ? 'Google Maps Quota Mode — Coordinate Survey Grid Active'
                        : 'Coordinate Survey Grid Active (Add/Click Plot Points Below)'}
                  </span>
                  <span className="font-mono text-[#5EEAD4]">
                    Center: {mapCenter.lat.toFixed(4)}°N, {mapCenter.lng.toFixed(4)}°E
                  </span>
                </div>

                <svg
                  viewBox="0 0 640 340"
                  className="w-full h-72 cursor-crosshair rounded-xl border border-[#E5C77B]/25 bg-[#091D15]"
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const nx = (e.clientX - rect.left) / rect.width - 0.5;
                    const ny = 0.5 - (e.clientY - rect.top) / rect.height;
                    handleAddPoint({
                      lat: mapCenter.lat + ny * 0.0022,
                      lng: mapCenter.lng + nx * 0.003,
                    });
                  }}
                >
                  {points.length >= 2 && (
                    <polygon
                      points={points
                        .map((p) => {
                          const x = 320 + ((p.lng - mapCenter.lng) / 0.003) * 640;
                          const y = 170 - ((p.lat - mapCenter.lat) / 0.0022) * 340;
                          return `${x},${y}`;
                        })
                        .join(' ')}
                      fill="rgba(46, 125, 91, 0.38)"
                      stroke="#E5C77B"
                      strokeWidth={2.5}
                    />
                  )}
                  {points.map((p, idx) => {
                    const x = 320 + ((p.lng - mapCenter.lng) / 0.003) * 640;
                    const y = 170 - ((p.lat - mapCenter.lat) / 0.0022) * 340;
                    return (
                      <g key={idx}>
                        <circle cx={x} cy={y} r={9} fill="#C89F47" stroke="#FAF9F4" strokeWidth={1.8} />
                        <text x={x} y={y + 3.5} textAnchor="middle" fill="#0C241C" fontSize={10} fontWeight="bold">
                          {idx + 1}
                        </text>
                      </g>
                    );
                  })}
                  {points.length === 0 && (
                    <text x="320" y="170" textAnchor="middle" fill="#DCE8D5" fontSize="13">
                      Click anywhere here (or click Quick 4-Corner Plot) to mark field boundary corners
                    </text>
                  )}
                </svg>

                <p className="text-[11px] text-[#DCE8D5]/80">
                  Tip: Click vertices clockwise around your field perimeter. Exact WGS84 Acres, Hectares, Bigha &amp; PNG Evidence Certificate work identically.
                </p>
              </div>
            )}

            <div className="bg-[#133427] px-4 py-2 text-[11px] text-[#FAF9F4]/85 flex flex-wrap items-center justify-between gap-2">
              <span>
                Click directly on the map to add field corners ({points.length} marked). Drag gold pins to refine.
              </span>
              <span className="font-mono text-[#E5C77B]">
                Centroid: {centroid.lat.toFixed(5)}°, {centroid.lng.toFixed(5)}°
              </span>
            </div>
          </div>

          {/* Evidence Certificate Preview */}
          {evidencePreviewUrl && (
            <div className="rounded-2xl border border-[#C89F47]/40 bg-white p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-[#133427]">
                  <FileCheck2 className="w-4 h-4 text-[#2E7D5B]" />
                  <span>Land Evidence Certificate Ready ({lastEvidenceId})</span>
                </div>
                <a
                  href={evidencePreviewUrl}
                  download={`${(lastEvidenceId || 'kisansetu-land-evidence').toLowerCase()}.png`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#133427] px-3 py-1.5 text-xs font-semibold text-[#E5C77B] hover:bg-[#0C241C]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PNG Again</span>
                </a>
              </div>
              <img
                src={evidencePreviewUrl}
                alt="Generated KISAN SETU Land Boundary Evidence Certificate"
                className="w-full rounded-xl border border-[#133427]/15 shadow-xs"
              />
            </div>
          )}
        </div>

        {/* Right Column: Geodesic Area Summary + Save & Download Form */}
        <div className="lg:col-span-4 space-y-4">
          {/* Live Area Card */}
          <div className="rounded-2xl border border-[#133427]/15 bg-[#133427] p-5 text-[#FAF9F4] space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#E5C77B]">
                Live Geodesic Field Metrics
              </span>
              <span className="font-mono text-xs text-[#5EEAD4]">{points.length} Vertices</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-white/8 p-3">
                <p className="text-[10px] text-[#DCE8D5]/75">Acres</p>
                <p className="font-mono text-xl font-bold text-[#E5C77B] tabular-nums">
                  {units.areaAcres.toFixed(3)}
                </p>
              </div>
              <div className="rounded-xl bg-white/8 p-3">
                <p className="text-[10px] text-[#DCE8D5]/75">Hectares</p>
                <p className="font-mono text-xl font-bold text-[#FAF9F4] tabular-nums">
                  {units.areaHectares.toFixed(3)}
                </p>
              </div>
              <div className="rounded-xl bg-white/8 p-3">
                <p className="text-[10px] text-[#DCE8D5]/75">Bigha (Pucca)</p>
                <p className="font-mono text-lg font-bold text-[#5EEAD4] tabular-nums">
                  {units.areaBigha.toFixed(2)}
                </p>
              </div>
              <div className="rounded-xl bg-white/8 p-3">
                <p className="text-[10px] text-[#DCE8D5]/75">Perimeter</p>
                <p className="font-mono text-lg font-bold text-[#FAF9F4] tabular-nums">
                  {perimeterMeters.toFixed(0)} m
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGenerateAndDownloadEvidence}
              disabled={points.length < 3}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#C89F47] py-3 text-sm font-bold text-[#0C241C] hover:bg-[#E5C77B] disabled:opacity-45 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download Land Evidence Image (PNG)</span>
            </button>
          </div>

          {/* Save Parcel Form */}
          <form
            onSubmit={handleSaveParcel}
            className="rounded-2xl border border-[#133427]/15 bg-white p-5 space-y-3.5"
          >
            <h2 className="font-display text-base font-bold text-[#133427]">
              Save Boundary to Farm Records
            </h2>
            <div>
              <label htmlFor="parcel-name" className="block text-xs font-semibold text-[#133427] mb-1">
                Field / Plot Name
              </label>
              <input
                id="parcel-name"
                type="text"
                required
                value={parcelName}
                onChange={(e) => setParcelName(e.target.value)}
                placeholder="e.g. North Canal Field"
                className="w-full rounded-lg border border-[#133427]/20 bg-[#FAF9F4] px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="survey-no" className="block text-xs font-semibold text-[#133427] mb-1">
                  Khasra / Survey No.
                </label>
                <input
                  id="survey-no"
                  type="text"
                  value={surveyNumber}
                  onChange={(e) => setSurveyNumber(e.target.value)}
                  placeholder="Khasra-104/2"
                  className="w-full rounded-lg border border-[#133427]/20 bg-[#FAF9F4] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="crop-planned" className="block text-xs font-semibold text-[#133427] mb-1">
                  Crop Planned
                </label>
                <input
                  id="crop-planned"
                  type="text"
                  value={cropPlanned}
                  onChange={(e) => setCropPlanned(e.target.value)}
                  placeholder="Wheat"
                  className="w-full rounded-lg border border-[#133427]/20 bg-[#FAF9F4] px-3 py-2 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={saving || points.length < 3}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#133427] py-2.5 text-xs font-semibold text-[#FAF9F4] hover:bg-[#0C241C] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4 text-[#E5C77B]" />
              <span>{saving ? 'Saving Parcel...' : 'Save Marked Land Parcel'}</span>
            </button>
          </form>

          {/* Saved Parcels List */}
          <div className="rounded-2xl border border-[#133427]/15 bg-white p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#133427]">
              Saved Land Boundaries ({parcels.length})
            </h3>
            {parcels.length === 0 ? (
              <p className="text-xs text-[#1E2822]/65">
                No land parcels saved yet. Mark 3+ corners on the map and save to keep permanent GPS records.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {parcels.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-[#133427]/12 bg-[#FAF9F4] p-3 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-xs text-[#133427] truncate">{p.name}</p>
                      <p className="font-mono text-[11px] text-[#9E7827]">
                        {p.areaAcres} ac · {p.areaBigha} bigha · {p.points.length} pts
                      </p>
                      <p className="text-[10px] text-[#1E2822]/65 truncate">
                        {p.surveyNumber || p.evidenceId}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleLoadSavedParcel(p)}
                        title="Load onto map"
                        className="rounded-lg border border-[#133427]/20 bg-white px-2 py-1 text-[11px] font-semibold text-[#133427] hover:bg-[#DCE8D5]/55 cursor-pointer"
                      >
                        <MapPin className="w-3 h-3 inline mr-0.5" />
                        Load
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRemoveSavedParcel(p.id)}
                        aria-label={`Delete parcel ${p.name}`}
                        className="rounded-lg p-1.5 text-[#8B4722] hover:bg-[#C86D44]/15 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
