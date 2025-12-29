'use client';

import { useEffect, useMemo, useState, type JSX } from 'react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
  AlertTriangle,
  BarChart3,
  FileText,
  FileType,
  Loader2,
  PieChart,
  Share2,
  SlidersHorizontal,
  Tag,
} from 'lucide-react';
import JSZip from 'jszip';
import { useAuth } from '../../../context/auth-context';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

type SummaryValueType = 'percentage' | 'days' | 'currency';

type ReportSummaryItem = {
  key: string;
  title: string;
  value: number | null;
  valueType: SummaryValueType;
  delta: string;
};

type Narrative = {
  heading: string;
  body: string;
  tags: string[];
};

type Snapshot = {
  launchesShipped: number;
  activeSquads: number;
  escalationsResolved: number;
};

type SectionVisibility = {
  summary: boolean;
  narratives: boolean;
  snapshot: boolean;
};

type ExportPreset = {
  label: string;
  hint: string;
  theme: 'dark' | 'blue' | 'emerald';
};

type ReportResponse = {
  role: 'admin' | 'project_manager' | 'engineer';
  period: string;
  range: { start: string; end: string; windowDays: number };
  summary: ReportSummaryItem[];
  narratives: Narrative[];
  snapshot: Snapshot;
  exports: ExportPreset[];
};

const summaryIconMap: Record<string, JSX.Element> = {
  portfolio_health: <PieChart className="h-5 w-5" />,
  delivery_cadence: <BarChart3 className="h-5 w-5" />,
  revenue_influence: <FileText className="h-5 w-5" />,
};

const exportThemeMap: Record<ExportPreset['theme'], string> = {
  dark: 'bg-slate-900 text-white hover:bg-slate-800',
  blue: 'bg-blue-600 text-white hover:bg-blue-500',
  emerald: 'bg-emerald-600 text-white hover:bg-emerald-500',
};

const sectionLabelMap: Record<keyof SectionVisibility, string> = {
  summary: 'Key metrics',
  narratives: 'Narratives',
  snapshot: 'Snapshot',
};

const periodOptions: { value: string; label: string }[] = [
  { value: 'week', label: 'Last 7 days' },
  { value: 'month', label: 'This month' },
  { value: 'quarter', label: 'Last 90 days' },
  { value: 'year', label: 'This year' },
];

let cachedLogoBytes: ArrayBuffer | null = null;

const loadReportLogoBytes = async (): Promise<ArrayBuffer | null> => {
  if (cachedLogoBytes) {
    return cachedLogoBytes;
  }

  try {
    const response = await fetch('/rsa-logo.png');
    if (!response.ok) {
      return null;
    }
    const buffer = await response.arrayBuffer();
    cachedLogoBytes = buffer;
    return buffer;
  } catch (error) {
    console.error('Unable to load report logo asset', error);
    return null;
  }
};

const formatDateTime = (date: Date) =>
  date.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

type PdfCustomizationOptions = {
  report: ReportResponse;
  roleLabel: string;
  rangeLabel: string;
  summaryItems: ReportSummaryItem[];
  narratives: Narrative[];
  includeSummary: boolean;
  includeNarratives: boolean;
  includeSnapshot: boolean;
  snapshot: Snapshot;
  generatedBy: string;
  generatedAt: Date;
  selectedTags: string[];
  searchTerm: string;
  selectedMetricKeys: string[];
  appliedPeriodLabel: string;
  visibleSections: SectionVisibility;
};

const currencyFormatter = new Intl.NumberFormat(undefined, {
  style: 'currency',
  currency: 'RWF',
  currencyDisplay: 'code',
  maximumFractionDigits: 0,
});

const formatSummaryValue = (item: ReportSummaryItem) => {
  if (item.value === null) return '—';
  switch (item.valueType) {
    case 'percentage':
      return `${item.value.toFixed(1)}%`;
    case 'days':
      return `${item.value.toFixed(1)} days`;
    case 'currency':
      return currencyFormatter.format(item.value);
    default:
      return String(item.value);
  }
};

const formatRangeLabel = (start: string, end: string, windowDays: number) => {
  const startDate = start ? new Date(start) : null;
  const endDate = end ? new Date(end) : null;
  if (!startDate || !endDate || Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return `Last ${windowDays} days`;
  }
  const startLabel = startDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const endLabel = endDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return `${startLabel} – ${endLabel}`;
};

