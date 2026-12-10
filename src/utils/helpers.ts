import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import Papa from 'papaparse';
import {
  Classe,
  DemandeStage,
  DocumentRecherche,
  Eleve,
  FeuTricolore,
  Groupe,
  StatutDemande,
  StatutDocument,
  Utilisateur,
} from '../types';

export function formatDateFR(dateStr?: string): string {
  if (!dateStr) return '—';
  const clean = dateStr.slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatDateTimeFR(isoStr?: string): string {
  if (!isoStr) return '—';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  return d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function daysBetween(fromDateStr: string, toDate: Date = new Date()): number {
  if (!fromDateStr) return 0;
  const from = new Date(fromDateStr.slice(0, 10) + 'T00:00:00');
  const to = new Date(toDate.toISOString().slice(0, 10) + 'T00:00:00');
  return Math.round((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
}

export function isDemandeEnRetard10Jours(demande: DemandeStage): boolean {
  if (demande.statut !== 'Candidature envoyée' && demande.statut !== 'Relance à faire') {
    return false;
  }
  if (!demande.dateEnvoi) return false;
  return daysBetween(demande.dateEnvoi, new Date()) >= 10;
}

export function isClasseStageProche21Jours(classe?: Classe): boolean {
  if (!classe?.dateDebutStage) return false;
  const daysLeft = daysBetween(new Date().toISOString().slice(0, 10), new Date(classe.dateDebutStage + 'T00:00:00'));
  return daysLeft <= 21;
}

export function daysUntilStage(classe?: Classe): number | null {
  if (!classe?.dateDebutStage) return null;
  return daysBetween(new Date().toISOString().slice(0, 10), new Date(classe.dateDebutStage + 'T00:00:00'));
}

export function getFeuTricoloreEleve(demandesEleve: DemandeStage[]): FeuTricolore {
  if (demandesEleve.some((d) => d.statut === 'Stage confirmé')) {
    return 'vert';
  }
  if (demandesEleve.length > 0) {
    return 'orange';
  }
  return 'rouge';
}

export function getFeuLabel(feu: FeuTricolore): string {
  switch (feu) {
    case 'vert':
      return 'Stage confirmé';
    case 'orange':
      return 'Candidatures en cours';
    case 'rouge':
      return 'Aucune demande';
  }
}

export function getFeuBadgeClass(feu: FeuTricolore): string {
  switch (feu) {
    case 'vert':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'orange':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'rouge':
      return 'bg-red-50 text-red-800 border-red-200';
  }
}

export function getDocumentStatusClass(statut: StatutDocument): string {
  switch (statut) {
    case 'Validé':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'Déposé':
      return 'bg-sky-50 text-sky-800 border-sky-200';
    case 'À corriger':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'À produire':
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export function getDemandeStatusClass(statut: StatutDemande): string {
  switch (statut) {
    case 'Stage confirmé':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'Accord obtenu':
      return 'bg-teal-50 text-teal-800 border-teal-200';
    case 'Entretien':
      return 'bg-indigo-50 text-indigo-800 border-indigo-200';
    case 'Candidature envoyée':
      return 'bg-sky-50 text-sky-800 border-sky-200';
    case 'Relance à faire':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'Refus':
      return 'bg-rose-50 text-rose-800 border-rose-200';
    case 'À contacter':
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export interface EleveExportRow {
  identifiantPronote: string;
  nom: string;
  prenom: string;
  classe: string;
  groupes: string;
  statutRecherche: string;
  nbDemandes: number;
  cvStatut: string;
  lmStatut: string;
  referent: string;
}

export function buildElevesExportRows(
  eleves: Eleve[],
  utilisateurs: Utilisateur[],
  classes: Classe[],
  groupes: Groupe[],
  documents: DocumentRecherche[],
  demandes: DemandeStage[]
): EleveExportRow[] {
  return eleves.map((el) => {
    const u = utilisateurs.find((x) => x.id === el.utilisateurId);
    const c = classes.find((x) => x.id === el.classeId);
    const grps = groupes.filter((g) => el.groupeIds.includes(g.id)).map((g) => g.nom).join(', ');
    const dems = demandes.filter((d) => d.eleveId === el.id);
    const feu = getFeuTricoloreEleve(dems);
    const cv = documents.find((d) => d.eleveId === el.id && d.type === 'CV');
    const lm = documents.find((d) => d.eleveId === el.id && d.type === 'Lettre de motivation');
    const ref = utilisateurs.find((x) => x.id === el.professeurReferentId);

    return {
      identifiantPronote: el.identifiantPronote,
      nom: u?.nom ?? '',
      prenom: u?.prenom ?? '',
      classe: c?.nom ?? '—',
      groupes: grps || '—',
      statutRecherche: getFeuLabel(feu),
      nbDemandes: dems.length,
      cvStatut: cv?.statut ?? 'À produire',
      lmStatut: lm?.statut ?? 'À produire',
      referent: ref ? `${ref.prenom} ${ref.nom}` : '—',
    };
  });
}

export function exportElevesCSV(rows: EleveExportRow[], filename = 'suivi_stages_eleves.csv'): void {
  const csv = Papa.unparse(
    rows.map((r) => ({
      'Identifiant Pronote': r.identifiantPronote,
      Nom: r.nom,
      Prénom: r.prenom,
      Classe: r.classe,
      Groupes: r.groupes,
      'Statut recherche': r.statutRecherche,
      'Nb demandes': r.nbDemandes,
      'Statut CV': r.cvStatut,
      'Statut Lettre': r.lmStatut,
      'Professeur référent': r.referent,
    })),
    { delimiter: ';' }
  );
  // BOM UTF-8 pour ouverture propre dans Excel
  downloadTextFile(filename, '\uFEFF' + csv, 'text/csv;charset=utf-8');
}

export function exportElevesPDF(rows: EleveExportRow[], titre = 'Suivi des recherches de stage – Liste des élèves'): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.setFontSize(14);
  doc.setTextColor(23, 54, 93); // #17365D
  doc.text(titre, 14, 15);
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(`LPO Jules Verne · Généré le ${new Date().toLocaleDateString('fr-FR')}`, 14, 21);

  autoTable(doc, {
    startY: 26,
    head: [['ID Pronote', 'Nom', 'Prénom', 'Classe', 'Statut recherche', 'Demandes', 'CV', 'Lettre', 'Référent']],
    body: rows.map((r) => [
      r.identifiantPronote,
      r.nom,
      r.prenom,
      r.classe,
      r.statutRecherche,
      String(r.nbDemandes),
      r.cvStatut,
      r.lmStatut,
      r.referent,
    ]),
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [23, 54, 93], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  doc.save('suivi_stages_eleves.pdf');
}
