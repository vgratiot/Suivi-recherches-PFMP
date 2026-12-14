import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  ArrowRightLeft,
  Building2,
  Calendar,
  CheckCircle2,
  Download,
  FileUp,
  History,
  Link2,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { ConfirmDeleteConfig, ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { InviteLinkModal, InviteTarget } from '../components/InviteLinkModal';
import { NextActionBanner } from '../components/NextActionBanner';
import {
  DemandeStatusBadge,
  DocumentStatusBadge,
  FeuTricoloreBadge,
} from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { dataService } from '../services/dataService';
import { DemandeStage, MoyenContact, StatutDemande, TypeDocument } from '../types';
import {
  daysUntilDate,
  formatBytes,
  formatDateFR,
  formatReferentLabel,
  getEffectiveReferentInfo,
  getEffectiveStageDateInfo,
  getEligibleReferents,
  getFeuTricoloreEleve,
  getNextStudentAction,
  isDemandeEnRetard10Jours,
} from '../utils/helpers';

const STATUTS_DEMANDE: StatutDemande[] = [
  'À contacter',
  'Candidature envoyée',
  'Relance à faire',
  'Entretien',
  'Accord obtenu',
  'Refus',
  'Stage confirmé',
];

export const FicheEleveScreen: React.FC = () => {
  const {
    state,
    refreshState,
    currentUser,
    currentEleve,
    selectedEleveId,
    navigate,
    notify,
  } = useApp();

  // Un élève ne peut jamais accéder à la fiche d'un autre élève
  const targetEleveId =
    currentUser?.role === 'eleve' ? currentEleve?.id : selectedEleveId ?? state.eleves[0]?.id;
  const eleve = state.eleves.find((e) => e.id === targetEleveId);

  const [activeTab, setActiveTab] = useState<'documents' | 'demandes' | 'historique'>('documents');
  const [editingProjet, setEditingProjet] = useState(false);
  const [projetDraft, setProjetDraft] = useState('');
  const [editingEmail, setEditingEmail] = useState(false);
  const [emailDraft, setEmailDraft] = useState('');
  const [editingStageDate, setEditingStageDate] = useState(false);
  const [stageDateDraft, setStageDateDraft] = useState('');
  const [editingReferent, setEditingReferent] = useState(false);
  const [referentDraft, setReferentDraft] = useState('');
  const [busyAction, setBusyAction] = useState(false);
  const [inviteTarget, setInviteTarget] = useState<InviteTarget | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ConfirmDeleteConfig | null>(null);

  // Changement de classe modal
  const [showChangeClass, setShowChangeClass] = useState(false);
  const [nextClasseId, setNextClasseId] = useState('');
  const [nextGroupeIds, setNextGroupeIds] = useState<string[]>([]);
  const [nextReferentId, setNextReferentId] = useState('');
  const [dateEffet, setDateEffet] = useState(new Date().toISOString().slice(0, 10));
  const [changeComment, setChangeComment] = useState('');
  const [confirmClassChange, setConfirmClassChange] = useState(false);

  // Validation / commentaire document (Professeur / Coordinateur / Admin)
  const [reviewDocId, setReviewDocId] = useState<string | null>(null);
  const [reviewComment, setReviewComment] = useState('');

  // Création / modification demande de stage
  const [showNewDemande, setShowNewDemande] = useState(false);
  const [editingDemandeId, setEditingDemandeId] = useState<string | null>(null);
  const [demEntrepriseNom, setDemEntrepriseNom] = useState('');
  const [demEntrepriseCommune, setDemEntrepriseCommune] = useState('');
  const [demEntrepriseContact, setDemEntrepriseContact] = useState('');
  const [demStatut, setDemStatut] = useState<StatutDemande>('Candidature envoyée');
  const [demDateEnvoi, setDemDateEnvoi] = useState(new Date().toISOString().slice(0, 10));
  const [demDateRelance, setDemDateRelance] = useState('');
  const [demDateEntretien, setDemDateEntretien] = useState('');
  const [demMoyen, setDemMoyen] = useState<MoyenContact>('Email');
  const [demResultat, setDemResultat] = useState('');

  const user = eleve
    ? state.utilisateurs.find((u) => u.id === eleve.utilisateurId) ??
      (currentUser?.role === 'eleve' ? currentUser : undefined)
    : undefined;
  const classe = eleve ? state.classes.find((c) => c.id === eleve.classeId) : undefined;
  const groupes = useMemo(
    () => (eleve ? state.groupes.filter((g) => eleve.groupeIds.includes(g.id)) : []),
    [eleve, state.groupes]
  );
  const referentInfo = getEffectiveReferentInfo(eleve, classe, state.groupes, state.utilisateurs);
  const referent = referentInfo.user;

  const docsEleve = useMemo(
    () => (eleve ? state.documents.filter((d) => d.eleveId === eleve.id) : []),
    [eleve, state.documents]
  );

  const demandesEleve = useMemo(
    () => (eleve ? state.demandes.filter((d) => d.eleveId === eleve.id) : []),
    [eleve, state.demandes]
  );

  const historiqueEleve = useMemo(
    () => (eleve ? state.historiqueClasses.filter((h) => h.eleveId === eleve.id) : []),
    [eleve, state.historiqueClasses]
  );

  const professeurs = useMemo(
    () => getEligibleReferents(state.utilisateurs),
    [state.utilisateurs]
  );

  if (!currentUser) return null;

  if (!eleve || !user) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-sm text-slate-600">
          {currentUser.role === 'eleve'
            ? 'Aucun dossier élève n’est encore rattaché à votre compte. Contactez votre professeur référent ou le coordinateur.'
            : 'Aucune fiche élève sélectionnée.'}
        </p>
        {currentUser.role !== 'eleve' && (
          <button
            type="button"
            onClick={() => navigate('eleves')}
            className="mt-4 rounded-lg bg-[#192F59] px-4 py-2 text-sm font-medium text-white"
          >
            Retour à la liste des élèves
          </button>
        )}
      </div>
    );
  }

  const feu = getFeuTricoloreEleve(demandesEleve);
  const canManageClass =
    currentUser.role === 'professeur' || currentUser.role === 'coordinateur' || currentUser.role === 'admin';
  const canReviewDocs =
    currentUser.role === 'professeur' || currentUser.role === 'coordinateur' || currentUser.role === 'admin';
  const displayedEmail = eleve.ownerEmail || user.email || '';
  const stageInfo = getEffectiveStageDateInfo(eleve, classe, state.groupes);
  const stageDaysLeft = daysUntilDate(stageInfo.date);
  const nextStudentAction =
    currentUser.role === 'eleve'
      ? getNextStudentAction(demandesEleve, docsEleve, stageInfo.date)
      : null;

  const hasInheritedReferent = Boolean(
    groupes.some((g) => Boolean(g.professeurReferentId?.trim())) || classe?.professeurReferentId?.trim()
  );

  const handleSaveReferent = async (nextReferentId: string) => {
    setBusyAction(true);
    try {
      await dataService.updateEleve(eleve.id, { professeurReferentId: nextReferentId }, currentUser.id);
      await refreshState();
      setEditingReferent(false);
      notify(
        nextReferentId
          ? 'Professeur référent de l’élève mis à jour.'
          : 'Référent personnalisé retiré : l’élève hérite désormais de son groupe/classe.',
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de la mise à jour du référent.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveStageDate = async (nextDate: string) => {
    setBusyAction(true);
    try {
      await dataService.updateEleve(eleve.id, { dateDebutStage: nextDate }, currentUser.id);
      await refreshState();
      setEditingStageDate(false);
      notify(
        nextDate
          ? `Date de début de stage personnalisée enregistrée (${formatDateFR(nextDate)}).`
          : 'Date personnalisée supprimée : l’élève hérite désormais de son groupe/classe.',
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de la mise à jour de la date.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveProjet = async () => {
    setBusyAction(true);
    try {
      await dataService.updateEleve(eleve.id, { projetProfessionnel: projetDraft }, currentUser.id);
      await refreshState();
      setEditingProjet(false);
      notify('Projet professionnel mis à jour.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de la mise à jour.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveEmail = async () => {
    const trimmed = emailDraft.trim().toLowerCase();
    if (trimmed && !trimmed.includes('@')) {
      notify('Veuillez saisir une adresse email valide.', 'error');
      return;
    }
    setBusyAction(true);
    try {
      await dataService.updateEleve(eleve.id, { email: trimmed }, currentUser.id);
      await refreshState();
      setEditingEmail(false);
      notify(
        trimmed
          ? `Email de connexion mis à jour (${trimmed}). L’élève pourra créer ou accéder à son compte avec cet email.`
          : 'Email de connexion retiré.',
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de la mise à jour de l’email.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const openChangeClassModal = () => {
    const otherClasses = state.classes.filter((c) => c.id !== eleve.classeId);
    const defaultTarget = otherClasses[0]?.id ?? eleve.classeId;
    setNextClasseId(defaultTarget);
    setNextGroupeIds([]);
    setNextReferentId(eleve.professeurReferentId || '');
    setDateEffet(new Date().toISOString().slice(0, 10));
    setChangeComment('');
    setConfirmClassChange(false);
    setShowChangeClass(true);
  };

  const handleConfirmClassChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmClassChange) {
      notify('Veuillez cocher la confirmation explicite avant de valider.', 'error');
      return;
    }
    setBusyAction(true);
    try {
      await dataService.changeEleveClasse(
        {
          eleveId: eleve.id,
          nouvelleClasseId: nextClasseId,
          dateEffet,
          nouveauxGroupeIds: nextGroupeIds,
          nouveauReferentId: nextReferentId,
          commentaire: changeComment,
        },
        currentUser.id
      );
      await refreshState();
      setShowChangeClass(false);
      notify('Changement de classe effectué. Les documents et demandes ont été conservés.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors du changement de classe.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleFileUpload = async (type: TypeDocument, file: File) => {
    setBusyAction(true);
    try {
      await dataService.depositDocument({ eleveId: eleve.id, type, file }, currentUser.id);
      await refreshState();
      notify(`${type} déposé (${file.name}). Statut passé à « Déposé ».`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors du dépôt du fichier.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleDownloadDoc = async (fileKey?: string, fileName?: string) => {
    try {
      const ok = await dataService.triggerDownloadFichier(fileKey, fileName);
      if (!ok) {
        notify('Fichier introuvable dans le stockage Firestore.', 'error');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors du téléchargement.', 'error');
    }
  };

  const handleReviewDoc = async (statut: 'Validé' | 'À corriger') => {
    if (!reviewDocId) return;
    if (statut === 'À corriger' && !reviewComment.trim()) {
      notify('Merci de saisir un commentaire explicite pour l’élève.', 'error');
      return;
    }
    setBusyAction(true);
    try {
      await dataService.reviewDocument(
        {
          documentId: reviewDocId,
          statut,
          commentaire: reviewComment,
        },
        currentUser.id
      );
      await refreshState();
      setReviewDocId(null);
      setReviewComment('');
      notify(
        statut === 'Validé' ? 'Document validé.' : 'Document renvoyé à l’élève pour correction.',
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de la validation.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const openNewDemandeModal = () => {
    setEditingDemandeId(null);
    setDemEntrepriseNom('');
    setDemEntrepriseCommune('');
    setDemEntrepriseContact('');
    setDemStatut('Candidature envoyée');
    setDemDateEnvoi(new Date().toISOString().slice(0, 10));
    setDemDateRelance('');
    setDemDateEntretien('');
    setDemMoyen('Email');
    setDemResultat('');
    setShowNewDemande(true);
  };

  const openEditDemandeModal = (dem: DemandeStage) => {
    setEditingDemandeId(dem.id);
    setDemEntrepriseNom(dem.entrepriseNom);
    setDemEntrepriseCommune(dem.entrepriseCommune);
    setDemEntrepriseContact(dem.entrepriseContact ?? '');
    setDemStatut(dem.statut);
    setDemDateEnvoi(dem.dateEnvoi ?? '');
    setDemDateRelance(dem.dateRelance ?? '');
    setDemDateEntretien(dem.dateEntretien ?? '');
    setDemMoyen(dem.moyenUtilise ?? 'Email');
    setDemResultat(dem.resultat ?? '');
    setShowNewDemande(true);
  };

  const handleSaveDemande = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!demEntrepriseNom.trim() || !demEntrepriseCommune.trim()) {
      notify('Veuillez saisir le nom de l’entreprise et la commune.', 'error');
      return;
    }
    setBusyAction(true);
    try {
      if (editingDemandeId) {
        await dataService.updateDemande(
          editingDemandeId,
          {
            entrepriseNom: demEntrepriseNom.trim(),
            entrepriseCommune: demEntrepriseCommune.trim(),
            entrepriseContact: demEntrepriseContact.trim(),
            statut: demStatut,
            dateEnvoi: demDateEnvoi,
            dateRelance: demDateRelance,
            dateEntretien: demDateEntretien,
            moyenUtilise: demMoyen,
            resultat: demResultat,
          },
          currentUser.id
        );
        await refreshState();
        setShowNewDemande(false);
        setEditingDemandeId(null);
        notify('Demande de stage mise à jour.', 'success');
      } else {
        await dataService.createDemande(
          {
            eleveId: eleve.id,
            entrepriseNom: demEntrepriseNom.trim(),
            entrepriseCommune: demEntrepriseCommune.trim(),
            entrepriseContact: demEntrepriseContact.trim(),
            statut: demStatut,
            dateEnvoi: demStatut === 'À contacter' ? '' : demDateEnvoi,
            dateRelance: demDateRelance,
            dateEntretien: demDateEntretien || undefined,
            moyenUtilise: demMoyen,
            resultat: demResultat,
            historiqueEchanges: [
              {
                id: crypto.randomUUID(),
                date: new Date().toISOString().slice(0, 10),
                note: `Création de la demande (${demStatut}).`,
              },
            ],
          },
          currentUser.id
        );
        await refreshState();
        setShowNewDemande(false);
        setDemEntrepriseNom('');
        setDemEntrepriseCommune('');
        setDemEntrepriseContact('');
        setDemDateEntretien('');
        setDemResultat('');
        notify('Demande de stage enregistrée.', 'success');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de l’enregistrement de la demande.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleUpdateDemandeStatut = async (demId: string, statut: StatutDemande) => {
    setBusyAction(true);
    try {
      await dataService.updateDemande(demId, { statut }, currentUser.id);
      await refreshState();
      notify('Statut de la demande mis à jour.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de la mise à jour.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteDemande = async (demId: string) => {
    setBusyAction(true);
    try {
      await dataService.deleteDemande(demId, currentUser.id);
      await refreshState();
      notify('Demande supprimée.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors de la suppression.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleArchiveToggle = async () => {
    setBusyAction(true);
    try {
      if (eleve.statut === 'actif') {
        await dataService.archiveEleve(eleve.id, currentUser.id);
        notify('Dossier élève archivé (documents et demandes conservés).', 'info');
      } else {
        await dataService.restoreEleve(eleve.id, currentUser.id);
        notify('Dossier élève restauré.', 'success');
      }
      await refreshState();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erreur lors du changement de statut.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Barre supérieure */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          {currentUser.role !== 'eleve' && (
            <button
              type="button"
              onClick={() => navigate('eleves')}
              className="rounded-lg border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-50"
              aria-label="Retour à la liste des élèves"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold text-[#192F59]">
                {user.prenom} {user.nom}
              </h1>
              <FeuTricoloreBadge feu={feu} demandes={demandesEleve} />
              {eleve.statut === 'archive' && (
                <span className="rounded-md bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-700">
                  Dossier archivé
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500 font-mono">
              {eleve.identifiantPronote} · Né(e) le {formatDateFR(eleve.dateNaissance)}
              {displayedEmail ? ` · ${displayedEmail}` : ' · Email de connexion non renseigné'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {canManageClass && (
            <>
              <button
                type="button"
                disabled={busyAction}
                onClick={openChangeClassModal}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap disabled:opacity-50"
              >
                <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Changer de classe</span>
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={handleArchiveToggle}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap disabled:opacity-50"
              >
                {eleve.statut === 'actif' ? (
                  <>
                    <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Archiver</span>
                  </>
                ) : (
                  <>
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Restaurer</span>
                  </>
                )}
              </button>
              {currentUser.role === 'admin' && (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() =>
                    setConfirmDelete({
                      title: `Supprimer ${user.prenom} ${user.nom}`,
                      description:
                        'Vous êtes sur le point de supprimer définitivement ce dossier élève ainsi que tous ses documents, fichiers déposés, demandes de stage et son compte de connexion élève.',
                      details: [
                        `Classe actuelle : ${classe?.nom ?? '—'}`,
                        `Documents associés : ${docsEleve.length}`,
                        `Demandes de stage : ${demandesEleve.length}`,
                        `Historiques de classes : ${historiqueEleve.length}`,
                      ],
                      confirmLabel: 'Supprimer définitivement',
                      onConfirm: async () => {
                        setBusyAction(true);
                        try {
                          await dataService.deleteElevePermanently(eleve.id, currentUser.id);
                          await refreshState();
                          notify(`Dossier de ${user.prenom} ${user.nom} supprimé définitivement.`, 'info');
                          navigate('eleves');
                        } catch (err) {
                          notify(err instanceof Error ? err.message : 'Suppression impossible.', 'error');
                        } finally {
                          setBusyAction(false);
                        }
                      },
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-lg border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-100 whitespace-nowrap disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Supprimer</span>
                </button>
              )}
            </>
          )}
          <button
            type="button"
            onClick={() => {
              setActiveTab('demandes');
              openNewDemandeModal();
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-[#192F59] px-4 py-2 text-sm font-medium text-white hover:bg-[#162A50] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Nouvelle demande</span>
          </button>
        </div>
      </div>

      {/* Prochaine action et date limite mise en avant pour l'élève */}
      {nextStudentAction && (
        <NextActionBanner
          action={nextStudentAction}
          onActionClick={(targetTab) => {
            setActiveTab(targetTab);
            if (targetTab === 'demandes' && demandesEleve.length === 0) {
              openNewDemandeModal();
            }
          }}
        />
      )}

      {/* Informations administratives & projet professionnel */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 grid grid-cols-1 md:grid-cols-3 gap-6">
        <div>
          <p className="text-xs font-medium text-slate-500">Classe et groupes</p>
          <p className="mt-1 text-base font-semibold text-slate-900">{classe?.nom ?? '—'}</p>
          <p className="text-xs text-slate-600 mt-0.5">
            {groupes.map((g) => g.nom).join(', ') || 'Aucun groupe attribué'}
          </p>

          <div className="mt-3 pt-2.5 border-t border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 inline-flex items-center gap-1">
                <Calendar className="h-3 w-3" aria-hidden="true" />
                Début de stage
              </span>
              {canManageClass && !editingStageDate && (
                <button
                  type="button"
                  onClick={() => {
                    setStageDateDraft(eleve.dateDebutStage || stageInfo.date || '');
                    setEditingStageDate(true);
                  }}
                  className="text-xs font-medium text-[#27874B] hover:underline"
                >
                  Modifier
                </button>
              )}
            </div>

            {editingStageDate ? (
              <div className="mt-1.5 space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <input
                    type="date"
                    value={stageDateDraft}
                    onChange={(e) => setStageDateDraft(e.target.value)}
                    aria-label="Date de début de stage de l'élève"
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                  />
                  <button
                    type="button"
                    disabled={busyAction || !stageDateDraft}
                    onClick={() => handleSaveStageDate(stageDateDraft)}
                    className="rounded-lg bg-[#192F59] p-1.5 text-white hover:bg-[#162A50] disabled:opacity-50"
                    aria-label="Enregistrer la date de début de stage"
                  >
                    <Save className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingStageDate(false)}
                    className="rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-50"
                    aria-label="Annuler"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                {eleve.dateDebutStage && (
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleSaveStageDate('')}
                    className="text-xs font-medium text-slate-600 hover:text-slate-900 hover:underline disabled:opacity-50"
                  >
                    Réinitialiser (hériter du groupe/classe)
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs">
                <span className="font-semibold text-slate-800 tabular-nums">
                  {formatDateFR(stageInfo.date)}
                </span>
                {stageDaysLeft !== null && (
                  <span className={stageDaysLeft <= 21 ? 'font-semibold text-red-700' : 'text-slate-500'}>
                    (J{stageDaysLeft >= 0 ? `-${stageDaysLeft}` : `+${Math.abs(stageDaysLeft)}`})
                  </span>
                )}
                {stageInfo.source === 'eleve' && (
                  <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 border border-amber-200">
                    Spécifique élève
                  </span>
                )}
                {stageInfo.source === 'groupe' && (
                  <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[11px] font-medium text-sky-800 border border-sky-200">
                    Groupe : {stageInfo.groupeNom}
                  </span>
                )}
                {stageInfo.source === 'classe' && (
                  <span className="text-[11px] text-slate-500">(classe)</span>
                )}
              </div>
            )}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Professeur référent &amp; Compte élève</p>
            {canManageClass && !editingReferent && (
              <button
                type="button"
                onClick={() => {
                  setReferentDraft(eleve.professeurReferentId || '');
                  setEditingReferent(true);
                }}
                className="text-xs font-medium text-[#27874B] hover:underline"
              >
                Modifier
              </button>
            )}
          </div>

          {editingReferent ? (
            <div className="mt-1.5 space-y-1.5">
              <div className="flex items-center gap-1.5">
                <select
                  value={referentDraft}
                  onChange={(e) => setReferentDraft(e.target.value)}
                  aria-label="Professeur référent de l'élève"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="">
                    {hasInheritedReferent ? 'Hériter du groupe / de la classe' : 'Non assigné'}
                  </option>
                  {professeurs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {formatReferentLabel(p)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => handleSaveReferent(referentDraft)}
                  className="rounded-lg bg-[#192F59] p-1.5 text-white hover:bg-[#162A50] disabled:opacity-50"
                  aria-label="Enregistrer le professeur référent"
                >
                  <Save className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditingReferent(false)}
                  className="rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-50"
                  aria-label="Annuler"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              {Boolean(eleve.professeurReferentId?.trim()) && hasInheritedReferent && (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => handleSaveReferent('')}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 hover:underline disabled:opacity-50"
                >
                  Réinitialiser (hériter du groupe/classe)
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <p className="text-base font-semibold text-slate-900">
                  {referent ? `${referent.prenom} ${referent.nom}` : 'Non assigné'}
                </p>
                {referent && referentInfo.source === 'eleve' && hasInheritedReferent && (
                  <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 border border-amber-200">
                    Spécifique élève
                  </span>
                )}
                {referent && referentInfo.source === 'groupe' && (
                  <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[11px] font-medium text-sky-800 border border-sky-200">
                    Groupe : {referentInfo.groupeNom}
                  </span>
                )}
                {referent && referentInfo.source === 'classe' && (
                  <span className="text-[11px] text-slate-500">(classe)</span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">{referent?.email ?? ''}</p>
            </>
          )}

          <div className="mt-3 pt-2.5 border-t border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 inline-flex items-center gap-1">
                <Mail className="h-3 w-3" aria-hidden="true" />
                Email de connexion élève
              </span>
              {canManageClass && !editingEmail && (
                <button
                  type="button"
                  onClick={() => {
                    setEmailDraft(displayedEmail);
                    setEditingEmail(true);
                  }}
                  className="text-xs font-medium text-[#27874B] hover:underline"
                >
                  {displayedEmail ? 'Modifier' : 'Associer'}
                </button>
              )}
            </div>
            {editingEmail ? (
              <div className="mt-1.5 flex items-center gap-1.5">
                <input
                  type="email"
                  value={emailDraft}
                  onChange={(e) => setEmailDraft(e.target.value)}
                  placeholder="prenom.nom@etablissement.fr"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                />
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={handleSaveEmail}
                  className="rounded-lg bg-[#192F59] p-1.5 text-white hover:bg-[#162A50] disabled:opacity-50"
                  aria-label="Enregistrer l'email de connexion"
                >
                  <Save className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditingEmail(false)}
                  className="rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-50"
                  aria-label="Annuler"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <>
                <p className="mt-0.5 text-xs font-mono text-slate-700 truncate">
                  {displayedEmail || 'Non associé (connexion impossible sans email)'}
                </p>
                {canManageClass && displayedEmail && (
                  <div className="mt-1.5">
                    {eleve.ownerUid ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Compte élève activé</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setInviteTarget({
                            email: displayedEmail,
                            role: 'eleve',
                            nom: user.nom,
                            prenom: user.prenom,
                            eleveId: eleve.id,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#27874B]/40 bg-[#EEF3FA] px-2.5 py-1 text-xs font-medium text-[#192F59] hover:bg-[#27874B] hover:text-white transition-colors"
                      >
                        <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Envoyer un lien de création de compte</span>
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Projet professionnel</p>
            {!editingProjet && (
              <button
                type="button"
                onClick={() => {
                  setProjetDraft(eleve.projetProfessionnel);
                  setEditingProjet(true);
                }}
                className="text-xs font-medium text-[#27874B] hover:underline"
              >
                Modifier
              </button>
            )}
          </div>
          {editingProjet ? (
            <div className="mt-1 flex items-center gap-2">
              <input
                type="text"
                value={projetDraft}
                onChange={(e) => setProjetDraft(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
              />
              <button
                type="button"
                disabled={busyAction}
                onClick={handleSaveProjet}
                className="rounded-lg bg-[#192F59] p-2 text-white hover:bg-[#162A50] disabled:opacity-50"
                aria-label="Enregistrer le projet"
              >
                <Save className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <p className="mt-1 text-sm text-slate-800">{eleve.projetProfessionnel}</p>
          )}
        </div>
      </section>

      {/* Onglets de la fiche élève */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-full sm:w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('documents')}
          className={`flex-1 sm:flex-none px-3 sm:px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            activeTab === 'documents' ? 'bg-white text-[#192F59] shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Documents ({docsEleve.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('demandes')}
          className={`flex-1 sm:flex-none px-3 sm:px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            activeTab === 'demandes' ? 'bg-white text-[#192F59] shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Demandes de stage ({demandesEleve.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('historique')}
          className={`flex-1 sm:flex-none px-3 sm:px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            activeTab === 'historique' ? 'bg-white text-[#192F59] shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Historique des classes ({historiqueEleve.length})
        </button>
      </div>

      {/* Contenu Onglet Documents */}
      {activeTab === 'documents' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {(['CV', 'Lettre de motivation', 'Document réponse'] as TypeDocument[]).map((docType) => {
            const doc = docsEleve.find((d) => d.type === docType);
            const isLockedForStudent = !canReviewDocs && doc?.statut === 'Validé';

            return (
              <div key={docType} className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-slate-900">{docType}</h3>
                    <DocumentStatusBadge statut={doc?.statut ?? 'À produire'} />
                  </div>

                  <div className="mt-3 text-xs text-slate-600 space-y-1">
                    <p>
                      Version actuelle : <span className="font-mono font-medium">v{doc?.version ?? 0}</span>
                    </p>
                    <p className="truncate">
                      Fichier :{' '}
                      <span className="font-mono text-slate-800">{doc?.nomFichier || 'Aucun fichier déposé'}</span>
                    </p>
                    {doc?.dateDepot && (
                      <p>
                        Déposé le {formatDateFR(doc.dateDepot)}
                        {doc.taille ? ` (${formatBytes(doc.taille)})` : ''}
                      </p>
                    )}
                  </div>

                  {doc?.commentaire && (
                    <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs text-slate-800">
                      <p className="font-semibold text-amber-900 mb-0.5 flex items-center gap-1.5">
                        <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                        Commentaire du professeur
                      </p>
                      <p>{doc.commentaire}</p>
                    </div>
                  )}

                  {doc && doc.historiqueVersions.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-slate-100">
                      <p className="text-xs font-medium text-slate-500 mb-1.5">Historique des versions</p>
                      <ul className="space-y-1 text-xs text-slate-600">
                        {[...doc.historiqueVersions].reverse().map((v) => (
                          <li key={v.version} className="flex items-center justify-between gap-2">
                            <span className="truncate">
                              v{v.version} · {formatDateFR(v.dateDepot)} · {v.statut}
                            </span>
                            {v.fileKey && (
                              <button
                                type="button"
                                onClick={() => handleDownloadDoc(v.fileKey, v.nomFichier)}
                                className="text-[#27874B] hover:underline shrink-0"
                              >
                                Télécharger
                              </button>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 space-y-2">
                  {isLockedForStudent ? (
                    <div className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Document validé (dépôt verrouillé)</span>
                    </div>
                  ) : (
                    <label className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#27874B] px-3 py-2 text-xs font-medium text-white hover:bg-[#1F723E] cursor-pointer transition-colors">
                      <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {doc && doc.version > 0 ? 'Déposer une nouvelle version (max 700 Ko)' : 'Déposer un fichier (max 700 Ko)'}
                      </span>
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,.odt,.png,.jpg,.jpeg"
                        disabled={busyAction}
                        className="sr-only"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleFileUpload(docType, f);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  )}

                  {doc && doc.nomFichier && doc.fileKey && (
                    <button
                      type="button"
                      onClick={() => handleDownloadDoc(doc.fileKey, doc.nomFichier)}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Télécharger le fichier actuel</span>
                    </button>
                  )}

                  {canReviewDocs && doc && doc.version > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setReviewDocId(doc.id);
                        setReviewComment(doc.commentaire || '');
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#192F59]/30 bg-[#EEF3FA] px-3 py-2 text-xs font-medium text-[#192F59] hover:bg-[#192F59] hover:text-white transition-colors"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Valider ou renvoyer</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Contenu Onglet Demandes */}
      {activeTab === 'demandes' && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          {demandesEleve.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-slate-600">
                Aucune demande de stage enregistrée pour le moment.
              </p>
              <button
                type="button"
                onClick={openNewDemandeModal}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#192F59] px-4 py-2 text-sm font-medium text-white"
              >
                <Plus className="h-4 w-4" />
                <span>Ajouter une première demande</span>
              </button>
            </div>
          ) : (
            <>
              {/* Vue cartes mobile */}
              <div className="md:hidden divide-y divide-slate-100">
                {demandesEleve.map((dem) => {
                  const retard = isDemandeEnRetard10Jours(dem);
                  const isLockedForStudent = !canReviewDocs && dem.statut === 'Stage confirmé';
                  const normNom = dem.entrepriseNom.trim().toLowerCase();
                  const autresElevesCount = state.demandes.filter(
                    (other) =>
                      other.eleveId !== eleve.id &&
                      other.entrepriseNom.trim().toLowerCase() === normNom
                  ).length;

                  return (
                    <div key={dem.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-slate-900">{dem.entrepriseNom}</p>
                          <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-0.5">
                            {dem.entrepriseCommune && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                                {dem.entrepriseCommune}
                              </span>
                            )}
                            {dem.entrepriseContact && (
                              <span className="inline-flex items-center gap-1">
                                <User className="h-3 w-3 shrink-0" aria-hidden="true" />
                                {dem.entrepriseContact}
                              </span>
                            )}
                          </div>
                        </div>
                        <DemandeStatusBadge statut={dem.statut} />
                      </div>

                      {autresElevesCount > 0 && (
                        <p className="text-xs text-amber-700 font-medium flex items-center gap-1">
                          <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          Déjà sollicitée par {autresElevesCount} autre(s) élève(s)
                        </p>
                      )}

                      <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 tabular-nums">
                        <div>
                          <span className="text-slate-400 block">Envoi / Moyen</span>
                          <span>{formatDateFR(dem.dateEnvoi)} ({dem.moyenUtilise ?? '—'})</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block">Relance / Entretien</span>
                          <span>{formatDateFR(dem.dateRelance)}</span>
                          {dem.dateEntretien && (
                            <span className="block text-indigo-700 font-medium">
                              Entretien : {formatDateFR(dem.dateEntretien)}
                            </span>
                          )}
                        </div>
                      </div>

                      {retard && (
                        <p className="text-xs font-medium text-red-700">
                          Alerte : &gt; 10 jours sans réponse
                        </p>
                      )}

                      {dem.resultat && (
                        <p className="text-xs text-slate-700 bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                          {dem.resultat}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <select
                          value={dem.statut}
                          disabled={busyAction || isLockedForStudent}
                          onChange={(e) => handleUpdateDemandeStatut(dem.id, e.target.value as StatutDemande)}
                          aria-label="Changer le statut de la demande"
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium flex-1 min-w-[140px] disabled:bg-slate-100 disabled:text-slate-500"
                        >
                          {STATUTS_DEMANDE.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                        {!isLockedForStudent && (
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => openEditDemandeModal(dem)}
                              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-[#192F59] hover:bg-slate-50 disabled:opacity-50"
                            >
                              Modifier
                            </button>
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => handleDeleteDemande(dem.id)}
                              className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                            >
                              Supprimer
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Vue tableau bureau */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Entreprise, commune &amp; contact</th>
                      <th className="px-4 py-3">Statut</th>
                      <th className="px-4 py-3">Envoi / Moyen</th>
                      <th className="px-4 py-3">Relance / Entretien</th>
                      <th className="px-4 py-3">Observations</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {demandesEleve.map((dem) => {
                      const retard = isDemandeEnRetard10Jours(dem);
                      const isLockedForStudent = !canReviewDocs && dem.statut === 'Stage confirmé';
                      const normNom = dem.entrepriseNom.trim().toLowerCase();
                      const autresElevesCount = state.demandes.filter(
                        (other) =>
                          other.eleveId !== eleve.id &&
                          other.entrepriseNom.trim().toLowerCase() === normNom
                      ).length;

                      return (
                        <tr key={dem.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <div className="font-medium text-slate-900">{dem.entrepriseNom}</div>
                            <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                              {dem.entrepriseCommune && (
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="h-3 w-3" aria-hidden="true" />
                                  {dem.entrepriseCommune}
                                </span>
                              )}
                              {dem.entrepriseContact && (
                                <span className="inline-flex items-center gap-1">
                                  <User className="h-3 w-3" aria-hidden="true" />
                                  {dem.entrepriseContact}
                                </span>
                              )}
                            </div>
                            {autresElevesCount > 0 && (
                              <p className="mt-1 text-xs text-amber-700 font-medium flex items-center gap-1">
                                <Building2 className="h-3 w-3" aria-hidden="true" />
                                Déjà sollicitée par {autresElevesCount} autre(s) élève(s)
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <select
                              value={dem.statut}
                              disabled={busyAction || isLockedForStudent}
                              onChange={(e) => handleUpdateDemandeStatut(dem.id, e.target.value as StatutDemande)}
                              aria-label="Changer le statut de la demande"
                              className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium mb-1 block disabled:bg-slate-100 disabled:text-slate-500"
                            >
                              {STATUTS_DEMANDE.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                            <DemandeStatusBadge statut={dem.statut} />
                            {retard && (
                              <p className="mt-1 text-xs font-medium text-red-700">
                                Alerte : &gt; 10 jours sans réponse
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600 tabular-nums">
                            <div>{formatDateFR(dem.dateEnvoi)}</div>
                            <div className="text-slate-400">{dem.moyenUtilise ?? '—'}</div>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600 tabular-nums">
                            <div>{formatDateFR(dem.dateRelance)}</div>
                            {dem.dateEntretien && (
                              <div className="text-indigo-700 font-medium">
                                Entretien : {formatDateFR(dem.dateEntretien)}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-700 max-w-xs">
                            {dem.resultat || '—'}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            {isLockedForStudent ? (
                              <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                                <Lock className="h-3 w-3" aria-hidden="true" />
                                Confirmé
                              </span>
                            ) : (
                              <div className="inline-flex items-center gap-3">
                                <button
                                  type="button"
                                  disabled={busyAction}
                                  onClick={() => openEditDemandeModal(dem)}
                                  className="text-xs font-medium text-[#192F59] hover:underline disabled:opacity-50"
                                >
                                  Modifier
                                </button>
                                <button
                                  type="button"
                                  disabled={busyAction}
                                  onClick={() => handleDeleteDemande(dem.id)}
                                  className="text-xs font-medium text-red-600 hover:underline disabled:opacity-50"
                                >
                                  Supprimer
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* Contenu Onglet Historique des classes */}
      {activeTab === 'historique' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 mb-4">
            <History className="h-4 w-4 text-[#192F59]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900">
              Historique des affectations de classe
            </h2>
          </div>

          {historiqueEleve.length === 0 ? (
            <p className="text-sm text-slate-500">
              Aucun changement de classe enregistré pour cet élève.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {historiqueEleve.map((h) => {
                const oldC = state.classes.find((c) => c.id === h.ancienneClasseId);
                const newC = state.classes.find((c) => c.id === h.nouvelleClasseId);
                return (
                  <li key={h.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-slate-900">
                        {oldC?.nom ?? '—'} → {newC?.nom ?? '—'}
                      </p>
                      <p className="text-xs text-slate-500">
                        Par {h.auteur} {h.commentaire ? `· ${h.commentaire}` : ''}
                      </p>
                    </div>
                    <span className="text-xs font-mono text-slate-600 tabular-nums">
                      Effet le {formatDateFR(h.dateEffet)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {/* Modale Changement de classe */}
      {showChangeClass && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 p-2 sm:p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg max-h-[90dvh] flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-100 shrink-0">
              <h2 className="text-base sm:text-lg font-semibold text-[#192F59] truncate pr-2">
                Changement de classe — {user.prenom} {user.nom}
              </h2>
              <button
                type="button"
                onClick={() => setShowChangeClass(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 shrink-0"
                aria-label="Fermer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmClassChange} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              <p className="text-xs text-slate-600 rounded-lg bg-[#EEF3FA] p-3 border border-[#27874B]/20">
                Les documents déposés, les demandes de stage et les commentaires existants seront intégralement conservés. L’ancienne affectation sera archivée dans l’historique.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nouvelle classe</label>
                  <select
                    value={nextClasseId}
                    onChange={(e) => {
                      setNextClasseId(e.target.value);
                      setNextGroupeIds([]);
                    }}
                    className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {state.classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nom}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date d’effet</label>
                  <input
                    type="date"
                    required
                    value={dateEffet}
                    onChange={(e) => setDateEffet(e.target.value)}
                    className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nouveaux groupes dans la classe cible
                </label>
                <div className="flex flex-wrap gap-2">
                  {state.groupes
                    .filter((g) => g.classeId === nextClasseId)
                    .map((g) => {
                      const checked = nextGroupeIds.includes(g.id);
                      return (
                        <label
                          key={g.id}
                          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-xs cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              if (e.target.checked) setNextGroupeIds([...nextGroupeIds, g.id]);
                              else setNextGroupeIds(nextGroupeIds.filter((id) => id !== g.id));
                            }}
                          />
                          <span>{g.nom}</span>
                        </label>
                      );
                    })}
                </div>
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Professeur référent (conserver ou réattribuer)
                </label>
                <select
                  value={nextReferentId}
                  onChange={(e) => setNextReferentId(e.target.value)}
                  className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Hériter du groupe / de la classe cible</option>
                  {professeurs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {formatReferentLabel(p)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 mb-1">Motif / Commentaire</label>
                <input
                  type="text"
                  value={changeComment}
                  onChange={(e) => setChangeComment(e.target.value)}
                  placeholder="Ex. Réorientation de filière en cours d’année"
                  className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <label className="flex items-start gap-2.5 text-xs text-slate-700 pt-1">
                <input
                  type="checkbox"
                  checked={confirmClassChange}
                  onChange={(e) => setConfirmClassChange(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  Je confirme le changement de classe de {user.prenom} {user.nom} avec prise d’effet le{' '}
                  {formatDateFR(dateEffet)}.
                </span>
              </label>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowChangeClass(false)}
                  className="w-full sm:w-auto rounded-lg border border-slate-300 px-4 py-2.5 sm:py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={busyAction}
                  className="w-full sm:w-auto rounded-lg bg-[#192F59] px-4 py-2.5 sm:py-2 text-sm font-medium text-white hover:bg-[#162A50] disabled:opacity-50"
                >
                  Confirmer le changement
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modale validation / renvoi document */}
      {reviewDocId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold text-[#192F59]">Évaluation du document</h2>
            <p className="mt-1 text-xs text-slate-600">
              Saisissez un commentaire pédagogique (obligatoire en cas de renvoi pour correction).
            </p>
            <textarea
              rows={4}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Ex. Préciser les logiciels maîtrisés (SolidWorks, AutoCAD) et relire l’orthographe."
              className="mt-3 w-full rounded-lg border border-slate-300 p-3 text-sm focus:border-[#27874B] focus:outline-none"
            />
            <div className="mt-5 flex flex-wrap justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setReviewDocId(null)}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => handleReviewDoc('À corriger')}
                className="rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-amber-700 disabled:opacity-50"
              >
                Renvoyer à corriger
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => handleReviewDoc('Validé')}
                className="rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                Valider le document
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modale nouvelle demande / modification demande */}
      {showNewDemande && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 p-2 sm:p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg max-h-[90dvh] flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-100 shrink-0">
              <h2 className="text-lg font-semibold text-[#192F59]">
                {editingDemandeId ? 'Modifier la demande de stage' : 'Nouvelle demande de stage'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setShowNewDemande(false);
                  setEditingDemandeId(null);
                }}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Fermer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveDemande} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nom de l’entreprise *
                  </label>
                  <input
                    type="text"
                    required
                    value={demEntrepriseNom}
                    onChange={(e) => setDemEntrepriseNom(e.target.value)}
                    placeholder="Ex. Atelier Méca-Précision"
                    className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Commune *
                  </label>
                  <input
                    type="text"
                    required
                    value={demEntrepriseCommune}
                    onChange={(e) => setDemEntrepriseCommune(e.target.value)}
                    placeholder="Ex. Compiègne"
                    className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nom du contact ou service
                </label>
                <input
                  type="text"
                  value={demEntrepriseContact}
                  onChange={(e) => setDemEntrepriseContact(e.target.value)}
                  placeholder="Ex. Mme Marchand ou Bureau d’études / Service RH"
                  className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Statut</label>
                  <select
                    value={demStatut}
                    onChange={(e) => setDemStatut(e.target.value as StatutDemande)}
                    className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {STATUTS_DEMANDE.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Moyen utilisé</label>
                  <select
                    value={demMoyen}
                    onChange={(e) => setDemMoyen(e.target.value as MoyenContact)}
                    className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="Email">Email</option>
                    <option value="Téléphone">Téléphone</option>
                    <option value="Sur place">Sur place</option>
                    <option value="Courrier">Courrier</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date d’envoi</label>
                  <input
                    type="date"
                    value={demDateEnvoi}
                    onChange={(e) => setDemDateEnvoi(e.target.value)}
                    className="w-full min-w-0 rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Relance prévue</label>
                  <input
                    type="date"
                    value={demDateRelance}
                    onChange={(e) => setDemDateRelance(e.target.value)}
                    className="w-full min-w-0 rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date entretien</label>
                  <input
                    type="date"
                    value={demDateEntretien}
                    onChange={(e) => setDemDateEntretien(e.target.value)}
                    className="w-full min-w-0 rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </div>
              </div>
              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 mb-1">Notes / Résultat</label>
                <textarea
                  rows={3}
                  value={demResultat}
                  onChange={(e) => setDemResultat(e.target.value)}
                  placeholder="Contact pris avec le responsable du bureau d’études…"
                  className="w-full min-w-0 rounded-lg border border-slate-300 p-2.5 text-sm"
                />
              </div>
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowNewDemande(false);
                    setEditingDemandeId(null);
                  }}
                  className="w-full sm:w-auto rounded-lg border border-slate-300 px-4 py-2.5 sm:py-2 text-sm font-medium text-slate-700"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={busyAction}
                  className="w-full sm:w-auto rounded-lg bg-[#192F59] px-4 py-2.5 sm:py-2 text-sm font-medium text-white hover:bg-[#162A50] disabled:opacity-50"
                >
                  {editingDemandeId ? 'Enregistrer les modifications' : 'Enregistrer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <InviteLinkModal target={inviteTarget} onClose={() => setInviteTarget(null)} />
      <ConfirmDeleteModal config={confirmDelete} onClose={() => setConfirmDelete(null)} />
    </div>
  );
};