const escapeCsv = (value: string) => `"${value.replace(/"/g, '""')}"`;

const createExecutiveSummaryPdf = async (options: PdfCustomizationOptions) => {
  const {
    report,
    roleLabel,
    rangeLabel,
    summaryItems,
    narratives,
    includeSummary,
    includeNarratives,
    includeSnapshot,
    snapshot,
    generatedBy,
    generatedAt,
    selectedTags,
    searchTerm,
    selectedMetricKeys,
    appliedPeriodLabel,
    visibleSections,
  } = options;

  const doc = await PDFDocument.create();
  doc.setCreator('RSA Delivery Intelligence');
  doc.setTitle(`RSA Delivery Report — ${report.period}`);

  const page = doc.addPage([612, 792]);
  const { width, height } = page.getSize();
  const marginX = 48;
  const marginY = 48;
  const contentWidth = width - marginX * 2;

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const accentBlue = rgb(59 / 255, 130 / 255, 246 / 255);
  const slate900 = rgb(15 / 255, 23 / 255, 42 / 255);
  const slate700 = rgb(51 / 255, 65 / 255, 85 / 255);
  const slate600 = rgb(71 / 255, 85 / 255, 105 / 255);
  const slate500 = rgb(100 / 255, 116 / 255, 139 / 255);
  const slate300 = rgb(148 / 255, 163 / 255, 184 / 255);
  const slate200 = rgb(203 / 255, 213 / 255, 225 / 255);
  const slate100 = rgb(226 / 255, 232 / 255, 240 / 255);
  const slate50 = rgb(248 / 255, 250 / 255, 252 / 255);

  const headerHeight = 118;
  const headerBottom = height - headerHeight;

  page.drawRectangle({
    x: 0,
    y: headerBottom,
    width,
    height: headerHeight,
    color: slate900,
  });

  let logoWidth = 0;
  const logoBytes = await loadReportLogoBytes();
  if (logoBytes) {
    try {
      const logoImage = await doc.embedPng(logoBytes);
      const logoHeight = 48;
      logoWidth = (logoImage.width / logoImage.height) * logoHeight;
      page.drawImage(logoImage, {
        x: marginX,
        y: headerBottom + (headerHeight - logoHeight) / 2,
        width: logoWidth,
        height: logoHeight,
      });
    } catch (error) {
      console.error('Unable to embed report logo asset', error);
    }
  }

  const headerTextX = marginX + (logoWidth ? logoWidth + 20 : 0);
  let headerY = height - 42;

  const drawHeaderLine = (text: string, size: number, color = slate100) => {
    page.drawText(text, {
      x: headerTextX,
      y: headerY,
      size,
      font: size >= 18 ? fontBold : fontRegular,
      color,
    });
    headerY -= size >= 18 ? 20 : 16;
  };

  drawHeaderLine('Delivery Intelligence Report', 20, rgb(1, 1, 1));
  drawHeaderLine(`Role · ${roleLabel || 'Report viewer'}`, 12);
  drawHeaderLine(`Period · ${report.period} (${appliedPeriodLabel})`, 12);
  drawHeaderLine(`Range · ${rangeLabel || 'Selected period'}`, 12);
  drawHeaderLine(`Generated by ${generatedBy} on ${formatDateTime(generatedAt)}`, 11, slate300);

  let cursorY = headerBottom - 28;

  const visibleSectionLabels = Object.entries(visibleSections)
    .filter(([, isVisible]) => isVisible)
    .map(([key]) => sectionLabelMap[key as keyof SectionVisibility]);

  const metricTitles = summaryItems.map((item) => item.title);

  const filterSummaries = [
    `Applied period · ${appliedPeriodLabel}`,
    `Sections · ${visibleSectionLabels.length ? visibleSectionLabels.join(', ') : 'None'}`,
    `Metrics · ${metricTitles.length ? metricTitles.join(', ') : 'None'}`,
    `Tags · ${selectedTags.length ? selectedTags.join(', ') : 'None'}`,
    `Search · ${searchTerm ? `"${searchTerm}"` : 'None'}`,
  ];

  const filtersBoxHeight = filterSummaries.length * 16 + 32;
  const filtersBoxTop = cursorY;
  const filtersBoxBottom = filtersBoxTop - filtersBoxHeight;

  page.drawRectangle({
    x: marginX,
    y: filtersBoxBottom,
    width: contentWidth,
    height: filtersBoxHeight,
    color: slate50,
    borderColor: slate200,
    borderWidth: 1,
  });

  let filtersLineY = filtersBoxTop - 18;
  filterSummaries.forEach((line) => {
    page.drawText(line, {
      x: marginX + 16,
      y: filtersLineY,
      size: 11,
      font: fontRegular,
      color: slate600,
    });
    filtersLineY -= 14;
  });

  cursorY = filtersBoxBottom - 32;

  const drawSectionHeading = (label: string) => {
    page.drawText(label, {
      x: marginX,
      y: cursorY,
      size: 14,
      font: fontBold,
      color: slate900,
    });
    cursorY -= 22;
  };

  const drawEmptyState = (message: string) => {
    const boxHeight = 54;
    const boxBottom = cursorY - boxHeight;
    page.drawRectangle({
      x: marginX,
      y: boxBottom,
      width: contentWidth,
      height: boxHeight,
      color: slate50,
      borderColor: slate200,
      borderWidth: 1,
    });
    page.drawText(message, {
      x: marginX + 16,
      y: cursorY - 28,
      size: 11,
      font: fontRegular,
      color: slate500,
    });
    cursorY = boxBottom - 28;
  };

  const drawWrappedText = (
    text: string,
    {
      x,
      y,
      size = 11,
      color = slate600,
      lineHeight = size + 4,
      maxWidth = contentWidth,
      font = fontRegular,
    }: {
      x: number;
      y: number;
      size?: number;
      color?: ReturnType<typeof rgb>;
      lineHeight?: number;
      maxWidth?: number;
      font?: typeof fontRegular;
    },
  ) => {
    let currentY = y;
    let line = '';
    const words = text.split(/\s+/);

    words.forEach((word) => {
      const nextLine = line ? `${line} ${word}` : word;
      const lineWidth = font.widthOfTextAtSize(nextLine, size);
      if (lineWidth > maxWidth && line) {
        page.drawText(line, { x, y: currentY, size, font, color });
        currentY -= lineHeight;
        line = word;
      } else if (lineWidth > maxWidth) {
        page.drawText(nextLine, { x, y: currentY, size, font, color });
        currentY -= lineHeight;
        line = '';
      } else {
        line = nextLine;
      }
    });

    if (line) {
      page.drawText(line, { x, y: currentY, size, font, color });
      currentY -= lineHeight;
    }

    return currentY;
  };

  if (includeSummary) {
    drawSectionHeading('Key metrics');

    if (!summaryItems.length) {
      drawEmptyState('No key metrics match the applied filters.');
    } else {
      const cardsPerRow = 2;
      const cardGap = 16;
      const cardWidth = (contentWidth - cardGap) / cardsPerRow;
      const cardHeight = 90;
      let lowestCardBottom = cursorY;

      summaryItems.forEach((item, index) => {
        const row = Math.floor(index / cardsPerRow);
        const col = index % cardsPerRow;
        const cardTop = cursorY - row * (cardHeight + cardGap);
        const cardBottom = cardTop - cardHeight;
        const cardLeft = marginX + col * (cardWidth + cardGap);

        page.drawRectangle({
          x: cardLeft,
          y: cardBottom,
          width: cardWidth,
          height: cardHeight,
          color: rgb(241 / 255, 245 / 255, 249 / 255),
          borderColor: slate200,
          borderWidth: 1,
        });

        page.drawText(item.title.toUpperCase(), {
          x: cardLeft + 16,
          y: cardTop - 20,
          size: 9,
          font: fontBold,
          color: slate600,
        });

        page.drawText(formatSummaryValue(item), {
          x: cardLeft + 16,
          y: cardTop - 42,
          size: 18,
          font: fontBold,
          color: slate900,
        });

        page.drawText(item.delta, {
          x: cardLeft + 16,
          y: cardTop - 62,
          size: 10,
          font: fontRegular,
          color: accentBlue,
        });

        lowestCardBottom = Math.min(lowestCardBottom, cardBottom);
      });

      const rows = Math.ceil(summaryItems.length / cardsPerRow);
      const totalHeight = rows * cardHeight + (rows - 1) * cardGap;
      cursorY = cursorY - totalHeight - 32;
    }
  }

  if (includeNarratives) {
    drawSectionHeading('Narrative highlights');

    if (!narratives.length) {
      drawEmptyState('No narratives matched the applied filters.');
    } else {
      const cappedNarratives = narratives.slice(0, 3);
      cappedNarratives.forEach((story, index) => {
        page.drawText(story.heading, {
          x: marginX,
          y: cursorY,
          size: 12,
          font: fontBold,
          color: slate900,
        });

        cursorY -= 18;
        cursorY = drawWrappedText(story.body, {
          x: marginX,
          y: cursorY,
          size: 11,
          color: slate600,
          lineHeight: 14,
        }) - 4;

        page.drawText(`Tags · ${story.tags.join(' · ')}`, {
          x: marginX,
          y: cursorY,
          size: 10,
          font: fontRegular,
          color: accentBlue,
        });
        cursorY -= 22;

        if (index < cappedNarratives.length - 1) {
          page.drawLine({
            start: { x: marginX, y: cursorY },
            end: { x: marginX + contentWidth, y: cursorY },
            thickness: 1,
            color: slate200,
          });
          cursorY -= 18;
        }
      });

      if (narratives.length > cappedNarratives.length) {
        page.drawText(
          `+${narratives.length - cappedNarratives.length} additional narrative$${
            narratives.length - cappedNarratives.length === 1 ? '' : 's'
          } available in the dashboard`,
          {
            x: marginX,
            y: cursorY,
            size: 10,
            font: fontRegular,
            color: slate500,
          },
        );
        cursorY -= 22;
      }
    }
  }

  if (includeSnapshot) {
    drawSectionHeading('Delivery snapshot');

    const snapshotItems = [
      { label: 'Launches shipped', value: snapshot.launchesShipped.toString() },
      { label: 'Active squads', value: snapshot.activeSquads.toString() },
      { label: 'Escalations resolved', value: snapshot.escalationsResolved.toString() },
    ];

    const rowHeight = 56;
    let lowestRowBottom = cursorY;

    snapshotItems.forEach((item, index) => {
      const rowTop = cursorY - index * (rowHeight + 12);
      const rowBottom = rowTop - rowHeight;

      page.drawRectangle({
        x: marginX,
        y: rowBottom,
        width: contentWidth,
        height: rowHeight,
        color: rgb(239 / 255, 246 / 255, 255 / 255),
        borderColor: accentBlue,
        borderWidth: 1,
      });

      page.drawText(item.label, {
        x: marginX + 18,
        y: rowTop - 18,
        size: 11,
        font: fontRegular,
        color: slate700,
      });

      page.drawText(item.value, {
        x: marginX + contentWidth - 60,
        y: rowTop - 34,
        size: 16,
        font: fontBold,
        color: slate900,
      });

      lowestRowBottom = Math.min(lowestRowBottom, rowBottom);
    });

    cursorY = lowestRowBottom - 32;
  }

  const footerY = Math.max(cursorY, marginY);
  page.drawLine({
    start: { x: marginX, y: footerY },
    end: { x: marginX + contentWidth, y: footerY },
    thickness: 1,
    color: slate200,
  });

  page.drawText('Prepared via RSA Delivery Intelligence', {
    x: marginX,
    y: footerY - 18,
    size: 10,
    font: fontRegular,
    color: slate500,
  });

  const pdfBytes = await doc.save();
  const sourceBuffer = pdfBytes.buffer;

  let blobBuffer: ArrayBuffer;
  if (sourceBuffer instanceof ArrayBuffer) {
    blobBuffer = sourceBuffer.slice(pdfBytes.byteOffset, pdfBytes.byteOffset + pdfBytes.byteLength);
  } else {
    blobBuffer = new ArrayBuffer(pdfBytes.byteLength);
    new Uint8Array(blobBuffer).set(pdfBytes);
  }

  return new Blob([blobBuffer], { type: 'application/pdf' });
};

