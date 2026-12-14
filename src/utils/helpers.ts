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

const FRENCH_WEEKDAYS = [
  'dimanche',
  'lundi',
  'mardi',
  'mercredi',
  'jeudi',
  'vendredi',
  'samedi',
] as const;

export function parseIsoDateLocal(dateStr?: string): Date | null {
  const clean = (dateStr ?? '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  const [y, m, d] = clean.split('-').map(Number);
  const parsed = new Date(y, m - 1, d);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.getFullYear() !== y ||
    parsed.getMonth() !== m - 1 ||
    parsed.getDate() !== d
  ) {
    return null;
  }
  return parsed;
}

export function formatIsoDateLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getTodayIsoLocal(): string {
  return formatIsoDateLocal(new Date());
}

export function addDaysIso(dateStr: string, days: number): string {
  const parsed = parseIsoDateLocal(dateStr);
  if (!parsed) return '';
  parsed.setDate(parsed.getDate() + days);
  return formatIsoDateLocal(parsed);
}

export function diffCalendarDays(fromDateStr: string, toDateStr: string): number {
  const from = parseIsoDateLocal(fromDateStr);
  const to = parseIsoDateLocal(toDateStr);
  if (!from || !to) return 0;
  return Math.round((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
}

export function daysBetween(fromDateStr: string, toDate: Date = new Date()): number {
  if (!fromDateStr) return 0;
  const from = parseIsoDateLocal(fromDateStr);
  if (!from) return 0;
  const toLocal = new Date(toDate.getFullYear(), toDate.getMonth(), toDate.getDate());
  return Math.round((toLocal.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
}

export function isDemandeEnRetard10Jours(demande: DemandeStage): boolean {
  if (demande.statut !== 'Candidature envoyée' && demande.statut !== 'Relance à faire') {
    return false;
  }
  if (!demande.dateEnvoi) return false;
  return daysBetween(demande.dateEnvoi, new Date()) >= 10;
}

export function formatDeadlineInfo(targetIsoDate: string): {
  beforePhrase: string;
  onPhrase: string;
  badgeLabel: string;
  diffDays: number;
} {
  const todayIso = getTodayIsoLocal();
  const parsed = parseIsoDateLocal(targetIsoDate);
  if (!parsed) {
    return {
      beforePhrase: 'dès que possible',
      onPhrase: 'dès que possible',
      badgeLabel: 'Dès que possible',
      diffDays: 0,
    };
  }
  const diff = diffCalendarDays(todayIso, targetIsoDate);
  const weekday = FRENCH_WEEKDAYS[parsed.getDay()];
  const shortDayMonth = `${targetIsoDate.slice(8, 10)}/${targetIsoDate.slice(5, 7)}`;
  const fullFr = formatDateFR(targetIsoDate);

  if (diff < 0) {
    const overdue = Math.abs(diff);
    return {
      beforePhrase: 'dès aujourd’hui',
      onPhrase: `prévu le ${fullFr}`,
      badgeLabel: `En retard de ${overdue} j (prévu le ${fullFr})`,
      diffDays: diff,
    };
  }
  if (diff === 0) {
    return {
      beforePhrase: 'aujourd’hui',
      onPhrase: `aujourd’hui (${shortDayMonth})`,
      badgeLabel: `Date limite : aujourd’hui (${fullFr})`,
      diffDays: diff,
    };
  }
  if (diff === 1) {
    return {
      beforePhrase: `avant demain (${weekday})`,
      onPhrase: `demain (${weekday} ${shortDayMonth})`,
      badgeLabel: `Date limite : demain ${weekday} (${fullFr})`,
      diffDays: diff,
    };
  }
  if (diff <= 6) {
    return {
      beforePhrase: `avant ${weekday} (${shortDayMonth})`,
      onPhrase: `${weekday} (${shortDayMonth})`,
      badgeLabel: `Date limite : ${weekday} ${fullFr}`,
      diffDays: diff,
    };
  }
  return {
    beforePhrase: `avant le ${fullFr}`,
    onPhrase: `le ${fullFr}`,
    badgeLabel: `Date limite : ${fullFr}`,
    diffDays: diff,
  };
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
  return daysBetween(getTodayIsoLocal(), new Date(clean + 'T00:00:00'));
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

export interface FeuActionInfo {
  feu: FeuTricolore;
  label: string;
}

export function getFeuActionInfo(demandesEleve: DemandeStage[]): FeuActionInfo {
  const feu = getFeuTricoloreEleve(demandesEleve);
  if (feu === 'vert') {
    return { feu: 'vert', label: 'Stage confirmé' };
  }
  if (demandesEleve.some((d) => d.statut === 'Accord obtenu')) {
    return { feu: 'orange', label: 'Stage trouvé, à valider' };
  }
  if (demandesEleve.some((d) => d.statut === 'Entretien')) {
    return { feu: 'orange', label: 'Entretien · À suivre' };
  }
  const todayIso = getTodayIsoLocal();
  const needsFollowUp = demandesEleve.some(
    (d) =>
      d.statut === 'Relance à faire' ||
      isDemandeEnRetard10Jours(d) ||
      (d.statut === 'Candidature envoyée' &&
        Boolean(d.dateRelance?.trim()) &&
        diffCalendarDays(todayIso, d.dateRelance.trim()) <= 0)
  );
  if (needsFollowUp) {
    return { feu: 'orange', label: 'À relancer' };
  }
  if (demandesEleve.some((d) => d.statut === 'Candidature envoyée')) {
    return { feu: 'orange', label: 'En attente de réponse' };
  }
  if (demandesEleve.some((d) => d.statut === 'À contacter')) {
    return { feu: 'orange', label: 'Piste à contacter' };
  }
  if (demandesEleve.length > 0) {
    return { feu: 'orange', label: 'Refus · À remobiliser' };
  }
  return { feu: 'rouge', label: 'Aucune demande · À accompagner' };
}

export function getFeuLabel(feu: FeuTricolore, demandesEleve?: DemandeStage[]): string {
  if (demandesEleve) {
    return getFeuActionInfo(demandesEleve).label;
  }
  switch (feu) {
    case 'vert':
      return 'Stage confirmé';
    case 'orange':
      return 'Candidatures en cours';
    case 'rouge':
      return 'Aucune demande · À accompagner';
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

export interface StudentNextAction {
  priority: 'urgent' | 'warning' | 'info' | 'success';
  title: string;
  deadlineLabel: string;
  description: string;
  ctaLabel: string;
  targetTab: 'documents' | 'demandes';
  secondaryActions: Array<{ title: string; deadlineLabel: string }>;
}

export function getNextStudentAction(
  demandesEleve: DemandeStage[],
  docsEleve: DocumentRecherche[],
  effectiveStageDate?: string
): StudentNextAction {
  const todayIso = getTodayIsoLocal();
  const docCv = docsEleve.find((d) => d.type === 'CV');
  const docLm = docsEleve.find((d) => d.type === 'Lettre de motivation');
  const docRep = docsEleve.find((d) => d.type === 'Document réponse');

  const docsACorriger = [docCv, docLm, docRep].filter(
    (d): d is DocumentRecherche => Boolean(d && d.statut === 'À corriger')
  );

  const confirmed = demandesEleve.find((d) => d.statut === 'Stage confirmé');
  if (confirmed) {
    if (docRep?.statut === 'À corriger') {
      return {
        priority: 'urgent',
        title: 'Corriger et redéposer votre Document réponse',
        deadlineLabel: effectiveStageDate
          ? `Avant le début du stage (${formatDateFR(effectiveStageDate)})`
          : 'Dès que possible',
        description: docRep.commentaire
          ? `Retour du professeur : « ${docRep.commentaire} »`
          : 'Votre professeur a demandé une correction sur votre document réponse.',
        ctaLabel: 'Corriger le document',
        targetTab: 'documents',
        secondaryActions: [],
      };
    }
    if (!docRep || docRep.statut === 'À produire') {
      return {
        priority: 'warning',
        title: 'Déposer votre Document réponse complété',
        deadlineLabel: effectiveStageDate
          ? `Avant le ${formatDateFR(effectiveStageDate)}`
          : 'Dès que possible',
        description: `Votre stage chez ${confirmed.entrepriseNom} est confirmé. Déposez le document réponse pour finaliser votre dossier.`,
        ctaLabel: 'Déposer le document',
        targetTab: 'documents',
        secondaryActions: [],
      };
    }
    return {
      priority: 'success',
      title: `Stage confirmé chez ${confirmed.entrepriseNom}`,
      deadlineLabel: effectiveStageDate
        ? `Début du stage : ${formatDateFR(effectiveStageDate)}`
        : 'Dossier complet',
      description: 'Toutes vos démarches sont validées. Préparez votre arrivée en entreprise.',
      ctaLabel: 'Voir la demande',
      targetTab: 'demandes',
      secondaryActions: [],
    };
  }

  // Collecte des actions secondaires possibles (documents à corriger ou manquants)
  const extraActions: Array<{ title: string; deadlineLabel: string }> = [];
  docsACorriger.forEach((doc) => {
    extraActions.push({
      title: `Corriger votre ${doc.type}`,
      deadlineLabel: 'À faire dès que possible',
    });
  });
  if (!docCv || docCv.statut === 'À produire') {
    extraActions.push({ title: 'Déposer votre CV', deadlineLabel: 'Avant les envois' });
  }
  if (!docLm || docLm.statut === 'À produire') {
    extraActions.push({ title: 'Déposer votre Lettre de motivation', deadlineLabel: 'Avant les envois' });
  }

  const accord = demandesEleve.find((d) => d.statut === 'Accord obtenu');
  if (accord) {
    const needsDocRep = !docRep || docRep.statut === 'À produire' || docRep.statut === 'À corriger';
    const stageDeadline = effectiveStageDate ? formatDeadlineInfo(effectiveStageDate) : null;
    return {
      priority: 'warning',
      title: `Faire confirmer votre stage chez ${accord.entrepriseNom}`,
      deadlineLabel: stageDeadline
        ? `Avant le début du stage (${formatDateFR(effectiveStageDate)})`
        : 'Dès que possible',
      description: needsDocRep
        ? 'Accord obtenu ! Déposez votre Document réponse et prévenez votre professeur référent pour valider définitivement le stage.'
        : 'Accord obtenu ! Contactez votre professeur référent pour passer cette demande en « Stage confirmé ».',
      ctaLabel: needsDocRep ? 'Déposer le Document réponse' : 'Voir la demande',
      targetTab: needsDocRep ? 'documents' : 'demandes',
      secondaryActions: extraActions.slice(0, 2),
    };
  }

  const entretiens = demandesEleve
    .filter((d) => d.statut === 'Entretien')
    .sort((a, b) => (a.dateEntretien || '9999-12-31').localeCompare(b.dateEntretien || '9999-12-31'));
  if (entretiens.length > 0) {
    const ent = entretiens[0];
    if (ent.dateEntretien) {
      const info = formatDeadlineInfo(ent.dateEntretien);
      if (info.diffDays < 0) {
        return {
          priority: 'urgent',
          title: `Mettre à jour le résultat de l’entretien chez ${ent.entrepriseNom}`,
          deadlineLabel: `Entretien passé le ${formatDateFR(ent.dateEntretien)}`,
          description: 'Indiquez si l’entreprise vous a donné son accord ou si vous devez la relancer.',
          ctaLabel: 'Mettre à jour la demande',
          targetTab: 'demandes',
          secondaryActions: extraActions.slice(0, 2),
        };
      }
      return {
        priority: info.diffDays <= 2 ? 'urgent' : 'warning',
        title: `Préparer votre entretien avec ${ent.entrepriseNom} (${info.onPhrase})`,
        deadlineLabel: info.badgeLabel,
        description: `Pensez à consulter la fiche technique « Entretien » et à apporter votre CV, lettre de motivation et document réponse.`,
        ctaLabel: 'Voir la demande',
        targetTab: 'demandes',
        secondaryActions: extraActions.slice(0, 2),
      };
    }
    return {
      priority: 'warning',
      title: `Renseigner la date de votre entretien avec ${ent.entrepriseNom}`,
      deadlineLabel: 'Dès confirmation du rendez-vous',
      description: 'Ajoutez la date prévue sur votre demande pour suivre le compte à rebours.',
      ctaLabel: 'Modifier la demande',
      targetTab: 'demandes',
      secondaryActions: extraActions.slice(0, 2),
    };
  }

  // Relances (Relance à faire ou Candidature envoyée)
  const relanceCandidates = demandesEleve
    .filter((d) => d.statut === 'Relance à faire' || d.statut === 'Candidature envoyée')
    .map((d) => {
      const targetDate =
        d.dateRelance?.trim() || (d.dateEnvoi?.trim() ? addDaysIso(d.dateEnvoi.trim(), 10) : '');
      return { dem: d, targetDate };
    })
    .sort((a, b) => (a.targetDate || '9999-12-31').localeCompare(b.targetDate || '9999-12-31'));

  const urgentRelance = relanceCandidates.find(
    (c) =>
      c.dem.statut === 'Relance à faire' ||
      isDemandeEnRetard10Jours(c.dem) ||
      (c.targetDate && diffCalendarDays(todayIso, c.targetDate) <= 1)
  );

  if (urgentRelance) {
    const { dem, targetDate } = urgentRelance;
    if (targetDate) {
      const info = formatDeadlineInfo(targetDate);
      return {
        priority: 'urgent',
        title: `Relancer ${dem.entrepriseNom} ${info.beforePhrase}`,
        deadlineLabel: info.badgeLabel,
        description: dem.dateEnvoi
          ? `Candidature envoyée le ${formatDateFR(dem.dateEnvoi)}${dem.moyenUtilise ? ` (${dem.moyenUtilise})` : ''}. Sans retour, téléphonez ou renvoyez un message.`
          : 'Pensez à contacter l’entreprise pour connaître l’avancement de votre candidature.',
        ctaLabel: 'Mettre à jour la demande',
        targetTab: 'demandes',
        secondaryActions: extraActions.slice(0, 2),
      };
    }
    return {
      priority: 'urgent',
      title: `Relancer ${dem.entrepriseNom}`,
      deadlineLabel: 'Dès que possible',
      description: 'Cette candidature est marquée « Relance à faire ». Contactez l’entreprise rapidement.',
      ctaLabel: 'Voir la demande',
      targetTab: 'demandes',
      secondaryActions: extraActions.slice(0, 2),
    };
  }

  // Document à corriger (prioritaire devant les relances lointaines)
  if (docsACorriger.length > 0) {
    const doc = docsACorriger[0];
    return {
      priority: 'urgent',
      title: `Corriger et redéposer votre ${doc.type}`,
      deadlineLabel: effectiveStageDate
        ? `Au plus tôt (début de stage le ${formatDateFR(effectiveStageDate)})`
        : 'Dès que possible',
      description: doc.commentaire
        ? `Retour du professeur : « ${doc.commentaire} »`
        : 'Votre professeur a demandé des modifications avant de valider ce document.',
      ctaLabel: 'Corriger le document',
      targetTab: 'documents',
      secondaryActions: extraActions.filter((a) => !a.title.includes(doc.type)).slice(0, 2),
    };
  }

  // Relance à venir (pas encore urgente)
  if (relanceCandidates.length > 0) {
    const { dem, targetDate } = relanceCandidates[0];
    if (targetDate) {
      const info = formatDeadlineInfo(targetDate);
      return {
        priority: info.diffDays <= 4 ? 'warning' : 'info',
        title: `Relancer ${dem.entrepriseNom} ${info.beforePhrase}`,
        deadlineLabel: info.badgeLabel,
        description: dem.dateEnvoi
          ? `Candidature envoyée le ${formatDateFR(dem.dateEnvoi)}${dem.moyenUtilise ? ` (${dem.moyenUtilise})` : ''}. Préparez votre appel ou mail de relance si vous n’avez pas de réponse d’ici là.`
          : 'Planifiez votre relance auprès de l’entreprise.',
        ctaLabel: 'Voir mes demandes',
        targetTab: 'demandes',
        secondaryActions: extraActions.slice(0, 2),
      };
    }
  }

  // Piste identifiée « À contacter »
  const aContacter = demandesEleve
    .filter((d) => d.statut === 'À contacter')
    .sort((a, b) => (a.dateRelance || '9999-12-31').localeCompare(b.dateRelance || '9999-12-31'));
  if (aContacter.length > 0) {
    const target = aContacter[0];
    const targetDate = target.dateRelance?.trim() || '';
    if (targetDate) {
      const info = formatDeadlineInfo(targetDate);
      return {
        priority: info.diffDays <= 2 ? 'urgent' : 'warning',
        title: `Contacter ${target.entrepriseNom} ${info.beforePhrase}`,
        deadlineLabel: info.badgeLabel,
        description: `Piste enregistrée à ${target.entrepriseCommune}. Envoyez votre CV et lettre de motivation puis passez le statut à « Candidature envoyée ».`,
        ctaLabel: 'Mettre à jour la demande',
        targetTab: 'demandes',
        secondaryActions: extraActions.slice(0, 2),
      };
    }
    return {
      priority: 'warning',
      title: `Contacter ${target.entrepriseNom} (${target.entrepriseCommune})`,
      deadlineLabel: effectiveStageDate
        ? `Avant le début du stage (${formatDateFR(effectiveStageDate)})`
        : 'Cette semaine',
      description: 'Envoyez votre candidature à cette entreprise et mettez à jour la date d’envoi.',
      ctaLabel: 'Mettre à jour la demande',
      targetTab: 'demandes',
      secondaryActions: extraActions.slice(0, 2),
    };
  }

  // Aucune candidature active : documents à déposer d'abord ou première candidature
  const missingDocs: string[] = [];
  if (!docCv || docCv.statut === 'À produire') missingDocs.push('CV');
  if (!docLm || docLm.statut === 'À produire') missingDocs.push('Lettre de motivation');

  const recommendedLimitDate = (() => {
    if (!effectiveStageDate) return '';
    const daysLeft = daysUntilDate(effectiveStageDate);
    if (daysLeft === null) return '';
    if (daysLeft > 21) return addDaysIso(effectiveStageDate, -21);
    return effectiveStageDate;
  })();

  if (missingDocs.length > 0) {
    const targetIso = recommendedLimitDate || addDaysIso(todayIso, 4);
    const info = formatDeadlineInfo(targetIso);
    return {
      priority: 'warning',
      title: `Déposer votre ${missingDocs.join(' et votre ')} ${info.beforePhrase}`,
      deadlineLabel: recommendedLimitDate
        ? `Objectif : ${formatDateFR(recommendedLimitDate)} (stage le ${formatDateFR(effectiveStageDate)})`
        : info.badgeLabel,
      description: 'Déposez vos documents sur la plateforme pour qu’ils soient validés avant vos premiers envois.',
      ctaLabel: 'Déposer mes documents',
      targetTab: 'documents',
      secondaryActions: [
        {
          title: 'Enregistrer une première demande de stage',
          deadlineLabel: 'Dès validation des documents',
        },
      ],
    };
  }

  const targetDemIso = recommendedLimitDate || addDaysIso(todayIso, 5);
  const demInfo = formatDeadlineInfo(targetDemIso);
  return {
    priority: 'urgent',
    title:
      demandesEleve.length === 0
        ? `Envoyer votre première candidature ${demInfo.beforePhrase}`
        : `Relancer vos recherches : envoyer de nouvelles candidatures ${demInfo.beforePhrase}`,
    deadlineLabel: effectiveStageDate
      ? `Début du stage : ${formatDateFR(effectiveStageDate)}`
      : demInfo.badgeLabel,
    description:
      demandesEleve.length === 0
        ? 'Votre dossier documentaire est en cours. Prospectez des entreprises et enregistrez chaque démarche dans « Demandes de stage ».'
        : 'Vos précédentes pistes ont abouti à un refus. Identifiez de nouvelles entreprises et enregistrez vos candidatures.',
    ctaLabel: 'Ajouter une demande',
    targetTab: 'demandes',
    secondaryActions: [],
  };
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
      statutRecherche: getFeuLabel(feu, dems),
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
