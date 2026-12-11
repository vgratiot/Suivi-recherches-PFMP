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

export type StageDateSource = 'eleve' | 'groupe' | 'classe' | 'aucune';

export interface EffectiveStageDateInfo {
  date: string;
  source: StageDateSource;
  groupeNom?: string;
}

export function getEffectiveStageDateInfo(
  eleve?: Eleve,
  classe?: Classe,
  groupes: Groupe[] = []
): EffectiveStageDateInfo {
  const eleveDate = eleve?.dateDebutStage?.trim();
  if (eleveDate) {
    return { date: eleveDate, source: 'eleve' };
  }

  if (eleve && eleve.groupeIds.length > 0) {
    const groupesAvecDate = groupes
      .filter((g) => eleve.groupeIds.includes(g.id) && Boolean(g.dateDebutStage?.trim()))
      .sort((a, b) => (a.dateDebutStage ?? '').localeCompare(b.dateDebutStage ?? ''));
    if (groupesAvecDate.length > 0 && groupesAvecDate[0].dateDebutStage) {
      return {
        date: groupesAvecDate[0].dateDebutStage.trim(),
        source: 'groupe',
        groupeNom: groupesAvecDate[0].nom,
      };
    }
  }

  const classeDate = classe?.dateDebutStage?.trim();
  if (classeDate) {
    return { date: classeDate, source: 'classe' };
  }

  return { date: '', source: 'aucune' };
}

export function getEffectiveStageDate(
  eleve?: Eleve,
  classe?: Classe,
  groupes: Groupe[] = []
): string {
  return getEffectiveStageDateInfo(eleve, classe, groupes).date;
}

export type ReferentSource = 'eleve' | 'groupe' | 'classe' | 'aucun';

export interface EffectiveReferentInfo {
  referentId: string;
  user?: Utilisateur;
  source: ReferentSource;
  groupeNom?: string;
}

export function getEffectiveReferentInfo(
  eleve?: Eleve,
  classe?: Classe,
  groupes: Groupe[] = [],
  utilisateurs: Utilisateur[] = []
): EffectiveReferentInfo {
  const eleveRefId = eleve?.professeurReferentId?.trim();
  if (eleveRefId) {
    return {
      referentId: eleveRefId,
      user: utilisateurs.find((u) => u.id === eleveRefId),
      source: 'eleve',
    };
  }

  if (eleve && eleve.groupeIds.length > 0) {
    const groupesAvecRef = groupes
      .filter((g) => eleve.groupeIds.includes(g.id) && Boolean(g.professeurReferentId?.trim()))
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
    if (groupesAvecRef.length > 0 && groupesAvecRef[0].professeurReferentId) {
      const refId = groupesAvecRef[0].professeurReferentId.trim();
      return {
        referentId: refId,
        user: utilisateurs.find((u) => u.id === refId),
        source: 'groupe',
        groupeNom: groupesAvecRef[0].nom,
      };
    }
  }

  const classeRefId = classe?.professeurReferentId?.trim();
  if (classeRefId) {
    return {
      referentId: classeRefId,
      user: utilisateurs.find((u) => u.id === classeRefId),
      source: 'classe',
    };
  }

  return { referentId: '', user: undefined, source: 'aucun' };
}

export function getEligibleReferents(utilisateurs: Utilisateur[]): Utilisateur[] {
  const roleOrder: Record<Utilisateur['role'], number> = {
    professeur: 0,
    coordinateur: 1,
    admin: 2,
    eleve: 3,
  };
  return utilisateurs
    .filter((u) => u.statut === 'actif' && u.role !== 'eleve')
    .sort((a, b) => {
      const diff = roleOrder[a.role] - roleOrder[b.role];
      if (diff !== 0) return diff;
      const nomCmp = a.nom.localeCompare(b.nom, 'fr');
      return nomCmp !== 0 ? nomCmp : a.prenom.localeCompare(b.prenom, 'fr');
    });
}

export function formatReferentLabel(u: Utilisateur): string {
  const roleSuffix =
    u.role === 'coordinateur' ? ' (Coordinateur)' : u.role === 'admin' ? ' (Admin)' : '';
  return `${u.prenom} ${u.nom}${roleSuffix}`;
}

export function daysUntilDate(dateStr?: string): number | null {
  const clean = (dateStr ?? '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  return daysBetween(new Date().toISOString().slice(0, 10), new Date(clean + 'T00:00:00'));
}

export function isEleveStageProche21Jours(
  eleve?: Eleve,
  classe?: Classe,
  groupes: Groupe[] = []
): boolean {
  const date = getEffectiveStageDate(eleve, classe, groupes);
  const daysLeft = daysUntilDate(date);
  return daysLeft !== null && daysLeft <= 21;
}

export function isClasseStageProche21Jours(classe?: Classe): boolean {
  const daysLeft = daysUntilDate(classe?.dateDebutStage);
  return daysLeft !== null && daysLeft <= 21;
}

export function daysUntilStage(classe?: Classe): number | null {
  return daysUntilDate(classe?.dateDebutStage);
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

export const PUBLIC_APP_URL_STORAGE_KEY = 'lpo_jv_public_app_url';

export function getDefaultPublicAppBaseUrl(): string {
  const origin = window.location.origin.replace(/\/+$/, '');
  if (/^https:\/\/ais-dev-/i.test(origin)) {
    return origin.replace(/^https:\/\/ais-dev-/i, 'https://ais-pre-');
  }
  return origin;
}

export function getPublicAppBaseUrl(): string {
  try {
    const custom = window.localStorage.getItem(PUBLIC_APP_URL_STORAGE_KEY)?.trim().replace(/\/+$/, '');
    if (custom && /^https?:\/\//i.test(custom)) {
      return custom;
    }
  } catch {
    // Ignore storage access issues
  }
  return getDefaultPublicAppBaseUrl();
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
    const ref = getEffectiveReferentInfo(el, c, groupes, utilisateurs).user;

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
  doc.setTextColor(25, 47, 89); // #192F59 (LPO Jules Verne)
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
    headStyles: { fillColor: [25, 47, 89], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  doc.save('suivi_stages_eleves.pdf');
}