const createRawDataCsv = (report: ReportResponse, rangeLabel: string) => {
  const rows: string[] = [];
  rows.push('Section,Label,Value');
  rows.push(`Summary,Role,${escapeCsv(report.role)}`);
  rows.push(`Summary,Period,${escapeCsv(report.period)}`);
  rows.push(`Summary,Range,${escapeCsv(rangeLabel || `${report.range.start} to ${report.range.end}`)}`);
  rows.push('');
  rows.push('Metric,Value,Delta');
  report.summary.forEach((item) => {
    rows.push(
      `${escapeCsv(item.title)},${escapeCsv(formatSummaryValue(item))},${escapeCsv(item.delta)}`,
    );
  });
  rows.push('');
  rows.push('Snapshot metric,Value');
  rows.push(`Launches shipped,${report.snapshot.launchesShipped}`);
  rows.push(`Active squads,${report.snapshot.activeSquads}`);
  rows.push(`Escalations resolved,${report.snapshot.escalationsResolved}`);
  rows.push('');
  rows.push('Narrative,Tags,Body');
  report.narratives.forEach((story) => {
    rows.push(
      `${escapeCsv(story.heading)},${escapeCsv(story.tags.join(' '))},${escapeCsv(story.body)}`,
    );
  });

  const csvContent = rows.join('\n');
  return new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
};

