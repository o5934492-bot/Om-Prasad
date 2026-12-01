import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import {
  Droplets,
  FlaskConical,
  Layers,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { IrrigationLog, SoilRecord } from '../../types/agri';
import {
  buildMoistureDropletPath,
  buildSoilHeatmapCells,
  buildSoilTrendSeries,
  buildSplitHexagonPaths,
  computeTrendSummary,
  type HeatmapMetricMode,
  type SoilHeatmapCell,
} from '../../utils/soilHeatmapLogic';

interface SoilHeatmapD3Props {
  soilRecords: SoilRecord[];
  irrigationLogs?: IrrigationLog[];
  onSelectFieldForForm?: (fieldName: string, texture: string) => void;
}

const MODE_LABELS: { id: HeatmapMetricMode; label: string }[] = [
  { id: 'combined', label: 'Combined pH + Moisture' },
  { id: 'ph', label: 'Soil pH Spectrum' },
  { id: 'moisture', label: 'Moisture Saturation' },
];

export const SoilHeatmapD3: React.FC<SoilHeatmapD3Props> = ({
  soilRecords,
  irrigationLogs = [],
  onSelectFieldForForm,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [metricMode, setMetricMode] = useState<HeatmapMetricMode>('combined');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showTrendOverlay, setShowTrendOverlay] = useState<boolean>(true);
  const [trendFieldFilter, setTrendFieldFilter] = useState<string>('ALL');
  const [tooltipState, setTooltipState] = useState<{
    cell: SoilHeatmapCell;
    xPct: number;
    yPct: number;
  } | null>(null);

  const cells = useMemo(
    () => buildSoilHeatmapCells(soilRecords, irrigationLogs),
    [soilRecords, irrigationLogs],
  );

  const uniqueFields = useMemo(
    () => Array.from(new Set(cells.map((c) => c.fieldName))).sort(),
    [cells],
  );

  const trendSeries = useMemo(
    () => buildSoilTrendSeries(soilRecords, irrigationLogs, trendFieldFilter),
    [soilRecords, irrigationLogs, trendFieldFilter],
  );

  const trendSummary = useMemo(() => computeTrendSummary(trendSeries), [trendSeries]);

  const activeCell = useMemo(() => {
    if (cells.length === 0) return null;
    if (selectedId) {
      const found = cells.find((c) => c.id === selectedId);
      if (found) return found;
    }
    return cells[0];
  }, [cells, selectedId]);

  useEffect(() => {
    if (cells.length > 0 && (!selectedId || !cells.some((c) => c.id === selectedId))) {
      setSelectedId(cells[0].id);
    }
  }, [cells, selectedId]);

  useEffect(() => {
    if (trendFieldFilter !== 'ALL' && !uniqueFields.includes(trendFieldFilter)) {
      setTrendFieldFilter('ALL');
    }
  }, [uniqueFields, trendFieldFilter]);

  const summary = useMemo(() => {
    if (cells.length === 0) {
      return { avgPh: 0, avgMoisture: null as number | null, avgHealth: 0, flaggedCount: 0 };
    }
    const avgPh = Number((cells.reduce((acc, c) => acc + c.ph, 0) / cells.length).toFixed(1));
    const moistureCells = cells.filter((c) => c.moisturePercent !== null);
    const avgMoisture =
      moistureCells.length > 0
        ? Math.round(
            moistureCells.reduce((acc, c) => acc + (c.moisturePercent || 0), 0) / moistureCells.length,
          )
        : null;
    const avgHealth = Math.round(cells.reduce((acc, c) => acc + c.healthScore, 0) / cells.length);
    const flaggedCount = cells.filter(
      (c) =>
        c.phStatus.band !== 'Optimal' ||
        c.moistureStatus.band === 'Dry Stress' ||
        c.moistureStatus.band === 'Saturated',
    ).length;
    return { avgPh, avgMoisture, avgHealth, flaggedCount };
  }, [cells]);

  useEffect(() => {
    const svgNode = svgRef.current;
    if (!svgNode) return;
    const svg = d3.select(svgNode);
    svg.selectAll('*').remove();

    if (cells.length === 0) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Layout geometry for custom D3 honeycomb tiles + optional overlaid historical trend chart
    const cols = cells.length <= 2 ? cells.length : cells.length <= 6 ? 3 : 4;
    const rows = Math.ceil(cells.length / cols);
    const hexRadius = cells.length <= 4 ? 64 : 56;
    const hexWidth = Math.sqrt(3) * hexRadius;
    const colStep = hexWidth + 24;
    const rowStep = hexRadius * 1.62 + 24;
    const padTop = 76;
    const padX = 88;
    const legendHeight = 82;
    const overlayBandHeight = showTrendOverlay && trendSeries.length > 0 ? 196 : 0;

    const width = Math.max(620, cols * colStep + padX * 1.45);
    const hexAreaBottom = padTop + rows * rowStep;
    const height = hexAreaBottom + overlayBandHeight + legendHeight;

    svg.attr('viewBox', `0 0 ${width} ${height}`).attr('preserveAspectRatio', 'xMidYMid meet');

    // D3 Continuous Agronomic Color Scales
    const phColorScale = d3
      .scaleLinear<string>()
      .domain([4.5, 5.8, 6.8, 7.5, 9.0])
      .range(['#B95134', '#D9944A', '#2E7D5B', '#48916A', '#5A6E9A'])
      .clamp(true);

    const moistureColorScale = d3
      .scaleLinear<string>()
      .domain([0, 28, 45, 65, 84, 100])
      .range(['#D8AC63', '#CC9846', '#3A9A84', '#277D71', '#226282', '#17425C'])
      .clamp(true);

    const dropletScale = d3.scaleSqrt().domain([0, 100]).range([5, 13]).clamp(true);

    // SVG Definitions
    const defs = svg.append('defs');

    const bgGrad = defs
      .append('linearGradient')
      .attr('id', 'soil-canvas-bg')
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '100%')
      .attr('y2', '100%');
    bgGrad.append('stop').attr('offset', '0%').attr('stop-color', '#0C241C');
    bgGrad.append('stop').attr('offset', '100%').attr('stop-color', '#15382B');

    const phAreaGrad = defs
      .append('linearGradient')
      .attr('id', 'trend-ph-area')
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '0%')
      .attr('y2', '100%');
    phAreaGrad.append('stop').attr('offset', '0%').attr('stop-color', '#E5C77B').attr('stop-opacity', 0.28);
    phAreaGrad.append('stop').attr('offset', '100%').attr('stop-color', '#E5C77B').attr('stop-opacity', 0.0);

    const moistAreaGrad = defs
      .append('linearGradient')
      .attr('id', 'trend-moisture-area')
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '0%')
      .attr('y2', '100%');
    moistAreaGrad.append('stop').attr('offset', '0%').attr('stop-color', '#5EEAD4').attr('stop-opacity', 0.24);
    moistAreaGrad.append('stop').attr('offset', '100%').attr('stop-color', '#5EEAD4').attr('stop-opacity', 0.0);

    const phGrad = defs.append('linearGradient').attr('id', 'legend-ph-grad');
    d3.range(0, 1.01, 0.1).forEach((t) => {
      phGrad
        .append('stop')
        .attr('offset', `${Math.round(t * 100)}%`)
        .attr('stop-color', phColorScale(4.5 + t * 4.5));
    });

    const moistureGrad = defs.append('linearGradient').attr('id', 'legend-moisture-grad');
    d3.range(0, 1.01, 0.1).forEach((t) => {
      moistureGrad
        .append('stop')
        .attr('offset', `${Math.round(t * 100)}%`)
        .attr('stop-color', moistureColorScale(t * 100));
    });

    // Background field grid canvas
    svg
      .append('rect')
      .attr('x', 0)
      .attr('y', 0)
      .attr('width', width)
      .attr('height', height)
      .attr('rx', 20)
      .attr('fill', 'url(#soil-canvas-bg)');

    // Subtle contour rings in background
    const bgGrid = svg.append('g').attr('opacity', 0.12).attr('pointer-events', 'none');
    [0.32, 0.52, 0.74].forEach((factor) => {
      bgGrid
        .append('ellipse')
        .attr('cx', width * 0.5)
        .attr('cy', hexAreaBottom * 0.52)
        .attr('rx', width * factor * 0.55)
        .attr('ry', hexAreaBottom * factor * 0.52)
        .attr('fill', 'none')
        .attr('stroke', '#E5C77B')
        .attr('stroke-dasharray', '4 6');
    });

    // Header label inside SVG
    svg
      .append('text')
      .attr('x', 26)
      .attr('y', 30)
      .attr('fill', '#E5C77B')
      .attr('font-size', '11px')
      .attr('font-weight', '700')
      .attr('letter-spacing', '0.1em')
      .text(
        metricMode === 'combined'
          ? 'DUAL-FACET HEXAGONAL HEATMAP · LEFT = SOIL pH · RIGHT = MOISTURE %'
          : metricMode === 'ph'
            ? 'SOIL pH SPECTRUM HEXAGON MATRIX (4.5 ACIDIC → 9.0 ALKALINE)'
            : 'ROOT-ZONE MOISTURE SATURATION MATRIX (0% DRY → 100% SATURATED)',
      );

    // Position nodes in centered honeycomb grid
    const gridTotalWidth = (cols - 1) * colStep + (rows > 1 ? colStep * 0.32 : 0);
    const startX = (width - gridTotalWidth) / 2;

    const nodes = cells.map((cell, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const staggerX = row % 2 === 1 ? colStep * 0.32 : 0;
      const cx = startX + col * colStep + staggerX;
      const cy = padTop + row * rowStep + hexRadius * 0.35;
      const paths = buildSplitHexagonPaths(cx, cy, hexRadius);
      return { cell, cx, cy, ...paths };
    });

    const nodeGroups = svg
      .append('g')
      .selectAll<SVGGElement, (typeof nodes)[number]>('g.soil-hex-node')
      .data(nodes, (d) => d.cell.id)
      .join('g')
      .attr('class', 'soil-hex-node')
      .style('cursor', 'pointer')
      .attr('tabindex', 0)
      .attr('role', 'button')
      .attr(
        'aria-label',
        (d) =>
          `${d.cell.fieldName}, pH ${d.cell.ph}, moisture ${
            d.cell.moisturePercent !== null ? `${d.cell.moisturePercent}%` : 'not recorded'
          }, health score ${d.cell.healthScore} out of 100`,
      );

    // Render custom D3 geometric hexagon shapes per mode
    nodeGroups.each(function (d) {
      const g = d3.select(this);
      const isSelected = activeCell?.id === d.cell.id;
      const phFill = phColorScale(d.cell.ph);
      const mFill =
        d.cell.moisturePercent !== null ? moistureColorScale(d.cell.moisturePercent) : '#606F68';

      if (metricMode === 'combined') {
        g.append('path').attr('d', d.phHalfPath).attr('fill', phFill).attr('fill-opacity', 0.92);
        g.append('path').attr('d', d.moistureHalfPath).attr('fill', mFill).attr('fill-opacity', 0.92);
        g.append('line')
          .attr('x1', d.cx)
          .attr('y1', d.cy - hexRadius + 3)
          .attr('x2', d.cx)
          .attr('y2', d.cy + hexRadius - 3)
          .attr('stroke', '#FAF9F4')
          .attr('stroke-opacity', 0.45)
          .attr('stroke-width', 1.2);
      } else if (metricMode === 'ph') {
        g.append('path').attr('d', d.fullHexPath).attr('fill', phFill).attr('fill-opacity', 0.92);

        const phArcAngle = d3
          .scaleLinear()
          .domain([4.0, 9.5])
          .range([-Math.PI * 0.8, Math.PI * 0.8])
          .clamp(true)(d.cell.ph);

        const arcGen = d3
          .arc<unknown>()
          .innerRadius(hexRadius * 0.44)
          .outerRadius(hexRadius * 0.56)
          .startAngle(-Math.PI * 0.8)
          .cornerRadius(4);

        g.append('path')
          .attr('transform', `translate(${d.cx},${d.cy})`)
          .attr('d', arcGen({ endAngle: Math.PI * 0.8 } as any) || '')
          .attr('fill', '#0C241C')
          .attr('fill-opacity', 0.35);

        g.append('path')
          .attr('transform', `translate(${d.cx},${d.cy})`)
          .attr('d', arcGen({ endAngle: phArcAngle } as any) || '')
          .attr('fill', '#E5C77B');
      } else {
        g.append('path').attr('d', d.fullHexPath).attr('fill', mFill).attr('fill-opacity', 0.92);

        const pct = d.cell.moisturePercent ?? 0;
        const mAngle = -Math.PI + (pct / 100) * Math.PI * 2;
        const mArc = d3
          .arc<unknown>()
          .innerRadius(hexRadius * 0.45)
          .outerRadius(hexRadius * 0.57)
          .startAngle(-Math.PI)
          .cornerRadius(4);

        g.append('path')
          .attr('transform', `translate(${d.cx},${d.cy})`)
          .attr('d', mArc({ endAngle: Math.PI } as any) || '')
          .attr('fill', '#0C241C')
          .attr('fill-opacity', 0.35);

        if (d.cell.moisturePercent !== null) {
          g.append('path')
            .attr('transform', `translate(${d.cx},${d.cy})`)
            .attr('d', mArc({ endAngle: mAngle } as any) || '')
            .attr('fill', '#FAF9F4');
        }
      }

      // Outer Hex Frame
      g.append('path')
        .attr('d', d.fullHexPath)
        .attr('fill', 'none')
        .attr('stroke', isSelected ? '#E5C77B' : '#FAF9F4')
        .attr('stroke-opacity', isSelected ? 1 : 0.42)
        .attr('stroke-width', isSelected ? 3.2 : 1.4);

      // Inner dark badge circle
      g.append('circle')
        .attr('cx', d.cx)
        .attr('cy', d.cy)
        .attr('r', hexRadius * 0.45)
        .attr('fill', '#0C241C')
        .attr('fill-opacity', 0.78)
        .attr('stroke', '#E5C77B')
        .attr('stroke-opacity', isSelected ? 0.85 : 0.28)
        .attr('stroke-width', 1);

      if (metricMode !== 'ph') {
        const dropRadius =
          d.cell.moisturePercent !== null ? dropletScale(d.cell.moisturePercent) : 6;
        g.append('path')
          .attr('transform', `translate(${d.cx}, ${d.cy - 16}) scale(0.55)`)
          .attr('d', buildMoistureDropletPath(dropRadius))
          .attr('fill', d.cell.moisturePercent !== null ? '#9EE6D5' : '#8A9690')
          .attr('fill-opacity', 0.92);
      }

      const primaryText =
        metricMode === 'ph'
          ? `${d.cell.ph}`
          : metricMode === 'moisture'
            ? d.cell.moisturePercent !== null
              ? `${d.cell.moisturePercent}%`
              : 'N/A'
            : `${d.cell.ph} | ${d.cell.moisturePercent !== null ? `${d.cell.moisturePercent}%` : '—'}`;

      g.append('text')
        .attr('x', d.cx)
        .attr('y', metricMode === 'ph' ? d.cy + 3 : d.cy + 5)
        .attr('text-anchor', 'middle')
        .attr('fill', '#FAF9F4')
        .attr('font-size', metricMode === 'combined' ? '10.5px' : '15px')
        .attr('font-weight', '700')
        .attr('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace')
        .text(primaryText);

      g.append('text')
        .attr('x', d.cx)
        .attr('y', d.cy + 19)
        .attr('text-anchor', 'middle')
        .attr('fill', '#E5C77B')
        .attr('font-size', '9px')
        .attr('font-weight', '600')
        .text(`H:${d.cell.healthScore}`);

      const truncated =
        d.cell.fieldName.length > 18 ? `${d.cell.fieldName.slice(0, 16)}…` : d.cell.fieldName;
      g.append('text')
        .attr('x', d.cx)
        .attr('y', d.cy + hexRadius + 16)
        .attr('text-anchor', 'middle')
        .attr('fill', isSelected ? '#E5C77B' : '#FAF9F4')
        .attr('font-size', '11px')
        .attr('font-weight', isSelected ? '700' : '600')
        .text(truncated);

      g.append('text')
        .attr('x', d.cx)
        .attr('y', d.cy + hexRadius + 29)
        .attr('text-anchor', 'middle')
        .attr('fill', '#FAF9F4')
        .attr('fill-opacity', 0.65)
        .attr('font-size', '9.5px')
        .attr('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace')
        .text(d.cell.date);
    });

    if (!prefersReduced) {
      nodeGroups
        .attr('opacity', 0)
        .transition()
        .duration(360)
        .delay((_d, i) => i * 45)
        .attr('opacity', 1);
    }

    nodeGroups
      .on('mouseenter', function (_event, d) {
        setTooltipState({
          cell: d.cell,
          xPct: Math.min(82, Math.max(18, (d.cx / width) * 100)),
          yPct: Math.min(72, Math.max(14, (d.cy / height) * 100)),
        });
      })
      .on('mouseleave', () => setTooltipState(null))
      .on('click', (_event, d) => setSelectedId(d.cell.id))
      .on('keydown', (event: KeyboardEvent, d) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          setSelectedId(d.cell.id);
        }
      });

    // =========================================================================
    // HISTORICAL TREND LINE OVERLAY (directly inside heatmap SVG)
    // =========================================================================
    if (showTrendOverlay && trendSeries.length > 0) {
      const boxX = 24;
      const boxY = hexAreaBottom + 8;
      const boxW = width - 48;
      const boxH = 176;

      const overlayG = svg
        .append('g')
        .attr('class', 'soil-trend-overlay')
        .attr('data-testid', 'soil-trend-overlay');

      // Frosted container card over heatmap grid
      overlayG
        .append('rect')
        .attr('x', boxX)
        .attr('y', boxY)
        .attr('width', boxW)
        .attr('height', boxH)
        .attr('rx', 14)
        .attr('fill', '#071913')
        .attr('fill-opacity', 0.88)
        .attr('stroke', '#E5C77B')
        .attr('stroke-opacity', 0.35)
        .attr('stroke-width', 1.2);

      // Header inside overlay
      overlayG
        .append('text')
        .attr('x', boxX + 16)
        .attr('y', boxY + 20)
        .attr('fill', '#E5C77B')
        .attr('font-size', '10px')
        .attr('font-weight', '700')
        .attr('letter-spacing', '0.08em')
        .text(
          `HISTORICAL PROGRESSION OVERLAY · ${
            trendFieldFilter === 'ALL' ? 'ALL PLOTS' : trendFieldFilter.toUpperCase()
          } (${trendSeries.length} READINGS)`,
        );

      // Inline key pills inside SVG top-right
      const keyG = overlayG
        .append('g')
        .attr('transform', `translate(${boxX + boxW - 220}, ${boxY + 12})`);
      if (metricMode !== 'moisture') {
        keyG.append('line').attr('x1', 0).attr('y1', 4).attr('x2', 16).attr('y2', 4).attr('stroke', '#E5C77B').attr('stroke-width', 2.4);
        keyG.append('circle').attr('cx', 8).attr('cy', 4).attr('r', 3).attr('fill', '#E5C77B');
        keyG.append('text').attr('x', 22).attr('y', 7.5).attr('fill', '#E5C77B').attr('font-size', '9.5px').attr('font-weight', '600').text('pH Curve');
      }
      if (metricMode !== 'ph') {
        const mOffset = metricMode === 'combined' ? 92 : 0;
        keyG.append('line').attr('x1', mOffset).attr('y1', 4).attr('x2', mOffset + 16).attr('y2', 4).attr('stroke', '#5EEAD4').attr('stroke-width', 2.4).attr('stroke-dasharray', '4 2');
        keyG.append('circle').attr('cx', mOffset + 8).attr('cy', 4).attr('r', 3).attr('fill', '#5EEAD4');
        keyG.append('text').attr('x', mOffset + 22).attr('y', 7.5).attr('fill', '#5EEAD4').attr('font-size', '9.5px').attr('font-weight', '600').text('Moisture %');
      }

      // Inner plot coordinates
      const padLeft = 46;
      const padRight = 46;
      const plotX0 = boxX + padLeft;
      const plotX1 = boxX + boxW - padRight;
      const plotY0 = boxY + 36;
      const plotY1 = boxY + boxH - 30;

      const xDomain = trendSeries.map((pt, idx) => `${pt.date}__${idx}`);
      const xScale = d3
        .scalePoint<string>()
        .domain(xDomain)
        .range([plotX0 + 14, plotX1 - 14])
        .padding(0.25);

      const phYScale = d3.scaleLinear().domain([4.5, 9.0]).range([plotY1, plotY0]).clamp(true);
      const moistYScale = d3.scaleLinear().domain([0, 100]).range([plotY1, plotY0]).clamp(true);

      // Optimal pH band (6.0 - 7.5)
      if (metricMode !== 'moisture') {
        const optTop = phYScale(7.5);
        const optBot = phYScale(6.0);
        overlayG
          .append('rect')
          .attr('x', plotX0)
          .attr('y', optTop)
          .attr('width', plotX1 - plotX0)
          .attr('height', Math.max(4, optBot - optTop))
          .attr('fill', '#2E7D5B')
          .attr('fill-opacity', 0.16);
      }

      // Horizontal reference gridlines
      [0.25, 0.5, 0.75].forEach((f) => {
        const gy = plotY0 + (plotY1 - plotY0) * f;
        overlayG
          .append('line')
          .attr('x1', plotX0)
          .attr('x2', plotX1)
          .attr('y1', gy)
          .attr('y2', gy)
          .attr('stroke', '#FAF9F4')
          .attr('stroke-opacity', 0.12)
          .attr('stroke-dasharray', '3 4');
      });

      // Left axis: Soil pH
      if (metricMode !== 'moisture') {
        const leftAxis = d3.axisLeft(phYScale).tickValues([4.5, 6.0, 7.5, 9.0]).tickSize(3);
        const leftG = overlayG
          .append('g')
          .attr('transform', `translate(${plotX0}, 0)`)
          .call(leftAxis);
        leftG.selectAll('text').attr('fill', '#E5C77B').attr('font-size', '9px').attr('font-family', 'ui-monospace, monospace');
        leftG.selectAll('line, path').attr('stroke', '#E5C77B').attr('stroke-opacity', 0.4);
      }

      // Right axis: Moisture %
      if (metricMode !== 'ph') {
        const rightAxis = d3
          .axisRight(moistYScale)
          .tickValues([0, 35, 70, 100])
          .tickFormat((v) => `${v}%`)
          .tickSize(3);
        const rightG = overlayG
          .append('g')
          .attr('transform', `translate(${plotX1}, 0)`)
          .call(rightAxis);
        rightG.selectAll('text').attr('fill', '#5EEAD4').attr('font-size', '9px').attr('font-family', 'ui-monospace, monospace');
        rightG.selectAll('line, path').attr('stroke', '#5EEAD4').attr('stroke-opacity', 0.4);
      }

      // Bottom axis: Dates
      const bottomAxis = d3
        .axisBottom(xScale)
        .tickFormat((val) => {
          const idx = Number(String(val).split('__')[1] ?? 0);
          const pt = trendSeries[idx];
          return pt ? pt.date.slice(5) : '';
        })
        .tickSize(3);
      const bottomG = overlayG
        .append('g')
        .attr('transform', `translate(0, ${plotY1})`)
        .call(bottomAxis);
      bottomG.selectAll('text').attr('fill', '#FAF9F4').attr('fill-opacity', 0.8).attr('font-size', '9px').attr('font-family', 'ui-monospace, monospace');
      bottomG.selectAll('line, path').attr('stroke', '#FAF9F4').attr('stroke-opacity', 0.25);

      // Moisture Area + Line (rendered behind pH so both remain crisp)
      const moistureIndexed = trendSeries
        .map((pt, idx) => ({ pt, idx }))
        .filter((item): item is { pt: (typeof trendSeries)[number] & { moisturePercent: number }; idx: number } =>
          item.pt.moisturePercent !== null,
        );

      if (metricMode !== 'ph' && moistureIndexed.length > 0) {
        const mArea = d3
          .area<(typeof moistureIndexed)[number]>()
          .x((d) => xScale(`${d.pt.date}__${d.idx}`) ?? plotX0)
          .y0(plotY1)
          .y1((d) => moistYScale(d.pt.moisturePercent))
          .curve(d3.curveMonotoneX);

        const mLine = d3
          .line<(typeof moistureIndexed)[number]>()
          .x((d) => xScale(`${d.pt.date}__${d.idx}`) ?? plotX0)
          .y((d) => moistYScale(d.pt.moisturePercent))
          .curve(d3.curveMonotoneX);

        if (moistureIndexed.length > 1) {
          overlayG
            .append('path')
            .datum(moistureIndexed)
            .attr('d', mArea)
            .attr('fill', 'url(#trend-moisture-area)');

          const mPath = overlayG
            .append('path')
            .datum(moistureIndexed)
            .attr('d', mLine)
            .attr('fill', 'none')
            .attr('stroke', '#5EEAD4')
            .attr('stroke-width', 2.2)
            .attr('stroke-dasharray', '5 3');

          if (!prefersReduced) {
            const len = mPath.node()?.getTotalLength() ?? 0;
            if (len > 0) {
              mPath
                .attr('opacity', 0.2)
                .transition()
                .duration(520)
                .attr('opacity', 1);
            }
          }
        }

        // Droplet markers on moisture points
        moistureIndexed.forEach(({ pt, idx }) => {
          const mx = xScale(`${pt.date}__${idx}`) ?? plotX0;
          const my = moistYScale(pt.moisturePercent);
          const isSel = activeCell?.id === pt.id;
          const mDot = overlayG
            .append('g')
            .style('cursor', 'pointer')
            .on('click', () => setSelectedId(pt.id));

          mDot
            .append('path')
            .attr('transform', `translate(${mx}, ${my}) scale(0.55)`)
            .attr('d', buildMoistureDropletPath(isSel ? 11 : 8))
            .attr('fill', '#5EEAD4')
            .attr('stroke', '#071913')
            .attr('stroke-width', 1.4);

          mDot
            .append('text')
            .attr('x', mx)
            .attr('y', my - 8)
            .attr('text-anchor', 'middle')
            .attr('fill', '#9EE6D5')
            .attr('font-size', '8.5px')
            .attr('font-weight', '700')
            .attr('font-family', 'ui-monospace, monospace')
            .text(`${pt.moisturePercent}%`);
        });
      }

      // Soil pH Area + Line
      if (metricMode !== 'moisture') {
        const phIndexed = trendSeries.map((pt, idx) => ({ pt, idx }));
        const pArea = d3
          .area<(typeof phIndexed)[number]>()
          .x((d) => xScale(`${d.pt.date}__${d.idx}`) ?? plotX0)
          .y0(plotY1)
          .y1((d) => phYScale(d.pt.ph))
          .curve(d3.curveMonotoneX);

        const pLine = d3
          .line<(typeof phIndexed)[number]>()
          .x((d) => xScale(`${d.pt.date}__${d.idx}`) ?? plotX0)
          .y((d) => phYScale(d.pt.ph))
          .curve(d3.curveMonotoneX);

        if (phIndexed.length > 1) {
          overlayG
            .append('path')
            .datum(phIndexed)
            .attr('d', pArea)
            .attr('fill', 'url(#trend-ph-area)');

          const pPath = overlayG
            .append('path')
            .datum(phIndexed)
            .attr('d', pLine)
            .attr('fill', 'none')
            .attr('stroke', '#E5C77B')
            .attr('stroke-width', 2.5);

          if (!prefersReduced) {
            const totalLength = pPath.node()?.getTotalLength() ?? 0;
            if (totalLength > 0) {
              pPath
                .attr('stroke-dasharray', `${totalLength} ${totalLength}`)
                .attr('stroke-dashoffset', totalLength)
                .transition()
                .duration(620)
                .ease(d3.easeCubicOut)
                .attr('stroke-dashoffset', 0);
            }
          }
        }

        phIndexed.forEach(({ pt, idx }) => {
          const px = xScale(`${pt.date}__${idx}`) ?? plotX0;
          const py = phYScale(pt.ph);
          const isSel = activeCell?.id === pt.id;

          const pDot = overlayG
            .append('g')
            .style('cursor', 'pointer')
            .on('click', () => setSelectedId(pt.id));

          pDot
            .append('circle')
            .attr('cx', px)
            .attr('cy', py)
            .attr('r', isSel ? 5.5 : 4)
            .attr('fill', isSel ? '#FAF9F4' : '#E5C77B')
            .attr('stroke', '#071913')
            .attr('stroke-width', 1.6);

          pDot
            .append('text')
            .attr('x', px)
            .attr('y', py + 14)
            .attr('text-anchor', 'middle')
            .attr('fill', '#E5C77B')
            .attr('font-size', '8.5px')
            .attr('font-weight', '700')
            .attr('font-family', 'ui-monospace, monospace')
            .text(`${pt.ph}`);
        });
      }
    }

    // D3 Gradient Legends at bottom of SVG
    const legendY = height - 48;
    const barW = Math.min(210, (width - 90) / 2);

    const phLegend = svg.append('g').attr('transform', `translate(28, ${legendY})`);
    phLegend
      .append('text')
      .attr('x', 0)
      .attr('y', -8)
      .attr('fill', '#FAF9F4')
      .attr('font-size', '10px')
      .attr('font-weight', '600')
      .text('Soil pH (Optimal 6.0–7.5)');
    phLegend
      .append('rect')
      .attr('width', barW)
      .attr('height', 10)
      .attr('rx', 5)
      .attr('fill', 'url(#legend-ph-grad)');
    const phAxisScale = d3.scaleLinear().domain([4.5, 9.0]).range([0, barW]);
    const phAxis = d3.axisBottom(phAxisScale).tickValues([4.5, 6.0, 7.0, 7.5, 9.0]).tickSize(3);
    const phAxisG = phLegend.append('g').attr('transform', 'translate(0, 12)').call(phAxis);
    phAxisG.selectAll('text').attr('fill', '#FAF9F4').attr('fill-opacity', 0.78).attr('font-size', '9px');
    phAxisG.selectAll('line, path').attr('stroke', '#FAF9F4').attr('stroke-opacity', 0.35);

    const mLegendX = width - barW - 28;
    const mLegend = svg.append('g').attr('transform', `translate(${mLegendX}, ${legendY})`);
    mLegend
      .append('text')
      .attr('x', 0)
      .attr('y', -8)
      .attr('fill', '#FAF9F4')
      .attr('font-size', '10px')
      .attr('font-weight', '600')
      .text('Soil Moisture % (Capacity 35–70%)');
    mLegend
      .append('rect')
      .attr('width', barW)
      .attr('height', 10)
      .attr('rx', 5)
      .attr('fill', 'url(#legend-moisture-grad)');
    const mAxisScale = d3.scaleLinear().domain([0, 100]).range([0, barW]);
    const mAxis = d3
      .axisBottom(mAxisScale)
      .tickValues([0, 35, 55, 70, 100])
      .tickFormat((v) => `${v}%`)
      .tickSize(3);
    const mAxisG = mLegend.append('g').attr('transform', 'translate(0, 12)').call(mAxis);
    mAxisG.selectAll('text').attr('fill', '#FAF9F4').attr('fill-opacity', 0.78).attr('font-size', '9px');
    mAxisG.selectAll('line, path').attr('stroke', '#FAF9F4').attr('stroke-opacity', 0.35);
  }, [cells, metricMode, activeCell, showTrendOverlay, trendSeries, trendFieldFilter]);

  return (
    <section
      aria-label="Soil pH and Moisture Land Health Heatmap"
      className="rounded-3xl border border-[#133427]/15 bg-white p-5 sm:p-6 shadow-xs space-y-5"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#9E7827]">
            <Layers className="w-3.5 h-3.5" />
            <span>D3.js Custom Geometric Land Health Map</span>
          </div>
          <h2 className="mt-0.5 font-display text-xl font-bold text-[#133427]">
            Soil pH &amp; Moisture Heatmap + Historical Trend Overlay
          </h2>
          <p className="text-xs text-[#1E2822]/75">
            Each hexagonal tile encodes Soil pH (left) and Moisture % (right), paired directly with a chronological D3 trend-line overlay below. Click any zone or trend node to inspect agronomic care.
          </p>
        </div>

        {/* Mode & Trend Overlay Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Heatmap metric mode"
            className="inline-flex flex-wrap rounded-xl border border-[#133427]/15 bg-[#FAF9F4] p-1 gap-1"
          >
            {MODE_LABELS.map((m) => {
              const active = metricMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMetricMode(m.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#133427] text-[#E5C77B] shadow-xs'
                      : 'text-[#133427]/80 hover:bg-[#DCE8D5]/55'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            aria-pressed={showTrendOverlay}
            onClick={() => setShowTrendOverlay((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              showTrendOverlay
                ? 'border-[#133427] bg-[#133427] text-[#5EEAD4]'
                : 'border-[#133427]/20 bg-[#FAF9F4] text-[#133427]'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Trend Overlay: {showTrendOverlay ? 'ON' : 'OFF'}</span>
          </button>

          {uniqueFields.length > 1 && showTrendOverlay && (
            <select
              aria-label="Filter historical trend overlay by plot"
              value={trendFieldFilter}
              onChange={(e) => setTrendFieldFilter(e.target.value)}
              className="rounded-xl border border-[#133427]/20 bg-[#FAF9F4] px-3 py-2 text-xs font-semibold text-[#133427] cursor-pointer"
            >
              <option value="ALL">All Plots Timeline</option>
              {uniqueFields.map((fname) => (
                <option key={fname} value={fname}>
                  {fname}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Summary KPIs */}
      {cells.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl border border-[#133427]/12 bg-[#FAF9F4] px-3.5 py-2.5">
            <p className="text-[11px] font-medium text-[#1E2822]/65">Mapped Soil Zones</p>
            <p className="font-mono text-lg font-bold text-[#133427] tabular-nums">{cells.length}</p>
          </div>
          <div className="rounded-xl border border-[#133427]/12 bg-[#FAF9F4] px-3.5 py-2.5">
            <p className="text-[11px] font-medium text-[#1E2822]/65">Mean Soil pH</p>
            <p className="font-mono text-lg font-bold text-[#133427] tabular-nums">
              {summary.avgPh}
              {trendSummary.count >= 2 && (
                <span className="ml-1.5 text-[11px] font-sans font-semibold text-[#9E7827]">
                  ({trendSummary.phDelta >= 0 ? `+${trendSummary.phDelta}` : trendSummary.phDelta} {trendSummary.phDirection})
                </span>
              )}
            </p>
          </div>
          <div className="rounded-xl border border-[#133427]/12 bg-[#FAF9F4] px-3.5 py-2.5">
            <p className="text-[11px] font-medium text-[#1E2822]/65">Mean Moisture</p>
            <p className="font-mono text-lg font-bold text-[#277D71] tabular-nums">
              {summary.avgMoisture !== null ? `${summary.avgMoisture}%` : '—'}
              {trendSummary.moistureDelta !== null && (
                <span className="ml-1.5 text-[11px] font-sans font-semibold text-[#277D71]">
                  ({trendSummary.moistureDelta >= 0 ? `+${trendSummary.moistureDelta}%` : `${trendSummary.moistureDelta}%`}{' '}
                  {trendSummary.moistureDirection})
                </span>
              )}
            </p>
          </div>
          <div className="rounded-xl border border-[#133427]/12 bg-[#FAF9F4] px-3.5 py-2.5">
            <p className="text-[11px] font-medium text-[#1E2822]/65">Avg Land Health Score</p>
            <p className="font-mono text-lg font-bold text-[#9E7827] tabular-nums">
              {summary.avgHealth}/100
              {summary.flaggedCount > 0 ? (
                <span className="ml-1.5 text-[11px] font-sans font-semibold text-[#C86D44]">
                  ({summary.flaggedCount} watch)
                </span>
              ) : null}
            </p>
          </div>
        </div>
      )}

      {/* Main D3 Canvas + Selected Zone Inspector */}
      {cells.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#133427]/25 bg-[#FAF9F4] p-8 text-center space-y-2">
          <FlaskConical className="w-7 h-7 text-[#9E7827] mx-auto" />
          <p className="font-display text-base font-bold text-[#133427]">
            No Soil Records Logged Yet
          </p>
          <p className="text-xs text-[#1E2822]/75 max-w-md mx-auto">
            Add your first Soil Health Card or soil moisture test in the form below to generate your interactive D3.js land health heatmap and historical trend overlay.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* D3.js SVG Container */}
          <div className="xl:col-span-8 space-y-3">
            <div className="relative rounded-2xl overflow-hidden border border-[#133427]/20 bg-[#0C241C] shadow-inner">
              <svg
                ref={svgRef}
                data-testid="soil-d3-heatmap"
                className="w-full h-auto block select-none"
                role="img"
                aria-label="Interactive D3.js hexagonal heatmap with overlaid historical soil pH and moisture progression trend lines"
              />

              {tooltipState && (
                <div
                  style={{
                    left: `${tooltipState.xPct}%`,
                    top: `${tooltipState.yPct}%`,
                    transform: 'translate(-50%, -105%)',
                  }}
                  className="pointer-events-none absolute z-10 w-52 rounded-xl border border-[#E5C77B]/45 bg-[#0C241C]/95 p-3 text-[11px] text-[#FAF9F4] shadow-xl backdrop-blur-sm"
                >
                  <p className="font-bold text-[#E5C77B] truncate">{tooltipState.cell.fieldName}</p>
                  <p className="text-[#FAF9F4]/70 font-mono text-[10px]">
                    {tooltipState.cell.date} · {tooltipState.cell.texture}
                  </p>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5 font-mono">
                    <div>
                      <span className="text-[#FAF9F4]/60">pH: </span>
                      <span className="font-bold">{tooltipState.cell.ph}</span>
                    </div>
                    <div>
                      <span className="text-[#FAF9F4]/60">Moist: </span>
                      <span className="font-bold">
                        {tooltipState.cell.moisturePercent !== null
                          ? `${tooltipState.cell.moisturePercent}%`
                          : 'N/A'}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Keyboard-accessible quick plot selector */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold text-[#1E2822]/70">Zones:</span>
              {cells.map((cell) => {
                const isActive = activeCell?.id === cell.id;
                return (
                  <button
                    key={cell.id}
                    type="button"
                    onClick={() => setSelectedId(cell.id)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#133427] text-[#E5C77B]'
                        : 'border border-[#133427]/15 bg-[#FAF9F4] text-[#133427] hover:bg-[#DCE8D5]/55'
                    }`}
                  >
                    {cell.fieldName} ({cell.date.slice(5)})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Zone Detail Inspector */}
          {activeCell && (
            <div
              role="region"
              aria-live="polite"
              aria-label="Selected Soil Zone Analysis"
              className="xl:col-span-4 rounded-2xl border border-[#133427]/15 bg-[#FAF9F4] p-4 space-y-4"
            >
              <div className="flex items-start justify-between gap-2 border-b border-[#133427]/10 pb-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#9E7827]">
                    Selected Land Zone
                  </p>
                  <h3 className="font-display text-lg font-bold text-[#133427]">
                    {activeCell.fieldName}
                  </h3>
                  <p className="text-xs text-[#1E2822]/70">
                    {activeCell.texture} · {activeCell.date} ·{' '}
                    {activeCell.source === 'laboratory' ? 'Lab SHC' : 'Field Log'}
                  </p>
                </div>
                <div className="rounded-xl bg-[#133427] px-3 py-1.5 text-center text-[#FAF9F4]">
                  <p className="text-[9px] uppercase tracking-wider text-[#E5C77B]">Health</p>
                  <p className="font-mono text-base font-bold tabular-nums">{activeCell.healthScore}</p>
                </div>
              </div>

              {/* pH Card */}
              <div className="rounded-xl border border-[#133427]/12 bg-white p-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#133427]">
                    <FlaskConical className="w-3.5 h-3.5 text-[#9E7827]" />
                    Soil pH
                  </span>
                  <span
                    className="font-mono font-bold px-2 py-0.5 rounded-md text-white text-[11px]"
                    style={{ backgroundColor: activeCell.phStatus.color }}
                  >
                    {activeCell.ph} · {activeCell.phStatus.label}
                  </span>
                </div>
                <p className="text-[11px] text-[#1E2822]/80 leading-relaxed">
                  {activeCell.phStatus.guidance}
                </p>
              </div>

              {/* Moisture Card */}
              <div className="rounded-xl border border-[#133427]/12 bg-white p-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#133427]">
                    <Droplets className="w-3.5 h-3.5 text-[#2E8B7A]" />
                    Soil Moisture
                  </span>
                  <span
                    className="font-mono font-bold px-2 py-0.5 rounded-md text-white text-[11px]"
                    style={{ backgroundColor: activeCell.moistureStatus.color }}
                  >
                    {activeCell.moisturePercent !== null
                      ? `${activeCell.moisturePercent}% · ${activeCell.moistureStatus.label}`
                      : 'Not Recorded'}
                  </span>
                </div>
                <p className="text-[11px] text-[#1E2822]/80 leading-relaxed">
                  {activeCell.moistureStatus.guidance}
                </p>
                {activeCell.moistureOrigin === 'irrigation-log' && (
                  <p className="text-[10px] font-medium text-[#277D71]">
                    Correlated from latest matching Irrigation Log for {activeCell.fieldName}.
                  </p>
                )}
              </div>

              {/* NPK & Organic Carbon Mini Grid */}
              <div className="grid grid-cols-4 gap-2 text-center">
                {[
                  { k: 'N', v: activeCell.nitrogen, unit: 'kg' },
                  { k: 'P', v: activeCell.phosphorus, unit: 'kg' },
                  { k: 'K', v: activeCell.potassium, unit: 'kg' },
                  { k: 'OC', v: `${activeCell.organicCarbon}%`, unit: '' },
                ].map((m) => (
                  <div
                    key={m.k}
                    className="rounded-lg border border-[#133427]/10 bg-white px-2 py-1.5"
                  >
                    <p className="text-[10px] font-bold text-[#9E7827]">{m.k}</p>
                    <p className="font-mono text-xs font-bold text-[#133427] tabular-nums">
                      {m.v}
                      {m.unit ? <span className="text-[9px] font-normal">/{m.unit}</span> : ''}
                    </p>
                  </div>
                ))}
              </div>

              {activeCell.notes && (
                <div className="flex items-start gap-2 rounded-lg bg-[#DCE8D5]/45 px-3 py-2 text-[11px] text-[#133427]">
                  <ShieldAlert className="w-3.5 h-3.5 text-[#9E7827] shrink-0 mt-0.5" />
                  <span>{activeCell.notes}</span>
                </div>
              )}

              {onSelectFieldForForm && (
                <button
                  type="button"
                  onClick={() => onSelectFieldForForm(activeCell.fieldName, activeCell.texture)}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#133427]/20 bg-white py-2 text-xs font-semibold text-[#133427] hover:bg-[#DCE8D5]/45 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#9E7827]" />
                  <span>Log New Test for {activeCell.fieldName}</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
