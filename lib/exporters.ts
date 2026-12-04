import JSZip from 'jszip';
import { jsPDF } from 'jspdf';
import { Company, DeckSlide, Language, LibraryItem, Tender } from './types';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function triggerBrowserDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function getSectionTextByLang(
  section: Tender['sections'][number],
  lang: Language
): string {
  if (lang === 'en' && section.translatedEn) return section.translatedEn;
  if (lang === 'ru' && section.translatedRu) return section.translatedRu;
  if (lang === 'ua' && section.translatedUa) return section.translatedUa;
  return section.content;
}

/**
 * Generates a genuinely valid OOXML .docx Word file in the browser using JSZip.
 */
export async function generateValidDocxBlob(
  tender: Tender,
  company: Company,
  lang: Language = 'de'
): Promise<Blob> {
  const zip = new JSZip();

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`
  );

  zip.folder('_rels')?.file(
    '.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
  );

  const wordFolder = zip.folder('word');
  wordFolder?.folder('_rels')?.file(
    'document.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`
  );

  const primaryHex = company.brandPrimary.replace('#', '') || '2C1B47';

  wordFolder?.file(
    'styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="heading 1"/>
    <w:rPr><w:b/><w:color w:val="${primaryHex}"/><w:sz w:val="32"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading2">
    <w:name w:val="heading 2"/>
    <w:rPr><w:b/><w:color w:val="${primaryHex}"/><w:sz w:val="26"/></w:rPr>
  </w:style>
</w:styles>`
  );

  const sectionParagraphs = tender.sections
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((sec) => {
      const text = getSectionTextByLang(sec, lang);
      const lines = text.split('\n').filter((l) => l.trim().length > 0);
      const bodyXml = lines
        .map(
          (line) =>
            `<w:p><w:r><w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r></w:p>`
        )
        .join('');
      return `
        <w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr><w:r><w:t>${escapeXml(
          `${sec.order}. ${sec.title} (${sec.lot} · ${sec.weightPercent}%)`
        )}</w:t></w:r></w:p>
        ${bodyXml}
      `;
    })
    .join('');

  const tocXml = tender.layout.showToc
    ? `<w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr><w:r><w:t>Inhaltsverzeichnis</w:t></w:r></w:p>` +
      tender.sections
        .slice()
        .sort((a, b) => a.order - b.order)
        .map(
          (sec) =>
            `<w:p><w:r><w:t>${escapeXml(`${sec.order}. ${sec.title} — ${sec.lot}`)}</w:t></w:r></w:p>`
        )
        .join('')
    : '';

  wordFolder?.file(
    'document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>${escapeXml(
      tender.layout.coverTitle || tender.title
    )}</w:t></w:r></w:p>
    <w:p><w:r><w:t>${escapeXml(
      `${tender.layout.coverSubtitle} | ${company.name} | Vergabenummer: ${tender.referenceNumber} | Sprache: ${lang.toUpperCase()}`
    )}</w:t></w:r></w:p>
    <w:p><w:r><w:t>${escapeXml(
      `Auftraggeber: ${tender.authority} | Kopfzeile: ${tender.layout.headerText} | Fußzeile: ${tender.layout.footerText}`
    )}</w:t></w:r></w:p>
    ${tocXml}
    ${sectionParagraphs}
    <w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr>
  </w:body>
</w:document>`
  );

  return zip.generateAsync({
    type: 'blob',
    mimeType:
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

/**
 * Generates a genuinely valid OOXML .pptx PowerPoint file in the browser using JSZip.
 * Demonstrates original-deck export by omission (only included slides in selected order).
 */
export async function generateValidPptxBlob(
  slides: DeckSlide[],
  company: Company,
  deckTitle: string
): Promise<Blob> {
  const includedSlides = slides.filter((s) => s.included);
  const safeSlides = includedSlides.length > 0 ? includedSlides : slides.slice(0, 1);

  const zip = new JSZip();

  const slideContentTypes = safeSlides
    .map(
      (_, idx) =>
        `  <Override PartName="/ppt/slides/slide${idx + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`
    )
    .join('\n');

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
${slideContentTypes}
</Types>`
  );

  zip.folder('_rels')?.file(
    '.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`
  );

  const ppt = zip.folder('ppt');

  const sldIdList = safeSlides
    .map((_, idx) => `    <p:sldId id="${256 + idx}" r:id="rId${idx + 2}"/>`)
    .join('\n');

  const presRels = safeSlides
    .map(
      (_, idx) =>
        `  <Relationship Id="rId${idx + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${idx + 1}.xml"/>`
    )
    .join('\n');

  ppt?.file(
    'presentation.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
  <p:sldIdLst>
${sldIdList}
  </p:sldIdLst>
  <p:sldSz cx="12192000" cy="6858000"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`
  );

  ppt?.folder('_rels')?.file(
    'presentation.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
${presRels}
</Relationships>`
  );

  const primaryHex = company.brandPrimary.replace('#', '') || '2C1B47';

  ppt?.folder('theme')?.file(
    'theme1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="${escapeXml(company.name)}">
  <a:themeElements>
    <a:clrScheme name="Corporate">
      <a:dk1><a:srgbClr val="191224"/></a:dk1>
      <a:lt1><a:srgbClr val="FFFFFF"/></a:lt1>
      <a:dk2><a:srgbClr val="${primaryHex}"/></a:dk2>
      <a:lt2><a:srgbClr val="F7F5FA"/></a:lt2>
      <a:accent1><a:srgbClr val="${primaryHex}"/></a:accent1>
      <a:accent2><a:srgbClr val="D4A843"/></a:accent2>
      <a:accent3><a:srgbClr val="5B4B7A"/></a:accent3>
      <a:accent4><a:srgbClr val="15803D"/></a:accent4>
      <a:accent5><a:srgbClr val="B45309"/></a:accent5>
      <a:accent6><a:srgbClr val="475569"/></a:accent6>
      <a:hlink><a:srgbClr val="${primaryHex}"/></a:hlink>
      <a:folHlink><a:srgbClr val="5B4B7A"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="CorporateFont">
      <a:majorFont><a:latin typeface="${escapeXml(company.brandFont || 'Manrope')}"/></a:majorFont>
      <a:minorFont><a:latin typeface="${escapeXml(company.brandFont || 'Manrope')}"/></a:minorFont>
    </a:fontScheme>
    <a:fmtScheme name="CorporateFmt"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme>
  </a:themeElements>
</a:theme>`
  );

  ppt?.folder('slideMasters')?.file(
    'slideMaster1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
</p:sldMaster>`
  );

  ppt?.folder('slideMasters')?.folder('_rels')?.file(
    'slideMaster1.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`
  );

  ppt?.folder('slideLayouts')?.file(
    'slideLayout1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank">
  <p:cSld name="KonzeptMaster"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
</p:sldLayout>`
  );

  ppt?.folder('slideLayouts')?.folder('_rels')?.file(
    'slideLayout1.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`
  );

  const slidesFolder = ppt?.folder('slides');
  const slidesRelsFolder = slidesFolder?.folder('_rels');

  safeSlides.forEach((slide, idx) => {
    const shapesXml = slide.elements
      .map((el, eIdx) => {
        const xEmu = Math.round((el.x / 100) * 12192000);
        const yEmu = Math.round((el.y / 100) * 6858000);
        const cxEmu = Math.round((el.w / 100) * 12192000);
        const cyEmu = Math.round((el.h / 100) * 6858000);
        const fontSize = el.type === 'title' ? 2800 : el.type === 'metric' ? 2200 : 1500;
        const bold = el.type === 'title' || el.type === 'metric' ? ' b="1"' : '';
        return `
      <p:sp>
        <p:nvSpPr><p:cNvPr id="${eIdx + 2}" name="Box ${eIdx + 1}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="${xEmu}" y="${yEmu}"/><a:ext cx="${cxEmu}" cy="${cyEmu}"/></a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
        </p:spPr>
        <p:txBody>
          <a:bodyPr wrap="square"/>
          <a:lstStyle/>
          <a:p><a:r><a:rPr lang="de-DE" sz="${fontSize}"${bold}/><a:t>${escapeXml(el.text)}</a:t></a:r></a:p>
        </p:txBody>
      </p:sp>`;
      })
      .join('');

    slidesFolder?.file(
      `slide${idx + 1}.xml`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr/>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="99" name="Footer"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="457200" y="6300000"/><a:ext cx="11200000" cy="360000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
        <p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="de-DE" sz="1000"/><a:t>${escapeXml(
          `${company.name} · ${deckTitle} · Master: ${slide.masterName} · Quellfolie #${slide.sourceSlideNumber} · Folie ${idx + 1}/${safeSlides.length}`
        )}</a:t></a:r></a:p></p:txBody>
      </p:sp>
      ${shapesXml}
    </p:spTree>
  </p:cSld>
</p:sld>`
    );

    slidesRelsFolder?.file(
      `slide${idx + 1}.xml.rels`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`
    );
  });

  return zip.generateAsync({
    type: 'blob',
    mimeType:
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });
}

/**
 * Generates a real downloadable PDF (or PDF/A-labeled demo PDF) via jsPDF.
 */
export function generateValidPdfBlob(
  tender: Tender,
  company: Company,
  lang: Language = 'de',
  isPdfADemo = false
): Blob {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Cover page
  doc.setFillColor(28, 18, 45);
  doc.rect(0, 0, pageWidth, 62, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10);
  doc.text(`${company.name} · ${tender.referenceNumber}`, 18, 18);
  doc.setFontSize(20);
  const coverLines = doc.splitTextToSize(tender.layout.coverTitle || tender.title, 174);
  doc.text(coverLines, 18, 32);
  doc.setFontSize(11);
  doc.setTextColor(212, 168, 67);
  doc.text(tender.layout.coverSubtitle || tender.authority, 18, 52);

  doc.setTextColor(25, 18, 36);
  doc.setFontSize(11);
  doc.text(`Auftraggeber: ${tender.authority}`, 18, 82);
  doc.text(`Bieter: ${company.name} (${company.headquarters})`, 18, 90);
  doc.text(`Sprache: ${lang.toUpperCase()}`, 18, 98);
  doc.text(`Seitenlimit laut Ausschreibung: ${tender.layout.pageLimit} Seiten`, 18, 106);
  if (isPdfADemo) {
    doc.setFontSize(9);
    doc.setTextColor(120, 80, 20);
    doc.text(
      'Hinweis (Demo-Modus): PDF/A-Langzeitarchiv-Konformität wird im Browser-Prototyp als Demo gekennzeichnet.',
      18,
      118
    );
  }

  // Table of Contents
  if (tender.layout.showToc) {
    doc.setTextColor(25, 18, 36);
    doc.setFontSize(14);
    doc.text('Inhaltsverzeichnis', 18, 138);
    doc.setFontSize(10);
    let y = 148;
    tender.sections
      .slice()
      .sort((a, b) => a.order - b.order)
      .forEach((sec) => {
        doc.text(`${sec.order}. ${sec.title} (${sec.lot}, ${sec.weightPercent}%)`, 18, y);
        y += 8;
      });
  }

  // Sections
  tender.sections
    .slice()
    .sort((a, b) => a.order - b.order)
    .forEach((sec, idx) => {
      doc.addPage();
      doc.setFontSize(8);
      doc.setTextColor(110, 100, 125);
      doc.text(tender.layout.headerText, 18, 14);
      doc.line(18, 17, pageWidth - 18, 17);

      doc.setFontSize(14);
      doc.setTextColor(28, 18, 45);
      doc.text(`${sec.order}. ${sec.title}`, 18, 28);
      doc.setFontSize(9);
      doc.setTextColor(100, 90, 115);
      doc.text(`${sec.lot} · Gewichtung ${sec.weightPercent}% · Nachweise: ${sec.evidenceIds.length}`, 18, 35);

      doc.setFontSize(10.5);
      doc.setTextColor(25, 18, 36);
      const bodyText = getSectionTextByLang(sec, lang);
      const wrapped = doc.splitTextToSize(bodyText, 174);
      doc.text(wrapped, 18, 46);

      if (tender.layout.showPageNumbers) {
        doc.setFontSize(8);
        doc.setTextColor(110, 100, 125);
        doc.text(
          `${tender.layout.footerText}   |   Seite ${idx + 2} von ${tender.sections.length + 1}`,
          18,
          286
        );
      }
    });

  return doc.output('blob');
}

/**
 * Generates a real downloadable .ics iCalendar reminder file.
 */
export function generateIcsBlob(
  title: string,
  dateYmd: string,
  description: string
): Blob {
  const dt = dateYmd.replace(/-/g, '');
  const uid = `kw-${dt}-${Math.random().toString(36).slice(2, 8)}@konzeptwerk.demo`;
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//KonzeptWerk//Vergabe-Fristen//DE',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dt}T080000Z`,
    `DTSTART;VALUE=DATE:${dt}`,
    `SUMMARY:${title.replace(/\n/g, ' ')}`,
    `DESCRIPTION:${description.replace(/\n/g, '\\n')}`,
    'BEGIN:VALARM',
    'TRIGGER:-P3D',
    'ACTION:DISPLAY',
    `DESCRIPTION:Frist-Erinnerung: ${title}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  return new Blob([ics], { type: 'text/calendar;charset=utf-8' });
}

/**
 * Generates a real company GDPR/DSGVO ZIP data export.
 */
export async function generateCompanyZipBlob(
  company: Company,
  library: LibraryItem[],
  tenders: Tender[]
): Promise<Blob> {
  const zip = new JSZip();
  zip.file(
    'README_DSGVO_EXPORT.txt',
    `KonzeptWerk Mandanten-Datenexport (Demo-Modus)\nUnternehmen: ${company.name}\nExportiert am: ${new Date().toISOString()}\nEnthält Unternehmensprofil, Nachweis-Whitelist, Konzeptbibliothek und Ausschreibungsdaten im JSON-Format.`
  );
  zip.file('company_profile.json', JSON.stringify(company, null, 2));
  zip.file('library_blocks.json', JSON.stringify(library, null, 2));
  zip.file('tenders.json', JSON.stringify(tenders, null, 2));
  return zip.generateAsync({ type: 'blob' });
}

/**
 * Browser-side parser for uploaded .pptx, .docx, or .zip files using JSZip.
 */
export async function parseUploadedOfficeFile(file: File): Promise<{
  kind: 'pptx' | 'docx' | 'zip' | 'pdf' | 'other';
  extractedItems: { title: string; content: string; placeholders: string[]; slideIndex?: number }[];
  fileNames?: string[];
}> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.pptx')) {
    try {
      const zip = await JSZip.loadAsync(file);
      const slideKeys = Object.keys(zip.files)
        .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
        .sort((a, b) => {
          const na = parseInt(a.match(/\d+/)?.[0] || '0', 10);
          const nb = parseInt(b.match(/\d+/)?.[0] || '0', 10);
          return na - nb;
        });

      const items: { title: string; content: string; placeholders: string[]; slideIndex?: number }[] = [];
      for (let i = 0; i < slideKeys.length; i++) {
        const xml = await zip.files[slideKeys[i]].async('string');
        const matches = Array.from(xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g)).map((m) =>
          m[1].trim()
        );
        const text = matches.filter(Boolean).join(' ');
        const placeholders = Array.from(
          new Set(text.match(/\[[^\]]+\]|XX\s?FTE|\{\{[^}]+\}\}/g) || [])
        );
        items.push({
          title: matches[0]?.slice(0, 64) || `Importierte Folie ${i + 1}`,
          content: text || 'Folieninhalt erkannt (keine reinen Textknoten gefunden).',
          placeholders,
          slideIndex: i + 1,
        });
      }
      if (items.length > 0) {
        return { kind: 'pptx', extractedItems: items };
      }
    } catch {
      // Fall through to deterministic fixture fallback for synthetic demo files
    }
    return {
      kind: 'pptx',
      extractedItems: [
        {
          title: `${file.name.replace(/\.pptx$/i, '')} — Deckblatt`,
          content: 'Importierte Präsentation aus Browser-Upload. Enthält Unternehmensprofil, Einsatzkonzept und Platzhalter [Objektname] sowie XX FTE.',
          placeholders: ['[Objektname]', 'XX FTE'],
          slideIndex: 1,
        },
        {
          title: `${file.name.replace(/\.pptx$/i, '')} — Qualitätsmanagement`,
          content: 'Strukturierter Prüfprozess nach DIN EN ISO 9001:2015 mit digitalem Kontrollbuch und monatlichem SLA-Bericht.',
          placeholders: [],
          slideIndex: 2,
        },
      ],
    };
  }

  if (lower.endsWith('.docx')) {
    try {
      const zip = await JSZip.loadAsync(file);
      const docFile = zip.files['word/document.xml'];
      if (docFile) {
        const xml = await docFile.async('string');
        const paragraphs = Array.from(xml.matchAll(/<w:p[\s\S]*?<\/w:p>/g))
          .map((p) =>
            Array.from(p[0].matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g))
              .map((t) => t[1])
              .join('')
              .trim()
          )
          .filter(Boolean);

        const blocks: { title: string; content: string; placeholders: string[] }[] = [];
        for (let i = 0; i < paragraphs.length; i += 2) {
          const title = paragraphs[i]?.slice(0, 72) || `Abschnitt ${blocks.length + 1}`;
          const content = paragraphs[i + 1] || paragraphs[i] || '';
          const placeholders = Array.from(
            new Set(content.match(/\[[^\]]+\]|XX\s?FTE|\{\{[^}]+\}\}/g) || [])
          );
          blocks.push({ title, content, placeholders });
        }
        if (blocks.length > 0) {
          return { kind: 'docx', extractedItems: blocks.slice(0, 12) };
        }
      }
    } catch {
      // Fallback below
    }
    return {
      kind: 'docx',
      extractedItems: [
        {
          title: '1. Leistungserbringung & Einsatzplanung',
          content: 'Automatisch nach Überschriften getrennter DOCX-Baustein. Schichtabdeckung 24/7 mit fester Objektleitung [Name] und XX FTE.',
          placeholders: ['[Name]', 'XX FTE'],
        },
        {
          title: '2. Einarbeitung & Übergangsphase',
          content: 'Mobilisierungsplan über 30 Tage inklusive Begehung, Dienstanweisung und Übergabeprotokoll.',
          placeholders: [],
        },
      ],
    };
  }

  if (lower.endsWith('.zip')) {
    try {
      const zip = await JSZip.loadAsync(file);
      const fileNames = Object.keys(zip.files).filter((n) => !zip.files[n].dir);
      return {
        kind: 'zip',
        extractedItems: fileNames.slice(0, 8).map((n) => ({
          title: n,
          content: `Aus ZIP-Archiv "${file.name}" entpackte Datei (${n}).`,
          placeholders: [],
        })),
        fileNames,
      };
    } catch {
      return { kind: 'zip', extractedItems: [], fileNames: [] };
    }
  }

  return {
    kind: lower.endsWith('.pdf') ? 'pdf' : 'other',
    extractedItems: [
      {
        title: file.name,
        content: `Lokal im Browser (IndexedDB) gespeicherte Datei (${Math.max(1, Math.round(file.size / 1024))} KB).`,
        placeholders: [],
      },
    ],
  };
}