const createStakeholderDeckArchive = async (
  report: ReportResponse,
  roleLabel: string,
  rangeLabel: string,
) => {
  const zip = new JSZip();
  const deckFolder = zip.folder('deck');

  const overview = `# Stakeholder briefing\n\nRole: ${roleLabel || report.role}\nPeriod: ${report.period}\nRange: ${rangeLabel || `${report.range.start} to ${report.range.end}`}\n\n## Summary metrics\n${report.summary
    .map((item) => `- ${item.title}: ${formatSummaryValue(item)} (${item.delta})`)
    .join('\n')}\n\n## Narratives\n${report.narratives
    .map((story) => `### ${story.heading}\nTags: ${story.tags.join(', ')}\n${story.body}`)
    .join('\n\n')}\n`;

  deckFolder?.file('overview.md', overview);

  const snapshotCsv = ['Metric,Value'];
  snapshotCsv.push(`Launches shipped,${report.snapshot.launchesShipped}`);
  snapshotCsv.push(`Active squads,${report.snapshot.activeSquads}`);
  snapshotCsv.push(`Escalations resolved,${report.snapshot.escalationsResolved}`);
  deckFolder?.file('snapshot.csv', snapshotCsv.join('\n'));

  const arrayBuffer = await zip.generateAsync({ type: 'arraybuffer' });
  return new Blob([arrayBuffer], { type: 'application/zip' });
};

export default function ReportPage() {
  const { user, isAdmin, isProjectManager } = useAuth();
  const [period, setPeriod] = useState(periodOptions[1].value);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<ReportResponse | null>(null);
  const [downloadingPreset, setDownloadingPreset] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [selectedMetricKeys, setSelectedMetricKeys] = useState<string[]>([]);
  const [visibleSections, setVisibleSections] = useState<SectionVisibility>({
    summary: true,
    narratives: true,
    snapshot: true,
  });

  useEffect(() => {
    const controller = new AbortController();

    const fetchReport = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`${API_BASE}/api/dashboard/reports?period=${period}`, {
          credentials: 'include',
          signal: controller.signal,
        });

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.message || 'Unable to load report insights');
        }

        const data = await response.json();
        setReport(data.data as ReportResponse);
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        console.error(err);
        setError(err instanceof Error ? err.message : 'Unexpected error while loading reports');
      } finally {
        setLoading(false);
      }
    };

    fetchReport();

    return () => controller.abort();
  }, [period]);

  const rangeLabel = useMemo(() => {
    if (!report) return '';
    return formatRangeLabel(report.range.start, report.range.end, report.range.windowDays);
  }, [report]);

  const periodLabel = useMemo(() => {
    const option = periodOptions.find((item) => item.value === period);
    return option?.label ?? period;
  }, [period]);

  const roleLabel = useMemo(() => {
    if (isAdmin) return 'Admin view';
    if (isProjectManager) return 'Leadership view';
    return 'Engineer view';
  }, [isAdmin, isProjectManager]);

  useEffect(() => {
    if (!report) return;
    setSelectedMetricKeys((prev) => {
      const allKeys = report.summary.map((item) => item.key);
      if (!prev.length) {
        return allKeys;
      }
      const sanitized = prev.filter((key) => allKeys.includes(key));
      return sanitized.length ? sanitized : allKeys;
    });
  }, [report]);

  const availableTags = useMemo(() => {
    if (!report) return [] as string[];
    const tags = new Set<string>();
    report.narratives.forEach((story) => {
      story.tags.forEach((tag) => tags.add(tag));
    });
    return Array.from(tags).sort((a, b) => a.localeCompare(b));
  }, [report]);

  useEffect(() => {
    setSelectedTags((prev) => prev.filter((tag) => availableTags.includes(tag)));
  }, [availableTags]);

  const filteredSummary = useMemo(() => {
    if (!report) return [];
    if (!selectedMetricKeys.length) return report.summary;
    return report.summary.filter((item) => selectedMetricKeys.includes(item.key));
  }, [report, selectedMetricKeys]);

  const filteredNarratives = useMemo(() => {
    if (!report) return [];
    const normalizedSearch = searchTerm.trim().toLowerCase();
    return report.narratives.filter((story) => {
      const matchesTags = !selectedTags.length || selectedTags.every((tag) => story.tags.includes(tag));
      const matchesSearch =
        !normalizedSearch ||
        story.heading.toLowerCase().includes(normalizedSearch) ||
        story.body.toLowerCase().includes(normalizedSearch);
      return matchesTags && matchesSearch;
    });
  }, [report, searchTerm, selectedTags]);

  const hasActiveFilters = useMemo(() => {
    if (!report) return false;
    const metricsDiffer = selectedMetricKeys.length && selectedMetricKeys.length !== report.summary.length;
    const sectionsDiffer = !Object.values(visibleSections).every(Boolean);
    return Boolean(searchTerm.trim() || selectedTags.length || metricsDiffer || sectionsDiffer);
  }, [report, searchTerm, selectedTags, selectedMetricKeys, visibleSections]);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) => (prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]));
  };

  const toggleMetricKey = (key: string) => {
    setSelectedMetricKeys((prev) => {
      if (prev.includes(key)) {
        if (prev.length === 1) return prev;
        return prev.filter((item) => item !== key);
      }
      return [...prev, key];
    });
  };

  const toggleSectionVisibility = (section: keyof SectionVisibility) => {
    setVisibleSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  const resetFilters = () => {
    setSearchTerm('');
    setSelectedTags([]);
    setVisibleSections({ summary: true, narratives: true, snapshot: true });
    if (report) {
      setSelectedMetricKeys(report.summary.map((item) => item.key));
    } else {
      setSelectedMetricKeys([]);
    }
  };

  const handleDownload = async (preset: ExportPreset) => {
    if (!report) return;

    setDownloadingPreset(preset.label);
    try {
      let blob: Blob;
      let fileName: string;
      const safeRangeLabel = rangeLabel || 'Selected period';
      switch (preset.label) {
        case 'Executive summary (PDF)':
          blob = await createExecutiveSummaryPdf({
            report,
            roleLabel,
            rangeLabel: safeRangeLabel,
            summaryItems: filteredSummary,
            narratives: filteredNarratives,
            includeSummary: visibleSections.summary,
            includeNarratives: visibleSections.narratives,
            includeSnapshot: visibleSections.snapshot,
            snapshot: report.snapshot,
            generatedBy:
              user && (user.firstName || user.lastName)
                ? `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim()
                : user?.email ?? 'RSA user',
            generatedAt: new Date(),
            selectedTags,
            searchTerm,
            selectedMetricKeys,
            appliedPeriodLabel: periodLabel,
            visibleSections,
          });
          fileName = `rsa-report-executive-summary-${report.period}.pdf`;
          break;
        case 'Raw data (CSV)':
          blob = createRawDataCsv(report, safeRangeLabel);
          fileName = `rsa-report-raw-data-${report.period}.csv`;
          break;
        case 'Stakeholder deck (Keynote)':
          blob = await createStakeholderDeckArchive(report, roleLabel, safeRangeLabel);
          fileName = `rsa-report-stakeholder-deck-${report.period}.key.zip`;
          break;
        default:
          blob = createRawDataCsv(report, safeRangeLabel);
          fileName = `rsa-report-export-${report.period}.csv`;
      }

      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = fileName;
      anchor.rel = 'noopener';
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (downloadError) {
      console.error(downloadError);
      window.alert('Unable to prepare the export. Please try again.');
    } finally {
      setDownloadingPreset(null);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-white">
        <div className="flex items-center gap-3 rounded-full border border-slate-200 px-5 py-3 text-sm font-medium text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Generating report intelligence
        </div>
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="min-h-[60vh] bg-white">
        <div className="mx-auto max-w-xl space-y-4 rounded-3xl border border-rose-200 bg-rose-50/40 px-6 py-10 text-center">
          <AlertTriangle className="mx-auto h-8 w-8 text-rose-500" />
          <h1 className="text-xl font-semibold text-rose-700">Report insights are unavailable</h1>
          <p className="text-sm text-rose-600">{error ?? 'Try refreshing or check back shortly.'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-12 bg-white text-slate-900">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-600">
            <FileType className="h-4 w-4" /> REPORT INTELLIGENCE
          </div>
          <h1 className="mt-3 text-3xl font-semibold">Tell the story with confidence</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-500">
            Snapshots, narratives, and exports grounded in live delivery data—tailored to your responsibilities.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
            <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-500">{roleLabel}</span>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-500">{rangeLabel}</span>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-500">{periodLabel}</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <select
            className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 shadow-sm focus:border-slate-400 focus:outline-none"
            value={period}
            onChange={(event) => setPeriod(event.target.value)}
          >
            {periodOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <button className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800">
            <Share2 className="h-4 w-4" />
            Generate report
          </button>
        </div>
      </header>

      <section className="rounded-3xl border border-slate-200 bg-slate-50/70 p-6 shadow-sm">
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600">
              <SlidersHorizontal className="h-4 w-4" /> Report filters
            </div>
            <button
              type="button"
              onClick={resetFilters}
              disabled={!hasActiveFilters}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                hasActiveFilters
                  ? 'border-slate-300 text-slate-500 hover:border-slate-400 hover:text-slate-700'
                  : 'border-slate-200 text-slate-300'
              }`}
            >
              Reset filters
            </button>
          </div>

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1fr)]">
            <div className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Search narratives</span>
              <input
                type="search"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Search by headline or insight"
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-700 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
              />
            </div>

            <div className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Highlight tags</span>
              <div className="flex flex-wrap gap-2">
                {availableTags.length ? (
                  availableTags.map((tag) => {
                    const isActive = selectedTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTag(tag)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                          isActive
                            ? 'border-blue-500 bg-blue-500/10 text-blue-600'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        <Tag className="h-3.5 w-3.5" />
                        {tag}
                      </button>
                    );
                  })
                ) : (
                  <p className="text-xs text-slate-400">No tags available for this report.</p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Metric focus</span>
              <div className="flex flex-wrap gap-2">
                {report.summary.length ? (
                  report.summary.map((item) => {
                    const isActive = selectedMetricKeys.includes(item.key);
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => toggleMetricKey(item.key)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                          isActive
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        {item.title}
                      </button>
                    );
                  })
                ) : (
                  <p className="text-xs text-slate-400">No metrics available.</p>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Visible sections</span>
            {Object.entries(sectionLabelMap).map(([key, label]) => {
              const sectionKey = key as keyof SectionVisibility;
              const isActive = visibleSections[sectionKey];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleSectionVisibility(sectionKey)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    isActive
                      ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600'
                      : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {hasActiveFilters ? (
            <div className="flex flex-wrap gap-2 text-xs text-slate-500">
              {searchTerm.trim() && (
                <span className="rounded-full bg-white px-3 py-1 shadow-sm">
                  Search: “{searchTerm.trim()}”
                </span>
              )}
              {selectedTags.map((tag) => (
                <span key={tag} className="rounded-full bg-white px-3 py-1 shadow-sm">
                  Tag: {tag}
                </span>
              ))}
              {report.summary.length !== selectedMetricKeys.length && (
                <span className="rounded-full bg-white px-3 py-1 shadow-sm">
                  Metrics: {filteredSummary.map((item) => item.title).join(', ')}
                </span>
              )}
              {Object.entries(visibleSections)
                .filter(([, isVisible]) => !isVisible)
                .map(([sectionKey]) => (
                  <span key={sectionKey} className="rounded-full bg-white px-3 py-1 shadow-sm">
                    Hidden: {sectionLabelMap[sectionKey as keyof SectionVisibility]}
                  </span>
                ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              All insights are shown. Refine the story using the filters above.
            </p>
          )}
        </div>
      </section>

      {visibleSections.summary && (
        <section className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          {filteredSummary.length ? (
            filteredSummary.map((item) => (
              <article
                key={item.key}
                className="group relative overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg"
              >
                <div className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-500">
                  {summaryIconMap[item.key] ?? <PieChart className="h-5 w-5" />}
                </div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{item.title}</p>
                <p className="mt-6 text-3xl font-semibold text-slate-900">{formatSummaryValue(item)}</p>
                <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-blue-600">{item.delta}</p>
              </article>
            ))
          ) : (
            <div className="rounded-3xl border border-dashed border-slate-300 p-6 text-sm text-slate-500 lg:col-span-3">
              No key metrics match the applied filters.
            </div>
          )}
        </section>
      )}

      <section className="grid grid-cols-1 gap-12 lg:grid-cols-3">
        <div className="space-y-10 lg:col-span-2">
          {visibleSections.narratives ? (
            filteredNarratives.length ? (
              filteredNarratives.map((story) => (
                <article
                  key={story.heading}
                  className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-blue-200 hover:shadow-lg"
                >
                  <h2 className="text-lg font-semibold text-slate-900">{story.heading}</h2>
                  <p className="text-sm text-slate-500">{story.body}</p>
                  <div className="flex flex-wrap gap-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
                    {story.tags.map((tag) => (
                      <span key={tag} className="rounded-full bg-slate-100 px-3 py-1">
                        {tag}
                      </span>
                    ))}
                  </div>
                </article>
              ))
            ) : (
              <div className="rounded-3xl border border-dashed border-slate-300 p-6 text-sm text-slate-500">
                No narratives match the current filters.
              </div>
            )
          ) : (
            <div className="rounded-3xl border border-dashed border-slate-300 p-6 text-sm text-slate-500">
              Narrative insights are hidden. Enable the section from the filter controls.
            </div>
          )}
        </div>

        <aside className="space-y-12">
          {visibleSections.snapshot ? (
            <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-slate-900">Delivery snapshot</h2>
              <dl className="space-y-3 text-sm text-slate-600">
                <div className="flex items-center justify-between">
                  <dt>Launches shipped</dt>
                  <dd className="text-base font-semibold text-slate-900">{report.snapshot.launchesShipped}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt>Active squads</dt>
                  <dd className="text-base font-semibold text-slate-900">{report.snapshot.activeSquads}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt>Escalations resolved</dt>
                  <dd className="text-base font-semibold text-slate-900">{report.snapshot.escalationsResolved}</dd>
                </div>
              </dl>
            </div>
          ) : (
            <div className="rounded-3xl border border-dashed border-slate-300 p-6 text-sm text-slate-500">
              Snapshot metrics are hidden. Enable the section from the filter controls.
            </div>
          )}

          <div className="space-y-5 rounded-3xl border border-slate-200 p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">Exports</h2>
            <p className="text-xs text-slate-500">
              The executive summary PDF honors the filters and section visibility applied above.
            </p>
            <ul className="space-y-4">
              {report.exports.map((preset) => (
                <li key={preset.label} className="space-y-2 rounded-2xl border border-slate-200 p-4">
                  <p className="text-sm font-semibold text-slate-900">{preset.label}</p>
                  <p className="text-xs text-slate-500">{preset.hint}</p>
                  <button
                    className={`inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold uppercase tracking-wide transition ${exportThemeMap[preset.theme]}`}
                    onClick={() => handleDownload(preset)}
                    disabled={downloadingPreset === preset.label}
                  >
                    {downloadingPreset === preset.label ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Preparing...
                      </>
                    ) : (
                      'Download'
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </section>
    </div>
  );
}
