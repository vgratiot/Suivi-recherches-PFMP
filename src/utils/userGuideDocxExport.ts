import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { ROLE_ORDER, USER_GUIDES, UserGuideDefinition } from '../data/userGuides';
import { RoleUtilisateur } from '../types';

const NAVY = '192F59';
const EMERALD = '27874B';
const LIGHT_NAVY = 'EEF3FA';
const LIGHT_EMERALD = 'EDF8F1';
const BORDER_COLOR = 'CBD5E1';
const TEXT_DARK = '0F172A';
const TEXT_MUTED = '475569';

const ROLE_FILE_SLUG: Record<RoleUtilisateur, string> = {
  eleve: 'Eleve',
  professeur: 'Professeur',
  coordinateur: 'Coordinateur',
  admin: 'Administrateur',
};

function createCallout(title: string, content: string, bgHex: string, accentHex: string): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
      right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
      left: { style: BorderStyle.SINGLE, size: 24, color: accentHex },
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            shading: { type: ShadingType.CLEAR, fill: bgHex },
            margins: { top: 120, bottom: 120, left: 180, right: 180 },
            children: [
              new Paragraph({
                spacing: { after: 60 },
                children: [
                  new TextRun({
                    text: title,
                    bold: true,
                    size: 21,
                    color: accentHex,
                    font: 'Calibri',
                  }),
                ],
              }),
              new Paragraph({
                spacing: { after: 0, line: 260 },
                children: [
                  new TextRun({
                    text: content,
                    size: 20,
                    color: TEXT_DARK,
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

function buildGuideBlocks(guide: UserGuideDefinition): Array<Paragraph | Table> {
  const blocks: Array<Paragraph | Table> = [];

  blocks.push(
    new Paragraph({
      spacing: { before: 120, after: 80 },
      children: [
        new TextRun({
          text: 'LPO JULES VERNE · SUIVI DES STAGES (CAP & BAC PRO)',
          bold: true,
          size: 20,
          color: EMERALD,
          font: 'Calibri',
        }),
      ],
    }),
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 100 },
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 10, color: EMERALD, space: 4 },
      },
      children: [
        new TextRun({
          text: guide.titre,
          bold: true,
          size: 36,
          color: NAVY,
          font: 'Calibri',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 160 },
      children: [
        new TextRun({
          text: guide.sousTitre,
          italics: true,
          size: 23,
          color: TEXT_MUTED,
          font: 'Calibri',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 180, line: 276 },
      children: [
        new TextRun({
          text: guide.resume,
          size: 22,
          color: TEXT_DARK,
          font: 'Calibri',
        }),
      ],
    }),
    createCallout('Accès et première connexion', guide.prerequisConnexion, LIGHT_NAVY, NAVY),
    new Paragraph({ spacing: { before: 160, after: 60 }, children: [] })
  );

  for (const sec of guide.sections) {
    blocks.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 220, after: 80 },
        children: [
          new TextRun({
            text: sec.titre,
            bold: true,
            size: 26,
            color: NAVY,
            font: 'Calibri',
          }),
        ],
      })
    );

    if (sec.description) {
      blocks.push(
        new Paragraph({
          spacing: { after: 90 },
          children: [
            new TextRun({
              text: sec.description,
              italics: true,
              size: 20,
              color: TEXT_MUTED,
              font: 'Calibri',
            }),
          ],
        })
      );
    }

    for (const etape of sec.etapes) {
      blocks.push(
        new Paragraph({
          bullet: { level: 0 },
          spacing: { after: 100, line: 264 },
          children: [
            new TextRun({
              text: `${etape.titre} : `,
              bold: true,
              size: 21,
              color: EMERALD,
              font: 'Calibri',
            }),
            new TextRun({
              text: etape.detail,
              size: 21,
              color: TEXT_DARK,
              font: 'Calibri',
            }),
          ],
        })
      );
    }
  }

  if (guide.rappelsImportants.length > 0) {
    blocks.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 220, after: 90 },
        children: [
          new TextRun({
            text: 'Points d’attention et bonnes pratiques',
            bold: true,
            size: 24,
            color: EMERALD,
            font: 'Calibri',
          }),
        ],
      })
    );

    blocks.push(
      createCallout(
        'À retenir',
        guide.rappelsImportants.map((r) => `• ${r}`).join('\n'),
        LIGHT_EMERALD,
        EMERALD
      )
    );
  }

  return blocks;
}

function wrapInWordDocument(title: string, children: Array<Paragraph | Table>): Document {
  const dateStr = new Date().toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  return new Document({
    title,
    creator: 'LPO Jules Verne – Château-Thierry',
    subject: 'Notice d’utilisation de l’application Suivi des Stages',
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1050, right: 1050, bottom: 1050, left: 1050 },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `LPO Jules Verne · ${title}`,
                    size: 18,
                    color: TEXT_MUTED,
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: `Application Suivi des Stages · Édité le ${dateStr} · Page `,
                    size: 18,
                    color: TEXT_MUTED,
                    font: 'Calibri',
                  }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 18, color: TEXT_MUTED, font: 'Calibri' }),
                  new TextRun({ text: ' / ', size: 18, color: TEXT_MUTED, font: 'Calibri' }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 18, color: TEXT_MUTED, font: 'Calibri' }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });
}

export function buildUserGuideDocument(role: RoleUtilisateur): Document {
  const guide = USER_GUIDES[role];
  return wrapInWordDocument(guide.titre, buildGuideBlocks(guide));
}

export function buildAllUserGuidesDocument(): Document {
  const children: Array<Paragraph | Table> = [];
  ROLE_ORDER.forEach((role, idx) => {
    if (idx > 0) {
      children.push(new Paragraph({ children: [new PageBreak()] }));
    }
    children.push(...buildGuideBlocks(USER_GUIDES[role]));
  });
  return wrapInWordDocument('Notices d’utilisation par profil — Suivi des Stages', children);
}

async function triggerDocxDownload(doc: Document, fileName: string): Promise<void> {
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadUserGuideDocx(role: RoleUtilisateur): Promise<void> {
  const dateSuffix = new Date().toISOString().slice(0, 10);
  const fileName = `Notice_Utilisation_${ROLE_FILE_SLUG[role]}_LPO_Jules_Verne_${dateSuffix}.docx`;
  await triggerDocxDownload(buildUserGuideDocument(role), fileName);
}

export async function downloadAllUserGuidesDocx(): Promise<void> {
  const dateSuffix = new Date().toISOString().slice(0, 10);
  const fileName = `Notices_Utilisation_Completes_LPO_Jules_Verne_${dateSuffix}.docx`;
  await triggerDocxDownload(buildAllUserGuidesDocument(), fileName);
}
